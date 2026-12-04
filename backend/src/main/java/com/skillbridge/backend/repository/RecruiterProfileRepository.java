package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public class RecruiterProfileRepository {
    private final JdbcTemplate jdbc;

    public RecruiterProfileRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public RecruiterProfile getProfile(String userId) {
        return jdbc.queryForObject("""
                SELECT u.FullName, u.Email, u.Phone,
                       r.Company_Name, r.Registered_Company_Name, r.Company_Reg_No,
                       r.Company_Website, r.Company_Address, r.Company_Description,
                       r.Job_Position
                FROM `USER` u
                LEFT JOIN RECRUITER r ON r.UserID = u.UserID
                WHERE u.UserID = ? AND u.Role = 'R' AND u.Account_Status = 'ACTIVE'
                """, (rs, row) -> new RecruiterProfile(
                rs.getString("FullName"), rs.getString("Email"), rs.getString("Phone"),
                value(rs, "Company_Name"), value(rs, "Registered_Company_Name"),
                value(rs, "Company_Reg_No"), value(rs, "Company_Website"),
                value(rs, "Company_Address"), value(rs, "Company_Description"),
                value(rs, "Job_Position")), userId);
    }

    public void saveProfile(String userId, RecruiterProfile profile) {
        int updated = jdbc.update("""
                UPDATE `USER`
                SET FullName = ?, Email = ?, Phone = ?
                WHERE UserID = ? AND Role = 'R' AND Account_Status = 'ACTIVE'
                """, profile.name().strip(), profile.email().strip().toLowerCase(),
                profile.phone().strip(), userId);

        if (updated == 0) {
            throw new IllegalArgumentException("Active recruiter account not found.");
        }

        jdbc.update("""
                INSERT INTO RECRUITER (
                    UserID, Company_Name, Company_Reg_No, Company_Description,
                    Company_Website, Company_Address, Job_Position, Registered_Company_Name
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?) AS incoming
                ON DUPLICATE KEY UPDATE
                    Company_Name = incoming.Company_Name,
                    Company_Reg_No = incoming.Company_Reg_No,
                    Company_Description = incoming.Company_Description,
                    Company_Website = incoming.Company_Website,
                    Company_Address = incoming.Company_Address,
                    Job_Position = incoming.Job_Position,
                    Registered_Company_Name = incoming.Registered_Company_Name
                """, userId, profile.companyDisplayName().strip(),
                clean(profile.companyRegistrationNumber()), profile.companyDescription().strip(),
                clean(profile.companyWebsite()), profile.companyAddress().strip(),
                profile.jobPosition().strip(), clean(profile.registeredCompanyName()));
    }

    public CompanyVerificationResponse getVerification(String userId) {
        List<CompanyVerificationResponse> rows = jdbc.query("""
                SELECT VerificationID, Status, Submitted_At, Reviewed_At, Decision_Reason,
                       Registration_Evidence_Name, Authority_Evidence_Name
                FROM COMPANY_VERIFICATION
                WHERE RECRUITER_UserID = ?
                """, (rs, row) -> mapVerification(rs), userId);

        if (rows.isEmpty()) {
            return new CompanyVerificationResponse(
                    "NOT_SUBMITTED", null, null, null, null,
                    false, null, false, null);
        }
        return rows.get(0);
    }

    public void saveVerification(String userId, CompanyVerificationSubmission submission) {
        String verificationId = jdbc.query("""
                SELECT VerificationID
                FROM COMPANY_VERIFICATION
                WHERE RECRUITER_UserID = ?
                FOR UPDATE
                """, rs -> rs.next() ? rs.getString(1) : null, userId);

        if (verificationId == null) {
            verificationId = "EV" + UUID.randomUUID().toString()
                    .replace("-", "").substring(0, 8).toUpperCase();
        }

        jdbc.update("""
                INSERT INTO COMPANY_VERIFICATION (
                    VerificationID, Status, Submitted_At, Reviewed_At, Decision_Reason,
                    RECRUITER_UserID, USER_UserID,
                    Registration_Evidence_Name, Registration_Evidence_Type, Registration_Evidence_Data,
                    Authority_Evidence_Name, Authority_Evidence_Type, Authority_Evidence_Data,
                    Declaration_Confirmed
                ) VALUES (?, 'PENDING', ?, NULL, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, TRUE) AS incoming
                ON DUPLICATE KEY UPDATE
                    Status = 'PENDING', Submitted_At = incoming.Submitted_At,
                    Reviewed_At = NULL, Decision_Reason = NULL, USER_UserID = NULL,
                    Registration_Evidence_Name = incoming.Registration_Evidence_Name,
                    Registration_Evidence_Type = incoming.Registration_Evidence_Type,
                    Registration_Evidence_Data = incoming.Registration_Evidence_Data,
                    Authority_Evidence_Name = incoming.Authority_Evidence_Name,
                    Authority_Evidence_Type = incoming.Authority_Evidence_Type,
                    Authority_Evidence_Data = incoming.Authority_Evidence_Data,
                    Declaration_Confirmed = TRUE
                """, verificationId, LocalDateTime.now(), userId,
                submission.registrationEvidenceName(), submission.registrationEvidenceType(),
                decode(submission.registrationEvidenceData()),
                submission.authorityEvidenceName(), submission.authorityEvidenceType(),
                decode(submission.authorityEvidenceData()));
    }

    private static CompanyVerificationResponse mapVerification(ResultSet rs) throws SQLException {
        return new CompanyVerificationResponse(
                rs.getString("Status"), rs.getString("VerificationID"),
                rs.getTimestamp("Submitted_At").toLocalDateTime(),
                rs.getTimestamp("Reviewed_At") == null
                        ? null : rs.getTimestamp("Reviewed_At").toLocalDateTime(),
                rs.getString("Decision_Reason"),
                rs.getString("Registration_Evidence_Name") != null,
                rs.getString("Registration_Evidence_Name"),
                rs.getString("Authority_Evidence_Name") != null,
                rs.getString("Authority_Evidence_Name"));
    }

    private static String value(ResultSet rs, String column) throws SQLException {
        String result = rs.getString(column);
        return result == null ? "" : result;
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }

    private static byte[] decode(String encoded) {
        try {
            return java.util.Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Verification evidence must be valid Base64 data.");
        }
    }
}
