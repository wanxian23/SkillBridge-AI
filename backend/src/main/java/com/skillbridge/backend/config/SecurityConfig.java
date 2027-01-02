package com.skillbridge.backend.config;

import com.skillbridge.backend.security.TokenAuthenticationFilter;
import com.skillbridge.backend.service.UserService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.config.Customizer;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final UserService userService;

    public SecurityConfig(UserService userService) {
        this.userService = userService;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http

            // Enable CORS with default configuration
            .cors(Customizer.withDefaults())

            // Configure CSRF protection
            .csrf(csrf -> csrf

                .csrfTokenRepository(
                    CookieCsrfTokenRepository.withHttpOnlyFalse())

                .csrfTokenRequestHandler(
                    new CsrfTokenRequestAttributeHandler())
            )

            // 1. Disable default login form
            .formLogin(AbstractHttpConfigurer::disable)

            // 2. Disable HTTP Basic authentication
            .httpBasic(AbstractHttpConfigurer::disable)

            // 3. Disable default logout mechanism
            .logout(AbstractHttpConfigurer::disable)

            // 4. Use stateless authentication
            .sessionManagement(session -> session
                .sessionCreationPolicy(
                    SessionCreationPolicy.STATELESS))

            // Configure security error responses
            .exceptionHandling(exception -> exception

                // 401 Unauthorized
                .authenticationEntryPoint((request, response, ex) -> {

                    response.setStatus(
                            HttpServletResponse.SC_UNAUTHORIZED);

                    response.setContentType("application/json");
                    response.setCharacterEncoding("UTF-8");

                    response.getWriter().write(
                            "{\"message\":\"Authentication required. Please log in.\"}");
                })

                // 403 Forbidden
                .accessDeniedHandler((request, response, ex) -> {

                    response.setStatus(
                            HttpServletResponse.SC_FORBIDDEN);

                    response.setContentType("application/json");
                    response.setCharacterEncoding("UTF-8");

                    response.getWriter().write(
                            "{\"message\":\"Access denied.\"}");
                })
            )

            // 5. Configure endpoint authorization
            .authorizeHttpRequests(auth -> auth

                // Public endpoints
                .requestMatchers(HttpMethod.GET, "/api/users/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/users/register", "/api/users/login").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/users/password-reset/request",
                        "/api/users/password-reset/confirm").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/users/email-verification").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/users/email-verification/resend",
                        "/api/users/email-verification/change-email",
                        "/api/users/email-verification/confirm").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/users/google/register", "/api/users/google/login").permitAll()

                // Shared authenticated endpoints
                .requestMatchers(HttpMethod.GET, "/api/users/me").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/users/google/link").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/users/logout").permitAll()

                // Shared authenticated notification inbox
                .requestMatchers("/api/notifications/**").authenticated()
                .requestMatchers("/api/support/**").hasAnyRole("J", "R")

                // Job Seeker endpoints
                .requestMatchers("/api/job-seekers/**").hasRole("J")

                // Recruiter endpoints
                .requestMatchers("/api/recruiters/**").hasRole("R")

                // Administrator endpoints
                .requestMatchers(HttpMethod.GET, "/api/users/count").hasRole("A")
                .requestMatchers("/api/admin/**").hasRole("A")

                // Deny all endpoints without explicit authorization rules
                .anyRequest().denyAll()
            )

            // 6. Register custom authentication filter
            .addFilterBefore(
                new TokenAuthenticationFilter(userService),
                UsernamePasswordAuthenticationFilter.class
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.frontend.url}") String frontendUrl) {

        CorsConfiguration configuration =
                new CorsConfiguration();

        // 1. Allow requests from React frontend
        configuration.setAllowedOrigins(
                List.of(frontendUrl));

        // 2. Allow HTTP methods
        configuration.setAllowedMethods(
                List.of(
                        "GET",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                        "OPTIONS"
                ));

        // 3. Allow request headers
        configuration.setAllowedHeaders(
                List.of(
                        "Content-Type",
                        "X-XSRF-TOKEN"
                ));

        // 4. Allow cookies to be included
        configuration.setAllowCredentials(true);

        // 5. Cache preflight response for one hour
        configuration.setMaxAge(3600L);

        // 6. Apply configuration to all API endpoints
        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration(
                "/api/**", configuration);

        return source;
    }
}
