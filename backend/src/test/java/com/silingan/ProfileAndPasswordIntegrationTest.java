package com.silingan;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.silingan.repository.PasswordResetTokenRepository;
import com.silingan.repository.BarangayRepository;
import com.silingan.repository.FcmDeviceTokenRepository;
import com.silingan.repository.UserRepository;
import com.silingan.model.Barangay;
import com.silingan.model.Role;
import com.silingan.model.User;
import com.silingan.security.JwtUtil;
import com.silingan.service.MailService;
import com.silingan.service.PhotoUploadService;
import com.silingan.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.doThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end API tests for Increment 2 (profile, change password, forgot/reset password)
 * plus regression checks that Increment 1 (register, login, role-protected routes) still
 * works. Runs against the in-memory H2 profile; email sending is replaced by a mock so the
 * reset link can be captured.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class ProfileAndPasswordIntegrationTest {

    private static final String PASSWORD = "Password123";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired PasswordResetTokenRepository tokenRepository;
    @Autowired BarangayRepository barangayRepository;
    @Autowired FcmDeviceTokenRepository fcmDeviceTokenRepository;
    @Autowired UserRepository userRepository;
    @Autowired JwtUtil jwtUtil;
    @MockBean MailService mailService;
    @MockBean PhotoUploadService photoUploadService;

    // ---------- helpers ----------

    private String uniqueEmail() {
        return "user-" + UUID.randomUUID() + "@test.com";
    }

    private ResultActions post(String url, Object body, String token) throws Exception {
        var req = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(url)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions put(String url, Object body, String token) throws Exception {
        var req = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(url)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions patch(String url, Object body, String token) throws Exception {
        var req = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(url)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions postConcernWithPhoto(Map<String, Object> body, String token) throws Exception {
        MockMultipartFile postPart = new MockMultipartFile(
                "post", "post.json", MediaType.APPLICATION_JSON_VALUE, json.writeValueAsBytes(body));
        MockMultipartFile photoPart = new MockMultipartFile(
                "photo", "evidence.png", MediaType.IMAGE_PNG_VALUE, new byte[]{(byte) 137, 80, 78, 71});
        var request = multipart("/api/posts/with-photo").file(postPart).file(photoPart);
        if (token != null) request.header("Authorization", "Bearer " + token);
        return mvc.perform(request);
    }

    private ResultActions getMe(String token) throws Exception {
        var req = get("/api/users/me");
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private String register(String email, String role) throws Exception {
        String body = post("/api/auth/register",
                Map.of("name", "Juan dela Cruz", "email", email, "password", PASSWORD, "role", role), null)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        if ("RESIDENT".equals(role)) return json.readTree(body).get("token").asText();

        // Privileged users are seeded directly for authorization tests. The public
        // registration endpoint intentionally creates residents only.
        User seededUser = userRepository.findByEmail(email).orElseThrow();
        seededUser.setRole(Role.valueOf(role));
        userRepository.save(seededUser);
        return jwtUtil.generateToken(seededUser);
    }

    private ResultActions login(String email, String password) throws Exception {
        return post("/api/auth/login", Map.of("email", email, "password", password), null);
    }

    private String requestResetAndCaptureToken(String email) throws Exception {
        post("/api/auth/forgot-password", Map.of("email", email), null).andExpect(status().isOk());
        ArgumentCaptor<String> link = ArgumentCaptor.forClass(String.class);
        verify(mailService).sendPasswordResetLink(eq(email), anyString(), link.capture(), anyLong());
        return link.getValue().substring(link.getValue().indexOf("token=") + 6);
    }

    // ---------- Increment 1 regression ----------

    @Test
    void increment1_registerLoginAndRoleRestrictionsStillWork() throws Exception {
        String email = uniqueEmail();
        String token = register(email, "RESIDENT");
        login(email, PASSWORD).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("RESIDENT"));
        login(email, "WrongPass1").andExpect(status().isUnauthorized());
        post("/api/auth/register", Map.of("name", "Dup", "email", email, "password", PASSWORD), null)
                .andExpect(status().isConflict());

        mvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
        String adminToken = register(uniqueEmail(), "ADMIN");
        mvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void registrationRejectsWeakPassword() throws Exception {
        post("/api/auth/register", Map.of("name", "Weak", "email", uniqueEmail(), "password", "short"), null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("8-72 characters")));
    }

    @Test
    void publicRegistrationAlwaysCreatesAResident() throws Exception {
        String email = uniqueEmail();
        post("/api/auth/register", Map.of("name", "Privilege Attempt", "email", email,
                "password", PASSWORD, "role", "ADMIN"), null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("RESIDENT"));
        assertThat(userRepository.findByEmail(email).orElseThrow().getRole()).isEqualTo(Role.RESIDENT);
    }

    /** Hardening regression: clients always receive predictable JSON for invalid and unauthenticated requests. */
    @Test
    void hardeningUsesConsistent400And401JsonResponses() throws Exception {
        post("/api/auth/register", Map.of("name", "", "email", "not-an-email", "password", "short"), null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());

        mvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").exists());
    }

    // ---------- Profile ----------

    @Test
    void profileCanBeViewedAndEditedAndIsPersisted() throws Exception {
        String email = uniqueEmail();
        String token = register(email, "RESIDENT");

        getMe(token).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.password").doesNotExist());

        put("/api/users/me", Map.of("name", "Maria Santos", "contactNumber", "0917 123 4567",
                "address", "Purok 3, Barangay Lahug", "bio", "Community volunteer"), token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Maria Santos"))
                .andExpect(jsonPath("$.contactNumber").value("09171234567"));

        getMe(token).andExpect(jsonPath("$.name").value("Maria Santos"))
                .andExpect(jsonPath("$.address").value("Purok 3, Barangay Lahug"))
                .andExpect(jsonPath("$.bio").value("Community volunteer"));
    }

    @Test
    void profileUpdateValidatesInput() throws Exception {
        String token = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me", Map.of("name", ""), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").exists());
        put("/api/users/me", Map.of("name", "Valid Name", "contactNumber", "12345"), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.contactNumber").exists());
        put("/api/users/me", Map.of("name", "Valid Name", "bio", "<script>alert(1)</script>"), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.bio").exists());
    }

    @Test
    void profileCannotBeChangedWithoutAuthenticationOrForAnotherUser() throws Exception {
        put("/api/users/me", Map.of("name", "Hacker"), null).andExpect(status().isUnauthorized());
        getMe(null).andExpect(status().isUnauthorized());
        getMe("not-a-real-token").andExpect(status().isUnauthorized());

        String victimEmail = uniqueEmail();
        String victimToken = register(victimEmail, "RESIDENT");
        String attackerToken = register(uniqueEmail(), "RESIDENT");

        // Even with a role/email/id smuggled in the body, the update only applies to the caller.
        put("/api/users/me", Map.of("name", "Attacker", "email", victimEmail, "role", "ADMIN", "id", 1), attackerToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("RESIDENT"));
        getMe(victimToken).andExpect(jsonPath("$.name").value("Juan dela Cruz"));
        // There is no route that addresses another user's profile by id.
        put("/api/users/1", Map.of("name", "Attacker"), attackerToken).andExpect(status().is4xxClientError());
    }

    @Test
    void newUserCanListAndSelectOneRegisteredBarangayOnly() throws Exception {
        Barangay barangay = barangayRepository.save(new Barangay(null, "Barangay Lahug", "Cebu City"));
        String token = register(uniqueEmail(), "RESIDENT");

        mvc.perform(get("/api/barangays").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("Barangay Lahug")));
        mvc.perform(get("/api/barangays")).andExpect(status().isUnauthorized());

        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.barangayId").value(barangay.getId()))
                .andExpect(jsonPath("$.barangayName").value("Barangay Lahug"));
        getMe(token).andExpect(jsonPath("$.barangayName").value("Barangay Lahug"));

        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token)
                .andExpect(status().isBadRequest());
    }

    @Test
    void onlyAdminsCanRegisterBarangaysWithValidPolygonBoundaries() throws Exception {
        String boundary = "{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.32]]]}";
        String barangayName = "Barangay " + UUID.randomUUID();
        String adminToken = register(uniqueEmail(), "ADMIN");

        post("/api/admin/barangays", Map.of("name", barangayName, "description", "Cebu City",
                "boundaryGeoJson", boundary), adminToken)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(barangayName));

        String residentToken = register(uniqueEmail(), "RESIDENT");
        post("/api/admin/barangays", Map.of("name", "Unauthorized Barangay", "boundaryGeoJson", boundary), residentToken)
                .andExpect(status().isForbidden());
        post("/api/admin/barangays", Map.of("name", "Broken Boundary", "boundaryGeoJson",
                "{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.34]]]}"), adminToken)
                .andExpect(status().isBadRequest());
    }

    @Test
    void locationCanBeGpsVerifiedOrConfirmedByTheResident() throws Exception {
        Barangay barangay = new Barangay(null, "Z Location Test", "Cebu City");
        barangay.setBoundaryGeoJson("{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.32]]]}");
        barangay = barangayRepository.save(barangay);

        String insideToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), insideToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-verification", Map.of("latitude", 10.325, "longitude", 123.905), insideToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locationVerified").value(true));

        String outsideToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), outsideToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-verification", Map.of("latitude", 10.40, "longitude", 123.95), outsideToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locationVerified").value(false));
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), outsideToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locationConfirmedByUser").value(true));
    }

    @Test
    void unverifiedUsersCannotCallCommunityFeatureEndpoints() throws Exception {
        String token = register(uniqueEmail(), "RESIDENT");

        mvc.perform(get("/api/feed").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("Complete barangay verification")));
        post("/api/posts", Map.of("content", "Blocked"), token)
                .andExpect(status().isForbidden());
        post("/api/concerns", Map.of("description", "Blocked"), token)
                .andExpect(status().isForbidden());
    }

    @Test
    void verifiedUserCanCreateAndReloadCategorizedPosts() throws Exception {
        Barangay barangay = new Barangay(null, "Z Post Test", "Cebu City");
        barangay.setBoundaryGeoJson("{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.32]]]}");
        barangay = barangayRepository.save(barangay);
        String token = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), token)
                .andExpect(status().isOk());

        post("/api/posts", Map.of("category", "RECOMMENDATION", "body", "Can anyone recommend a plumber?"), token)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("Recommendation"))
                .andExpect(jsonPath("$.body").value("Can anyone recommend a plumber?"));

        mvc.perform(get("/api/posts").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].category").value("Recommendation"))
                .andExpect(jsonPath("$[0].author.role").value("RESIDENT"));

        post("/api/posts", Map.of("category", "ANNOUNCEMENT", "body", "Residents cannot create this."), token)
                .andExpect(status().isBadRequest());
    }

    @Test
    void feedOnlyShowsTheUsersBarangayPostsNewestFirst() throws Exception {
        Barangay talamban = barangayRepository.save(new Barangay(null, "Z Talamban Feed", "Cebu City"));
        Barangay labangon = barangayRepository.save(new Barangay(null, "Z Labangon Feed", "Cebu City"));

        String talambanToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", talamban.getId()), talambanToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), talambanToken)
                .andExpect(status().isOk());
        post("/api/posts", Map.of("category", "GENERAL", "body", "Older Talamban post"), talambanToken)
                .andExpect(status().isCreated());
        post("/api/posts", Map.of("category", "GENERAL", "body", "Newer Talamban post"), talambanToken)
                .andExpect(status().isCreated());

        String labangonToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", labangon.getId()), labangonToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), labangonToken)
                .andExpect(status().isOk());
        post("/api/posts", Map.of("category", "GENERAL", "body", "Labangon-only post"), labangonToken)
                .andExpect(status().isCreated());

        mvc.perform(get("/api/posts").header("Authorization", "Bearer " + talambanToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].body").value("Newer Talamban post"))
                .andExpect(jsonPath("$[1].body").value("Older Talamban post"))
                .andExpect(jsonPath("$[2]").doesNotExist());
        mvc.perform(get("/api/posts").header("Authorization", "Bearer " + labangonToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].body").value("Labangon-only post"))
                .andExpect(jsonPath("$[1]").doesNotExist());
    }

    @Test
    void verifiedUserCanCommentOnPostsInTheirBarangay() throws Exception {
        Barangay barangay = barangayRepository.save(new Barangay(null, "Z Comment Test", "Cebu City"));
        String authorToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), authorToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), authorToken)
                .andExpect(status().isOk());
        String postBody = post("/api/posts", Map.of("category", "GENERAL", "body", "A post for comments"), authorToken)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Long postId = json.readTree(postBody).get("id").asLong();

        post("/api/posts/" + postId + "/comments", Map.of("body", "Helpful comment"), authorToken)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.author").value("Juan dela Cruz"))
                .andExpect(jsonPath("$.body").value("Helpful comment"));
        mvc.perform(get("/api/posts").header("Authorization", "Bearer " + authorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].comments[0].body").value("Helpful comment"));

        Barangay otherBarangay = barangayRepository.save(new Barangay(null, "Z Other Comment Test", "Cebu City"));
        String outsiderToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", otherBarangay.getId()), outsiderToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), outsiderToken)
                .andExpect(status().isOk());
        post("/api/posts/" + postId + "/comments", Map.of("body", "Should not be visible"), outsiderToken)
                .andExpect(status().isNotFound());
    }

    @Test
    void verifiedOfficialCanCreateAnnouncementWithTitleContentAndType() throws Exception {
        Barangay barangay = barangayRepository.save(new Barangay(null, "Z Announcement Test", "Cebu City"));
        String officialToken = register(uniqueEmail(), "OFFICIAL");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), officialToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), officialToken)
                .andExpect(status().isOk());

        post("/api/posts", Map.of(
                "category", "ANNOUNCEMENT",
                "title", "Free anti-rabies vaccination",
                "body", "Visit the covered court this Saturday from 8 AM to 12 NN.",
                "announcementType", "HEALTH_CAMPAIGN"), officialToken)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("Announcement"))
                .andExpect(jsonPath("$.title").value("Free anti-rabies vaccination"))
                .andExpect(jsonPath("$.noticeType").value("Health Campaign"));
    }

    @Test
    void residentsAndAdminsCannotCreateOfficialAnnouncements() throws Exception {
        Barangay barangay = barangayRepository.save(new Barangay(null, "Z Announcement Restriction", "Cebu City"));
        String residentToken = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), residentToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), residentToken)
                .andExpect(status().isOk());

        Map<String, String> announcement = Map.of(
                "category", "ANNOUNCEMENT", "title", "Official message",
                "body", "This must come from an official.", "announcementType", "MEETING");
        post("/api/posts", announcement, residentToken)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Only officials can create announcements."));

        String adminToken = register(uniqueEmail(), "ADMIN");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), adminToken)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), adminToken)
                .andExpect(status().isOk());
        // Administrators use system-administration routes, not the official notice route.
        post("/api/posts", announcement, adminToken)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Only officials can create announcements."));
    }

    @Test
    void verifiedUserCanSubmitConcernWithPersistedMapPin() throws Exception {
        Barangay barangay = new Barangay(null, "Z Concern Map Test", "Cebu City");
        barangay.setBoundaryGeoJson("{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.32]]]}");
        barangay = barangayRepository.save(barangay);
        String token = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token)
                .andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), token)
                .andExpect(status().isOk());

        post("/api/posts", Map.of("category", "CONCERN", "body", "Road needs repair"), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Pin the concern location on the map before submitting."));
        postConcernWithPhoto(Map.of(
                "category", "CONCERN", "body", "Road needs repair",
                "latitude", 10.325, "longitude", 123.905,
                "locationLabel", "Near the covered court"), token)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.latitude").value(10.325))
                .andExpect(jsonPath("$.longitude").value(123.905))
                .andExpect(jsonPath("$.location").value("Near the covered court"));

        postConcernWithPhoto(Map.of(
                "category", "CONCERN", "body", "Pin outside the barangay",
                "latitude", 10.40, "longitude", 123.95), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("The concern pin must be inside your selected barangay boundary."));
    }

    @Test
    void concernRejectsDuplicateSubmissionsAndPhotoUploadFailures() throws Exception {
        Barangay barangay = new Barangay(null, "Z Concern Resilience Test", "Cebu City");
        barangay.setBoundaryGeoJson("{\"type\":\"Polygon\",\"coordinates\":[[[123.0,10.0],[124.0,10.0],[124.0,11.0],[123.0,11.0],[123.0,10.0]]]}");
        barangay = barangayRepository.save(barangay);
        String token = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token).andExpect(status().isOk());
        put("/api/users/me/location-confirmation", Map.of("confirmed", true), token).andExpect(status().isOk());
        Map<String, Object> concern = Map.of("category", "CONCERN", "body", "Street light is broken",
                "latitude", 10.5, "longitude", 123.5, "locationLabel", "Corner lot");
        postConcernWithPhoto(concern, token).andExpect(status().isCreated());
        postConcernWithPhoto(concern, token).andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("This concern was already submitted recently. Please wait before sending it again."));

        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Photo upload failed. Please try again."))
                .when(photoUploadService).upload(any());
        postConcernWithPhoto(Map.of("category", "CONCERN", "body", "Another issue needs evidence",
                        "latitude", 10.6, "longitude", 123.6, "locationLabel", "Other corner"), token)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("Photo upload failed. Please try again."));
    }

    @Test
    void authenticatedUserCanRegisterAndRefreshAnFcmDeviceToken() throws Exception {
        String email = uniqueEmail();
        String token = register(email, "RESIDENT");
        String deviceToken = "fcm-device-token-example-123";

        put("/api/users/me/fcm-token", Map.of("token", deviceToken), token)
                .andExpect(status().isNoContent());
        put("/api/users/me/fcm-token", Map.of("token", deviceToken), token)
                .andExpect(status().isNoContent());

        assertThat(fcmDeviceTokenRepository.findByToken(deviceToken)).isPresent();
        assertThat(fcmDeviceTokenRepository.findByToken(deviceToken).orElseThrow().getToken()).isEqualTo(deviceToken);
    }

    @Test
    void onlySameBarangayOfficialCanUpdateAConcernStatusAndResidentsCanSeeIt() throws Exception {
        Barangay barangay = new Barangay(null, "Z Concern Status Test", "Cebu City");
        barangay.setBoundaryGeoJson("{\"type\":\"Polygon\",\"coordinates\":[[[123.90,10.32],[123.91,10.32],[123.91,10.33],[123.90,10.32]]]}");
        barangay = barangayRepository.save(barangay);
        String residentToken = register(uniqueEmail(), "RESIDENT");
        String officialToken = register(uniqueEmail(), "OFFICIAL");
        for (String token : new String[]{residentToken, officialToken}) {
            put("/api/users/me/barangay", Map.of("barangayId", barangay.getId()), token).andExpect(status().isOk());
            put("/api/users/me/location-confirmation", Map.of("confirmed", true), token).andExpect(status().isOk());
        }
        String concernResponse = postConcernWithPhoto(Map.of("category", "CONCERN", "body", "Drain is blocked",
                "latitude", 10.325, "longitude", 123.905), residentToken)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long concernId = json.readTree(concernResponse).get("id").asLong();

        patch("/api/posts/" + concernId + "/concern-status", Map.of("status", "ACKNOWLEDGED"), residentToken)
                .andExpect(status().isForbidden());
        patch("/api/posts/" + concernId + "/concern-status", Map.of("status", "IN_PROGRESS"), officialToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        mvc.perform(get("/api/posts").header("Authorization", "Bearer " + residentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("IN_PROGRESS"));
    }

    // ---------- Change password ----------

    @Test
    void changePasswordRequiresCurrentPasswordAndValidConfirmation() throws Exception {
        String token = register(uniqueEmail(), "RESIDENT");
        put("/api/users/me/password", Map.of("currentPassword", "Wrong12345", "newPassword", "NewPass456",
                "confirmPassword", "NewPass456"), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Current password is incorrect."));
        put("/api/users/me/password", Map.of("currentPassword", PASSWORD, "newPassword", "NewPass456",
                "confirmPassword", "Different789"), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("New password and confirmation do not match."));
        put("/api/users/me/password", Map.of("currentPassword", PASSWORD, "newPassword", "nodigits",
                "confirmPassword", "nodigits"), token)
                .andExpect(status().isBadRequest());
        put("/api/users/me/password", Map.of("currentPassword", PASSWORD, "newPassword", PASSWORD,
                "confirmPassword", PASSWORD), token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("New password must be different from your current password."));
    }

    @Test
    void changePasswordInvalidatesOldPasswordAndOldSessions() throws Exception {
        String email = uniqueEmail();
        String oldToken = register(email, "OFFICIAL");

        String body = put("/api/users/me/password", Map.of("currentPassword", PASSWORD, "newPassword", "NewPass456",
                "confirmPassword", "NewPass456"), oldToken)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String newToken = json.readTree(body).at("/auth/token").asText();

        login(email, PASSWORD).andExpect(status().isUnauthorized());
        login(email, "NewPass456").andExpect(status().isOk());
        getMe(oldToken).andExpect(status().isUnauthorized());
        getMe(newToken).andExpect(status().isOk());
    }

    // ---------- Forgot / reset password ----------

    @Test
    void forgotPasswordDoesNotRevealWhetherEmailExists() throws Exception {
        String email = uniqueEmail();
        register(email, "RESIDENT");
        String known = post("/api/auth/forgot-password", Map.of("email", email), null)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String unknownEmail = "nobody-" + UUID.randomUUID() + "@test.com";
        String unknown = post("/api/auth/forgot-password", Map.of("email", unknownEmail), null)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(known).isEqualTo(unknown);
        verify(mailService).sendPasswordResetLink(eq(email), anyString(), anyString(), anyLong());
        verify(mailService, never()).sendPasswordResetLink(eq(unknownEmail), anyString(), anyString(), anyLong());

        post("/api/auth/forgot-password", Map.of("email", "not-an-email"), null).andExpect(status().isBadRequest());
    }

    @Test
    void resetPasswordWithValidTokenWorksOnceAndRevokesSessions() throws Exception {
        String email = uniqueEmail();
        String oldSession = register(email, "RESIDENT");
        String token = requestResetAndCaptureToken(email);

        assertThat(token).hasSizeGreaterThanOrEqualTo(43);
        // Only the hash is stored, never the raw token.
        assertThat(tokenRepository.findAll()).noneMatch(t -> t.getTokenHash().equals(token));

        mvc.perform(get("/api/auth/reset-password/validate").param("token", token)).andExpect(status().isOk());

        post("/api/auth/reset-password", Map.of("token", token, "newPassword", "Mismatch1",
                "confirmPassword", "Mismatch2"), null).andExpect(status().isBadRequest());
        // A failed attempt must not burn the token.
        post("/api/auth/reset-password", Map.of("token", token, "newPassword", "ResetPass789",
                "confirmPassword", "ResetPass789"), null).andExpect(status().isOk());

        login(email, PASSWORD).andExpect(status().isUnauthorized());
        login(email, "ResetPass789").andExpect(status().isOk());
        getMe(oldSession).andExpect(status().isUnauthorized());

        // Single use.
        post("/api/auth/reset-password", Map.of("token", token, "newPassword", "Another123",
                "confirmPassword", "Another123"), null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("invalid or has expired")));
        mvc.perform(get("/api/auth/reset-password/validate").param("token", token)).andExpect(status().isBadRequest());
    }

    @Test
    void expiredOrUnknownResetTokenIsRejected() throws Exception {
        String email = uniqueEmail();
        register(email, "RESIDENT");
        String token = requestResetAndCaptureToken(email);

        tokenRepository.findAll().forEach(t -> {
            t.setExpiresAt(Instant.now().minusSeconds(1));
            tokenRepository.save(t);
        });
        post("/api/auth/reset-password", Map.of("token", token, "newPassword", "ResetPass789",
                "confirmPassword", "ResetPass789"), null).andExpect(status().isBadRequest());
        post("/api/auth/reset-password", Map.of("token", "made-up-token", "newPassword", "ResetPass789",
                "confirmPassword", "ResetPass789"), null).andExpect(status().isBadRequest());
        login(email, PASSWORD).andExpect(status().isOk());
    }
}
