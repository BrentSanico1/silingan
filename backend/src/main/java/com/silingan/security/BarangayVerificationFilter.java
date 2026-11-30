package com.silingan.security;

import com.silingan.model.User;
import com.silingan.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * FR-005: keeps community content inaccessible until barangay onboarding is complete.
 * It applies to current and future feed, post, comment, and concern API endpoints.
 */
public class BarangayVerificationFilter extends OncePerRequestFilter {
    private final UserRepository userRepository;

    public BarangayVerificationFilter(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !(path.startsWith("/api/feed")
                || path.startsWith("/api/posts")
                || path.startsWith("/api/comments")
                || path.startsWith("/api/concerns"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated()) {
            User user = userRepository.findByEmail(authentication.getName()).orElse(null);
            if (user != null && !user.isLocationVerified() && !user.isLocationConfirmedByUser()) {
                response.setStatus(HttpStatus.FORBIDDEN.value());
                response.setContentType("application/json");
                response.setCharacterEncoding("UTF-8");
                response.getWriter().write("{\"error\":\"Complete barangay verification before accessing community features.\"}");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }
}
