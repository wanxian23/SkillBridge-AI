package com.skillbridge.backend.security;

import com.skillbridge.backend.entity.User;
import com.skillbridge.backend.service.UserService;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.exception.InactiveAccountException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

public class TokenAuthenticationFilter extends OncePerRequestFilter {

    public static final String COOKIE_NAME = "skillbridge_token";

    private final UserService userService;

    public TokenAuthenticationFilter(UserService userService) {
        this.userService = userService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        // 1. Extract login token from cookie
        String token = extractToken(request);

        // 2. Authenticate user if token exists
        if (token != null) {

            try {

                User user = userService.validateToken(token);

                // 3. Create user authority based on role
                SimpleGrantedAuthority authority =
                        new SimpleGrantedAuthority(
                                "ROLE_" + user.getRole());

                // 4. Create authentication object
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                user.getUserId(),
                                null,
                                List.of(authority));

                // 5. Store authentication in security context
                SecurityContext context =
                        SecurityContextHolder.createEmptyContext();

                context.setAuthentication(authentication);

                SecurityContextHolder.setContext(context);

            } catch (InvalidCredentialsException |
                     InactiveAccountException ex) {

                SecurityContextHolder.clearContext();
            }
        }

        // 6. Continue processing the request
        filterChain.doFilter(request, response);
    }

    // Extract login token from request cookies
    private String extractToken(HttpServletRequest request) {

        Cookie[] cookies = request.getCookies();

        if (cookies != null) {

            for (Cookie cookie : cookies) {

                if (COOKIE_NAME.equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }

        return null;
    }
}