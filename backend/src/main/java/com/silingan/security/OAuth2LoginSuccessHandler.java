package com.silingan.security;

import com.silingan.model.Role;
import com.silingan.model.User;
import com.silingan.repository.UserRepository;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Converts a verified Google identity into the application's existing JWT session.
 * New Google accounts always start as RESIDENT; no OAuth request can assign a privileged role.
 */
@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {
    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final PasswordEncoder passwordEncoder;
    private final String frontendUrl;

    public OAuth2LoginSuccessHandler(UserRepository userRepository, JwtUtil jwtUtil, PasswordEncoder passwordEncoder,
                                     @Value("${app.frontend-url}") String frontendUrl) {
        this.userRepository = userRepository;
        this.jwtUtil = jwtUtil;
        this.passwordEncoder = passwordEncoder;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication) throws IOException, ServletException {
        if (!(authentication.getPrincipal() instanceof OAuth2User googleUser)) {
            response.sendRedirect(frontendUrl + "/#oauth_error=Unable%20to%20read%20the%20Google%20account.");
            return;
        }

        String email = googleUser.getAttribute("email");
        Boolean emailVerified = googleUser.getAttribute("email_verified");
        if (email == null || email.isBlank() || !Boolean.TRUE.equals(emailVerified)) {
            response.sendRedirect(frontendUrl + "/#oauth_error=Google%20did%20not%20provide%20a%20verified%20email%20address.");
            return;
        }

        String normalizedEmail = email.trim().toLowerCase();
        String name = googleUser.getAttribute("name");
        User user = userRepository.findByEmail(normalizedEmail).orElseGet(() -> {
            User newUser = new User();
            newUser.setEmail(normalizedEmail);
            newUser.setName(name == null || name.isBlank() ? normalizedEmail : name.trim());
            // A random, never-disclosed value keeps the existing non-null password column intact.
            newUser.setPassword(passwordEncoder.encode(randomCredential()));
            newUser.setRole(Role.RESIDENT);
            return userRepository.save(newUser);
        });

        String redirect = UriComponentsBuilder.fromUriString(frontendUrl + "/")
                // The fragment is not sent in HTTP requests, keeping the JWT out of server logs.
                .fragment("oauth_token=" + jwtUtil.generateToken(user)
                        + "&oauth_email=" + urlEncode(user.getEmail())
                        + "&oauth_name=" + urlEncode(user.getName())
                        + "&oauth_role=" + user.getRole().name())
                .build(true)
                .toUriString();
        response.sendRedirect(redirect);
    }

    private static String randomCredential() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return "google-oauth-" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value == null ? "" : value, java.nio.charset.StandardCharsets.UTF_8);
    }
}
