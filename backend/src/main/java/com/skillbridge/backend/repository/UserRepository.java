package com.skillbridge.backend.repository;

import com.skillbridge.backend.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, String> {

    boolean existsByEmail(String email);

    Optional<User> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.email = :email")
    Optional<User> findByEmailForUpdate(@Param("email") String email);

    Optional<User> findByGoogleSubject(String googleSubject);

    Optional<User> findByLoginToken(String loginToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.loginToken = :token")
    Optional<User> findByLoginTokenForUpdate(@Param("token") String token);

    @Modifying
    @Query("UPDATE User u SET u.loginToken = NULL, " +
           "u.loginTokenExpiry = NULL " +
           "WHERE u.loginToken = :hashedToken")
    int invalidateLoginToken(@Param("hashedToken") String hashedToken);
}
