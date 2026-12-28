package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.RecruiterProfileChange.Request;
import com.skillbridge.backend.dto.RecruiterProfileChange.Submission;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

@Repository
public class RecruiterProfileChangeRepository {
    private static final String REQUESTS = """
            SELECT c.RequestID, c.Request_Type, c.Status, c.Submitted_At, c.Reviewed_At, c.Decision_Reason,
                   r.Company_Name, r.Company_Reg_No,
                   c.Current_Profile->>'$.representative' AS Current_Representative,
                   c.Requested_Profile->>'$.representative' AS Requested_Representative,
                   c.Current_Profile->>'$.address' AS Current_Address,
                   c.Requested_Profile->>'$.address' AS Requested_Address,
                   COALESCE(c.Current_Profile->>'$.registeredCompanyName', r.Registered_Company_Name, r.Company_Name)
                       AS Current_Registered_Company_Name,
                   c.Requested_Profile->>'$.registeredCompanyName' AS Requested_Registered_Company_Name,
                   c.Registration_Evidence_Name, c.Authority_Evidence_Name, c.Declaration_Confirmed
            FROM COMPANY_PROFILE_CHANGE_REQUEST c
            JOIN RECRUITER r ON r.UserID = c.RECRUITER_UserID
            """;

    public record Evidence(String filename, byte[] data) {}

    private final JdbcTemplate jdbc;

    public RecruiterProfileChangeRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Request> latest(String recruiterId) {
        return jdbc.query(REQUESTS + " WHERE c.RECRUITER_UserID = ? ORDER BY c.Submitted_At DESC LIMIT 1",
                (rs, row) -> map(rs), recruiterId).stream().findFirst();
    }

    public List<Request> list() {
        return jdbc.query(REQUESTS + " ORDER BY (c.Status = 'PENDING') DESC, c.Submitted_At DESC",
                (rs, row) -> map(rs));
    }

    public Optional<Request> find(String id) {
        return jdbc.query(REQUESTS + " WHERE c.RequestID = ?", (rs, row) -> map(rs), id).stream().findFirst();
    }

    public String recruiterId(String id) {
        return jdbc.queryForObject("""
                SELECT RECRUITER_UserID FROM COMPANY_PROFILE_CHANGE_REQUEST WHERE RequestID = ?
                """, String.class, id);
    }

    public boolean hasPending(String recruiterId) {
        Boolean pending = jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM COMPANY_PROFILE_CHANGE_REQUEST
                              WHERE RECRUITER_UserID = ? AND Status = 'PENDING')
                """, Boolean.class, recruiterId);
        return Boolean.TRUE.equals(pending);
    }

    public void lockRecruiter(String recruiterId) {
        jdbc.queryForObject("SELECT UserID FROM RECRUITER WHERE UserID = ? FOR UPDATE",
                String.class, recruiterId);
    }

    public int submit(String id, String recruiterId, String currentPic, String requestedPic,
                      String currentAddress, String requestedAddress,
                      String currentRegisteredName, String requestedRegisteredName, Submission input,
                      byte[] registrationEvidence, byte[] authorityEvidence) {
        return jdbc.update("""
                INSERT INTO COMPANY_PROFILE_CHANGE_REQUEST (
                    RequestID, RECRUITER_UserID, Request_Type, Status, Submitted_At, Current_Profile, Requested_Profile,
                    Registration_Evidence_Name, Registration_Evidence_Type, Registration_Evidence_Data,
                    Authority_Evidence_Name, Authority_Evidence_Type, Authority_Evidence_Data,
                    Declaration_Confirmed
                )
                SELECT ?, ?, ?, 'PENDING', CURRENT_TIMESTAMP(6),
                       JSON_OBJECT('representative', ?, 'address', ?, 'registeredCompanyName', ?),
                       JSON_OBJECT('representative', ?, 'address', ?, 'registeredCompanyName', ?),
                       ?, ?, ?, ?, ?, ?, TRUE
                WHERE EXISTS (SELECT 1 FROM COMPANY_VERIFICATION
                              WHERE RECRUITER_UserID = ? AND Status = 'APPROVED')
                """, id, recruiterId, input.ssmDocumentOnly() ? "SSM_DOCUMENT_UPDATE" : "PROFILE_UPDATE",
                currentPic, currentAddress, currentRegisteredName,
                requestedPic, requestedAddress, requestedRegisteredName,
                input.registrationEvidenceName(), input.registrationEvidenceType(), registrationEvidence,
                input.authorityEvidenceName(), input.authorityEvidenceType(), authorityEvidence, recruiterId);
    }

    public Optional<Evidence> evidence(String id, String kind) {
        String columns = switch (kind) {
            case "registration" -> "Registration_Evidence_Name AS filename, Registration_Evidence_Data AS contents";
            case "authority" -> "Authority_Evidence_Name AS filename, Authority_Evidence_Data AS contents";
            default -> null;
        };
        if (columns == null) return Optional.empty();
        return jdbc.query("SELECT " + columns + " FROM COMPANY_PROFILE_CHANGE_REQUEST WHERE RequestID = ?",
                        (rs, row) -> new Evidence(rs.getString("filename"), rs.getBytes("contents")), id)
                .stream().filter(file -> file.data() != null && file.data().length > 0).findFirst();
    }

    public boolean decide(String id, String reviewer, String status, String reason) {
        int updated = jdbc.update("""
                UPDATE COMPANY_PROFILE_CHANGE_REQUEST
                SET Status = ?, Reviewed_At = CURRENT_TIMESTAMP(6), Reviewer_UserID = ?, Decision_Reason = ?
                WHERE RequestID = ? AND Status = 'PENDING' AND Declaration_Confirmed = TRUE
                  AND (? <> 'APPROVED' OR (
                    (Current_Profile->>'$.address' = Requested_Profile->>'$.address'
                     OR OCTET_LENGTH(Registration_Evidence_Data) > 0)
                    AND (COALESCE(Current_Profile->>'$.registeredCompanyName', '')
                         = COALESCE(Requested_Profile->>'$.registeredCompanyName', '')
                         OR OCTET_LENGTH(Registration_Evidence_Data) > 0)
                    AND (Current_Profile->>'$.representative' = Requested_Profile->>'$.representative'
                     OR OCTET_LENGTH(Authority_Evidence_Data) > 0)))
                """, status, reviewer, reason, id, status);
        if (updated == 0) return false;
        if ("APPROVED".equals(status)) {
            jdbc.update("""
                    UPDATE `USER` u
                    JOIN COMPANY_PROFILE_CHANGE_REQUEST c ON c.RECRUITER_UserID = u.UserID
                    SET u.FullName = c.Requested_Profile->>'$.representative'
                    WHERE c.RequestID = ?
                    """, id);
            jdbc.update("""
                    UPDATE COMPANY_VERIFICATION v
                    JOIN COMPANY_PROFILE_CHANGE_REQUEST c ON c.RECRUITER_UserID = v.RECRUITER_UserID
                    SET v.Registration_Evidence_Name = c.Registration_Evidence_Name,
                        v.Registration_Evidence_Type = c.Registration_Evidence_Type,
                        v.Registration_Evidence_Data = c.Registration_Evidence_Data,
                        v.Submission_Profile = JSON_SET(
                            COALESCE(v.Submission_Profile, JSON_OBJECT()),
                            '$.companyName', c.Requested_Profile->>'$.registeredCompanyName'
                        ),
                        v.Reviewed_At = c.Reviewed_At
                    WHERE c.RequestID = ? AND c.Request_Type = 'SSM_DOCUMENT_UPDATE'
                    """, id);
            jdbc.update("""
                    UPDATE RECRUITER r
                    JOIN COMPANY_PROFILE_CHANGE_REQUEST c ON c.RECRUITER_UserID = r.UserID
                    SET r.Registered_Company_Name = c.Requested_Profile->>'$.registeredCompanyName'
                    WHERE c.RequestID = ? AND c.Request_Type = 'SSM_DOCUMENT_UPDATE'
                    """, id);
            jdbc.update("""
                    UPDATE RECRUITER r
                    JOIN COMPANY_PROFILE_CHANGE_REQUEST c ON c.RECRUITER_UserID = r.UserID
                    SET r.Company_Address = c.Requested_Profile->>'$.address'
                    WHERE c.RequestID = ?
                    """, id);
        }
        return true;
    }

    private static Request map(ResultSet rs) throws SQLException {
        return new Request(
                rs.getString("RequestID"), rs.getString("Request_Type"), rs.getString("Status"),
                rs.getObject("Submitted_At", java.time.LocalDateTime.class),
                rs.getObject("Reviewed_At", java.time.LocalDateTime.class),
                rs.getString("Decision_Reason"), rs.getString("Company_Name"), rs.getString("Company_Reg_No"),
                rs.getString("Current_Representative"), rs.getString("Requested_Representative"),
                rs.getString("Current_Address"), rs.getString("Requested_Address"),
                rs.getString("Current_Registered_Company_Name"),
                rs.getString("Requested_Registered_Company_Name"),
                rs.getString("Registration_Evidence_Name"), rs.getString("Authority_Evidence_Name"),
                rs.getBoolean("Declaration_Confirmed"));
    }
}
