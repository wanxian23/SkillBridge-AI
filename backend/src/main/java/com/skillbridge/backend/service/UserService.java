package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.GoogleAuthRequest;
import org.springframework.security.oauth2.jwt.Jwt;

import com.skillbridge.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.UUID;

import com.skillbridge.backend.dto.RegisterRequest;
import java.nio.charset.StandardCharsets;

import com.skillbridge.backend.entity.User;
import java.time.LocalDateTime;
import java.util.Locale;
import jakarta.persistence.EntityManager;
import org.springframework.transaction.annotation.Transactional;

import com.skillbridge.backend.exception.DuplicateEmailException;

import com.skillbridge.backend.dto.LoginRequest;

import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.exception.InactiveAccountException;

import java.time.ZoneOffset;

import com.skillbridge.backend.dto.LoginResult;
import com.skillbridge.backend.dto.LoginResponse;

import com.skillbridge.backend.dto.UserResponse;
import static com.skillbridge.backend.service.PasswordResetService.Purpose.VERIFY;

@Service
public class UserService {

    // Token validity duration in hours
    private static final long TOKEN_VALIDITY_HOURS = 24;

    private final UserRepository userRepository;

    // Use for password hashing and verification
    private final PasswordEncoder passwordEncoder;

    // Use for database operations
    private final EntityManager entityManager;

    // Use for generating and hashing login tokens
    private final TokenService tokenService;
    private final GoogleIdentityService googleIdentityService;
    private final PasswordResetService pins;
    private final PasswordResetMail mail;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EntityManager entityManager,
            TokenService tokenService,
            GoogleIdentityService googleIdentityService,
            PasswordResetService pins,
            PasswordResetMail mail) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.entityManager = entityManager;
        this.tokenService = tokenService;
        this.googleIdentityService = googleIdentityService;
        this.pins = pins;
        this.mail = mail;
    }

    public long countUsers() {
        return userRepository.count();
    }

    // Method to generate a unique user ID
    private String generateUserId() {
        String userId;

        do {
            userId = "U" + UUID.randomUUID()
                    .toString()
                    .replace("-", "")
                    .substring(0, 9)
                    .toUpperCase();
        } while (userRepository.existsById(userId));

        return userId;
    }

    // Validate registration details
    private void validateRegistration(RegisterRequest request) {
        if (request == null) {
            throw new IllegalArgumentException(
                    "Registration details are required.");
        }

        validateRegistrationProfile(request);

        if (request.getPassword() == null ||
            request.getPassword().isBlank() ||
            request.getPassword().length() < 8 ||
            request.getPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException(
                    "Password must contain at least 8 characters and not exceed 72 bytes.");
        }
    }

    private void validateRegistrationProfile(RegisterRequest request) {
        // Validate full name
        if (request.getFullName() == null ||
            request.getFullName().isBlank() ||
            request.getFullName().length() > 100) {

            throw new IllegalArgumentException(
                    "Full name is required and must not exceed 100 characters.");
        }

        // Validate email
        if (request.getEmail() == null ||
            request.getEmail().length() > 100 ||
            !request.getEmail().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {

            throw new IllegalArgumentException(
                    "Please enter a valid email address.");
        }

        // Validate phone number
        if (request.getPhone() == null ||
            !request.getPhone().matches("^[0-9]{10,11}$")) {

            throw new IllegalArgumentException(
                    "Phone number must contain 10 to 11 digits.");
        }

        // Validate role
        if (!"J".equals(request.getRole()) &&
            !"R".equals(request.getRole())) {

            throw new IllegalArgumentException(
                    "Invalid registration role.");
        }
    }

    private void validateLogin(LoginRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Login details are required.");
        }

        // Validate email
        if (request.getEmail() == null ||
            request.getEmail().isBlank() ||
            request.getEmail().trim().length() > 100 ||
            !request.getEmail().trim()
                    .matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {

            throw new IllegalArgumentException(
                    "Please enter a valid email address.");
        }

        // Validate password
        if (request.getPassword() == null ||
            request.getPassword().isBlank()) {

            throw new IllegalArgumentException(
                    "Password is required.");
        }

        if (request.getPassword()
                .getBytes(StandardCharsets.UTF_8).length > 72) {

            throw new IllegalArgumentException(
                    "Password must not exceed 72 bytes.");
        }
    }

    private User verifyCredentials(LoginRequest request) {

        // Validate login input
        validateLogin(request);

        // Normalize email
        String email = request.getEmail()
                .trim().toLowerCase(Locale.ROOT);

        // Retrieve user by email
        User user = userRepository.findByEmailForUpdate(email)
                .orElseThrow(() ->
                        new InvalidCredentialsException(
                                "Invalid email or password."));

        // Verify password
        if (user.getPassword() == null || !passwordEncoder.matches(
                request.getPassword(), user.getPassword())) {

            throw new InvalidCredentialsException(
                    "Invalid email or password.");
        }

        requireActive(user);
        return user;
    }

    private void requireActive(User user) {
        if (!"ACTIVE".equals(user.getAccountStatus())) {

            throw new InactiveAccountException(
                    "Your account is suspended or banned.");
        }

    }

    @Transactional
    public LoginResult register(RegisterRequest request) {

        // 1. Validate registration input
        validateRegistration(request);
        requireVerificationMail();
        User user = createUser(request, passwordEncoder.encode(request.getPassword()), null);
        pins.issue(user, VERIFY);
        return createLogin(user, true);
    }

    private User createUser(RegisterRequest request, String passwordHash, String googleSubject) {
        // 2. Normalize email address
        String email = request.getEmail()
                .trim()
                .toLowerCase(Locale.ROOT);

        // 3. Check whether email already exists
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException(
                    "Email is already registered.");
        }

        // 4. Create a new User object
        User user = new User();

        user.setUserId(generateUserId());
        user.setFullName(request.getFullName().trim());
        user.setEmail(email);
        user.setPhone(request.getPhone());
        user.setRole(request.getRole());
        user.setAccountStatus("ACTIVE");

        // 5. Hash password
        user.setPassword(passwordHash);
        user.setGoogleSubject(googleSubject);
        user.setEmailVerified(googleSubject != null);

        // 6. Set account creation time
        user.setCreatedAt(LocalDateTime.now());
        user.setLoginToken(null);
        user.setLoginTokenExpiry(null);

        // 7. Insert user into database
        entityManager.persist(user);
        entityManager.flush();
        return user;
    }

    @Transactional
    public LoginResult login(LoginRequest request) {

        // 1. Verify credentials and account status
        User user = verifyCredentials(request);
        boolean codeRequested = !user.isEmailVerified() && pins.isConfigured() && mail.isConfigured()
                && pins.issue(user, VERIFY);
        return createLogin(user, codeRequested);
    }

    @Transactional
    public LoginResponse verificationStatus(String token) {
        return accountResponse(requirePendingVerification(token));
    }

    @Transactional
    public LoginResponse resendVerification(String token) {
        User user = requirePendingVerification(token);
        requireVerificationMail();
        issueVerification(user);
        return accountResponse(user);
    }

    @Transactional
    public LoginResponse changeVerificationEmail(String token, String email) {
        User user = requirePendingVerification(token);
        requireVerificationMail();
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (normalized.equals(user.getEmail())) {
            throw new IllegalArgumentException("Enter a different email address, or request another code.");
        }
        if (userRepository.existsByEmail(normalized)) {
            throw new DuplicateEmailException("Email is already registered.");
        }
        user.setEmail(normalized);
        issueVerification(user);
        return accountResponse(user);
    }

    @Transactional
    public LoginResult confirmEmail(String token, String code) {
        User user = requirePendingVerification(token);
        if (!pins.isConfigured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        if (!pins.consume(user, code, VERIFY)) return null;
        user.setEmailVerified(true);
        return createLogin(user);
    }

    private void issueVerification(User user) {
        if (!pins.issue(user, VERIFY)) {
            throw new IllegalArgumentException("Wait one minute after the last code request and try again.");
        }
    }

    private void requireVerificationMail() {
        if (!pins.isConfigured() || !mail.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    private User requirePendingVerification(String token) {
        if (token == null || !token.matches("^[A-Za-z0-9_-]{43}$")) {
            throw new InvalidCredentialsException("Sign in to resume email verification.");
        }
        User user = userRepository.findByLoginTokenForUpdate(tokenService.hashToken(token))
                .orElseThrow(() -> new InvalidCredentialsException("Sign in to resume email verification."));
        if (user.isEmailVerified() || user.getLoginTokenExpiry() == null
                || !user.getLoginTokenExpiry().isAfter(LocalDateTime.now(ZoneOffset.UTC))) {
            throw new InvalidCredentialsException("Sign in to resume email verification.");
        }
        requireActive(user);
        return user;
    }

    @Transactional
    public LoginResult registerWithGoogle(GoogleAuthRequest request) {
        Jwt identity = googleIdentityService.verify(request.credential());
        String email = identity.getClaimAsString("email");
        String hostedDomain = identity.getClaimAsString("hd");
        if (email == null || (!email.toLowerCase(Locale.ROOT).endsWith("@gmail.com")
                && (hostedDomain == null || hostedDomain.isBlank()))) {
            throw new IllegalArgumentException("Use a Gmail or Google Workspace address for Google registration.");
        }
        if (userRepository.findByGoogleSubject(identity.getSubject()).isPresent()) {
            throw new DuplicateEmailException("This Google account is already registered. Sign in with Google.");
        }
        RegisterRequest profile = new RegisterRequest();
        profile.setFullName(request.fullName());
        profile.setEmail(email);
        profile.setPhone(request.phone());
        profile.setRole(request.role());
        validateRegistrationProfile(profile);
        return createLogin(createUser(profile, null, identity.getSubject()));
    }

    @Transactional
    public LoginResult loginWithGoogle(GoogleAuthRequest request) {
        Jwt identity = googleIdentityService.verify(request.credential());
        User user = userRepository.findByGoogleSubject(identity.getSubject())
                .orElseThrow(() -> new InvalidCredentialsException(
                        "Google is not linked to an account. Register with Google or sign in with your password and link it."));
        requireActive(user);
        return createLogin(user);
    }

    @Transactional
    public void linkGoogle(String userId, GoogleAuthRequest request) {
        Jwt identity = googleIdentityService.verify(request.credential());
        User user = entityManager.find(User.class, userId, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        if (user == null) {
            throw new InvalidCredentialsException("Sign in before linking Google.");
        }
        requireActive(user);
        String subject = identity.getSubject();
        if (user.getGoogleSubject() != null && !user.getGoogleSubject().equals(subject)) {
            throw new DuplicateEmailException("A different Google account is already linked.");
        }
        if (userRepository.findByGoogleSubject(subject)
                .filter(existing -> !existing.getUserId().equals(userId)).isPresent()) {
            throw new DuplicateEmailException("This Google account is already linked to another user.");
        }
        user.setGoogleSubject(subject);
        entityManager.flush();
    }

    private LoginResult createLogin(User user) {
        return createLogin(user, false);
    }

    private LoginResult createLogin(User user, boolean codeRequested) {
        // 2. Generate a secure random token
        String token = tokenService.generateToken();

        // 3. Hash the token
        String hashedToken = tokenService.hashToken(token);

        // 4. Calculate token expiration time
        LocalDateTime expiry = LocalDateTime.now(ZoneOffset.UTC)
                .plusHours(TOKEN_VALIDITY_HOURS);

        // 5. Update user's login token and expiry
        user.setLoginToken(hashedToken);
        user.setLoginTokenExpiry(expiry);

        // 6. Flush changes to the database
        entityManager.flush();

        // 7. Construct login response
        return new LoginResult(token, accountResponse(user, codeRequested));
    }

    private LoginResponse accountResponse(User user) {
        return accountResponse(user, false);
    }

    private LoginResponse accountResponse(User user, boolean codeRequested) {
        return new LoginResponse(
                user.isEmailVerified() ? "Login successful." : "Pending email verification.",
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                !user.isEmailVerified(),
                codeRequested
        );
    }

    @Transactional(readOnly = true)
    public User validateToken(String token) {

        // 1. Validate token presence and format
        if (token == null ||
            !token.matches("^[A-Za-z0-9_-]{43}$")) {

            throw new InvalidCredentialsException(
                    "Invalid or missing login token.");
        }

        // 2. Hash the received token
        String hashedToken = tokenService.hashToken(token);

        // 3. Retrieve user by token hash
        User user = userRepository.findByLoginToken(hashedToken)
                .orElseThrow(() ->
                        new InvalidCredentialsException(
                                "Invalid login token."));

        // 4. Check token expiration
        if (user.getLoginTokenExpiry() == null ||
            !user.getLoginTokenExpiry().isAfter(
                    LocalDateTime.now(ZoneOffset.UTC))) {

            throw new InvalidCredentialsException(
                    "Login token has expired.");
        }

        // 5. Check account status
        if (!"ACTIVE".equals(user.getAccountStatus())) {

            throw new InactiveAccountException(
                    "Your account is suspended or banned.");
        }

        // 6. Return authenticated user internally
        if (!user.isEmailVerified()) {
            throw new InvalidCredentialsException("Verify your email before signing in.");
        }
        return user;
    }

    // Retrieve current user details for authenticated requests
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(String userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new InvalidCredentialsException(
                        "User account not found."));

        if (!"ACTIVE".equals(user.getAccountStatus())) {
            throw new InactiveAccountException(
                    "Your account is suspended or banned.");
        }

        return new UserResponse(
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getGoogleSubject() != null
        );
    }

    // Invalidate the login token to log out the user
    @Transactional
    public void logout(String token) {

        if (token == null || !token.matches("^[A-Za-z0-9_-]{43}$")) {
            return;
        }

        String hashedToken = tokenService.hashToken(token);

        userRepository.invalidateLoginToken(hashedToken);
    }
}
