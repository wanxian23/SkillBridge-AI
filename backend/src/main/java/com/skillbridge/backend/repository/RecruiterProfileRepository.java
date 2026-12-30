package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationResponse.SubmittedProfile;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class RecruiterProfileRepository {
    public record VerificationEvidence(String filename, String contentType, byte[] data) {}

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

    public void savePublicProfile(String userId, RecruiterProfile profile) {
        int updated = jdbc.update("""
                UPDATE RECRUITER
                SET Company_Name = ?, Company_Description = ?, Company_Website = ?, Job_Position = ?
                WHERE UserID = ?
                """, profile.companyDisplayName().strip(), profile.companyDescription().strip(),
                clean(profile.companyWebsite()), profile.jobPosition().strip(), userId);
        if (updated == 0) {
            throw new IllegalArgumentException("Recruiter company profile not found.");
        }
    }

    public Optional<VerificationEvidence> findVerificationEvidence(String userId, boolean registration) {
        String columns = registration
                ? "Registration_Evidence_Name AS filename, Registration_Evidence_Type AS mime, Registration_Evidence_Data AS contents"
                : "Authority_Evidence_Name AS filename, Authority_Evidence_Type AS mime, Authority_Evidence_Data AS contents";
        return jdbc.query("SELECT " + columns + " FROM COMPANY_VERIFICATION WHERE RECRUITER_UserID = ?",
                (rs, row) -> new VerificationEvidence(rs.getString("filename"), rs.getString("mime"), rs.getBytes("contents")), userId)
                .stream().filter(file -> file.data() != null && file.data().length > 0).findFirst();
    }

    public CompanyVerificationResponse getVerification(String userId) {
        List<CompanyVerificationResponse> rows = jdbc.query("""
                SELECT VerificationID, Status, Submitted_At, Reviewed_At, Decision_Reason,
                       Registration_Evidence_Name, Authority_Evidence_Name, Declaration_Confirmed,
                       Registration_Evidence_Name IS NOT NULL AND Registration_Evidence_Type IS NOT NULL
                           AND OCTET_LENGTH(Registration_Evidence_Data) > 0 AS Has_Registration_Evidence,
                       Authority_Evidence_Name IS NOT NULL AND Authority_Evidence_Type IS NOT NULL
                           AND OCTET_LENGTH(Authority_Evidence_Data) > 0 AS Has_Authority_Evidence,
                       Submission_Profile IS NOT NULL AS Has_Snapshot,
                       Submission_Profile->>'$.companyName' AS Submitted_Company,
                       Submission_Profile->>'$.registration' AS Submitted_Registration,
                       Submission_Profile->>'$.address' AS Submitted_Address,
                       Submission_Profile->>'$.website' AS Submitted_Website,
                       Submission_Profile->>'$.recruiter' AS Submitted_Recruiter,
                       Submission_Profile->>'$.recruiterTitle' AS Submitted_Position,
                       Submission_Profile->>'$.email' AS Submitted_Email,
                       Submission_Profile->>'$.phone' AS Submitted_Phone
                FROM COMPANY_VERIFICATION
                WHERE RECRUITER_UserID = ?
                """, (rs, row) -> mapVerification(rs), userId);

        if (rows.isEmpty()) {
            return new CompanyVerificationResponse(
                    "NOT_SUBMITTED", null, null, null, null,
                    false, null, false, null, false, null);
        }
        return rows.get(0);
    }

    public void saveVerification(String userId, RecruiterProfile profile, CompanyVerificationSubmission submission,
                                 byte[] registrationEvidence, byte[] authorityEvidence) {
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
                    Declaration_Confirmed, Submission_Profile
                ) VALUES (?, 'PENDING', CURRENT_TIMESTAMP(6), NULL, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, TRUE,
                    JSON_OBJECT('companyName', ?, 'registration', ?, 'address', ?, 'website', ?,
                                'recruiter', ?, 'recruiterTitle', ?, 'email', ?, 'phone', ?)) AS incoming
                ON DUPLICATE KEY UPDATE
                    Status = 'PENDING', Submitted_At = incoming.Submitted_At,
                    Reviewed_At = NULL, Decision_Reason = NULL, USER_UserID = NULL,
                    Registration_Evidence_Name = COALESCE(incoming.Registration_Evidence_Name, COMPANY_VERIFICATION.Registration_Evidence_Name),
                    Registration_Evidence_Type = COALESCE(incoming.Registration_Evidence_Type, COMPANY_VERIFICATION.Registration_Evidence_Type),
                    Registration_Evidence_Data = COALESCE(incoming.Registration_Evidence_Data, COMPANY_VERIFICATION.Registration_Evidence_Data),
                    Authority_Evidence_Name = COALESCE(incoming.Authority_Evidence_Name, COMPANY_VERIFICATION.Authority_Evidence_Name),
                    Authority_Evidence_Type = COALESCE(incoming.Authority_Evidence_Type, COMPANY_VERIFICATION.Authority_Evidence_Type),
                    Authority_Evidence_Data = COALESCE(incoming.Authority_Evidence_Data, COMPANY_VERIFICATION.Authority_Evidence_Data),
                    Declaration_Confirmed = TRUE, Submission_Profile = incoming.Submission_Profile
                """, verificationId, userId,
                submission.registrationEvidenceName(), submission.registrationEvidenceType(),
                registrationEvidence,
                submission.authorityEvidenceName(), submission.authorityEvidenceType(),
                authorityEvidence, profile.registeredCompanyName(),
                profile.companyRegistrationNumber(), profile.companyAddress(), profile.companyWebsite(),
                profile.name(), profile.jobPosition(), profile.email(), profile.phone());
        jdbc.update("""
                INSERT INTO COMPANY_VERIFICATION_SUBMISSION_EVENT (VerificationID, Submitted_At)
                SELECT VerificationID, Submitted_At FROM COMPANY_VERIFICATION WHERE VerificationID = ?
                """, verificationId);
    }

    private static CompanyVerificationResponse mapVerification(ResultSet rs) throws SQLException {
        return new CompanyVerificationResponse(
                rs.getString("Status"), rs.getString("VerificationID"),
                rs.getTimestamp("Submitted_At").toLocalDateTime(),
                rs.getTimestamp("Reviewed_At") == null
                        ? null : rs.getTimestamp("Reviewed_At").toLocalDateTime(),
                rs.getString("Decision_Reason"),
                rs.getBoolean("Has_Registration_Evidence"),
                rs.getString("Registration_Evidence_Name"),
                rs.getBoolean("Has_Authority_Evidence"),
                rs.getString("Authority_Evidence_Name"),
                rs.getBoolean("Declaration_Confirmed"),
                rs.getBoolean("Has_Snapshot") ? new SubmittedProfile(
                        rs.getString("Submitted_Company"), rs.getString("Submitted_Registration"),
                        rs.getString("Submitted_Address"), rs.getString("Submitted_Website"),
                        rs.getString("Submitted_Recruiter"), rs.getString("Submitted_Position"),
                        rs.getString("Submitted_Email"), rs.getString("Submitted_Phone")) : null);
    }

    private static String value(ResultSet rs, String column) throws SQLException {
        String result = rs.getString(column);
        return result == null ? "" : result;
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }

}
