package com.skillbridge.backend.repository;

import com.skillbridge.backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, String> {

    boolean existsByEmail(String email);

    Optional<User> findByEmail(String email);

    Optional<User> findByGoogleSubject(String googleSubject);

    Optional<User> findByLoginToken(String loginToken);

    @Modifying
    @Query("UPDATE User u SET u.loginToken = NULL, " +
           "u.loginTokenExpiry = NULL " +
           "WHERE u.loginToken = :hashedToken")
    int invalidateLoginToken(@Param("hashedToken") String hashedToken);
}
