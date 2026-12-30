package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.AdminCompanyVerification.Decision;
import com.skillbridge.backend.dto.AdminCompanyVerification.MonthlyActivity;
import com.skillbridge.backend.dto.AdminCompanyVerification.Submission;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

@Repository
public class AdminCompanyVerificationRepository {
    private static final int ACTIVITY_MONTHS = 6;
    private static final String SUBMISSIONS = """
            SELECT v.VerificationID, v.Status, v.Submitted_At,
                   CASE
                       WHEN profile_change.Latest_Approved_At > v.Reviewed_At
                           THEN profile_change.Latest_Approved_At
                       ELSE v.Reviewed_At
                   END AS Reviewed_At,
                   v.Decision_Reason,
                   COALESCE(v.Submission_Profile->>'$.companyName', NULLIF(r.Registered_Company_Name, ''), r.Company_Name) AS companyName,
                   COALESCE(v.Submission_Profile->>'$.registration', r.Company_Reg_No) AS registration,
                   COALESCE(v.Submission_Profile->>'$.address', r.Company_Address) AS address,
                   COALESCE(v.Submission_Profile->>'$.website', r.Company_Website) AS website,
                   COALESCE(v.Submission_Profile->>'$.recruiter', u.FullName) AS recruiter,
                   COALESCE(v.Submission_Profile->>'$.recruiterTitle', r.Job_Position) AS recruiterTitle,
                   COALESCE(v.Submission_Profile->>'$.email', u.Email) AS email,
                   COALESCE(v.Submission_Profile->>'$.phone', u.Phone) AS phone,
                   v.Registration_Evidence_Name, v.Authority_Evidence_Name, v.Declaration_Confirmed
            FROM COMPANY_VERIFICATION v
            JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            JOIN `USER` u ON u.UserID = r.UserID
            LEFT JOIN (
                SELECT RECRUITER_UserID, MAX(Reviewed_At) AS Latest_Approved_At
                FROM COMPANY_PROFILE_CHANGE_REQUEST
                WHERE Status = 'APPROVED'
                GROUP BY RECRUITER_UserID
            ) profile_change ON profile_change.RECRUITER_UserID = v.RECRUITER_UserID
            """;

    private static final RowMapper<Submission> MAP_SUBMISSION = (rs, row) -> new Submission(
            rs.getString("VerificationID"), rs.getString("Status"), rs.getObject("Submitted_At", LocalDateTime.class),
            rs.getObject("Reviewed_At", LocalDateTime.class), rs.getString("Decision_Reason"),
            rs.getString("companyName"), rs.getString("registration"), rs.getString("address"), rs.getString("website"),
            rs.getString("recruiter"), rs.getString("recruiterTitle"), rs.getString("email"), rs.getString("phone"),
            rs.getString("Registration_Evidence_Name"), rs.getString("Authority_Evidence_Name"),
            rs.getBoolean("Declaration_Confirmed"));

    public record Evidence(String filename, byte[] data) {}

    private final JdbcTemplate jdbc;

    public AdminCompanyVerificationRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Submission> list() {
        return jdbc.query(SUBMISSIONS + " ORDER BY (v.Status = 'PENDING') DESC, v.Submitted_At DESC, v.VerificationID",
                MAP_SUBMISSION);
    }

    public List<MonthlyActivity> monthlyActivity() {
        YearMonth current = YearMonth.from(jdbc.queryForObject("SELECT CURRENT_DATE()", LocalDate.class));
        YearMonth first = current.minusMonths(ACTIVITY_MONTHS - 1L);
        LocalDateTime start = first.atDay(1).atStartOfDay();
        LocalDateTime end = current.plusMonths(1).atDay(1).atStartOfDay();
        Map<String, MonthlyActivity> counts = new HashMap<>();
        jdbc.query("""
                SELECT activity_month, SUM(submissions) AS submissions, SUM(decisions) AS decisions
                FROM (
                    SELECT DATE_FORMAT(Submitted_At, '%Y-%m') AS activity_month,
                           COUNT(*) AS submissions, 0 AS decisions
                    FROM COMPANY_VERIFICATION_SUBMISSION_EVENT
                    WHERE Submitted_At >= ? AND Submitted_At < ?
                    GROUP BY activity_month
                    UNION ALL
                    SELECT DATE_FORMAT(Reviewed_At, '%Y-%m') AS activity_month,
                           0 AS submissions, COUNT(*) AS decisions
                    FROM COMPANY_VERIFICATION_DECISION
                    WHERE Reviewed_At >= ? AND Reviewed_At < ?
                    GROUP BY activity_month
                ) activity
                GROUP BY activity_month
                """, row -> {
            String month = row.getString("activity_month");
            counts.put(month, new MonthlyActivity(month, row.getLong("submissions"), row.getLong("decisions")));
        }, start, end, start, end);

        return IntStream.range(0, ACTIVITY_MONTHS)
                .mapToObj(first::plusMonths)
                .map(YearMonth::toString)
                .map(month -> counts.getOrDefault(month, new MonthlyActivity(month, 0, 0)))
                .toList();
    }

    public Optional<Submission> find(String id) {
        return jdbc.query(SUBMISSIONS + " WHERE v.VerificationID = ?", MAP_SUBMISSION, id).stream().findFirst();
    }

    public String recruiterId(String id) {
        return jdbc.queryForObject("""
                SELECT RECRUITER_UserID FROM COMPANY_VERIFICATION WHERE VerificationID = ?
                """, String.class, id);
    }

    public List<Decision> history(String id) {
        return jdbc.query("""
                SELECT d.DecisionID, d.Status, d.Reviewed_At, d.Decision_Reason, u.FullName
                FROM COMPANY_VERIFICATION_DECISION d
                JOIN `USER` u ON u.UserID = d.Reviewer_UserID
                WHERE d.VerificationID = ?
                ORDER BY d.DecisionID DESC
                """, (rs, row) -> new Decision(rs.getLong("DecisionID"), rs.getString("Status"),
                rs.getObject("Reviewed_At", LocalDateTime.class), rs.getString("FullName"),
                rs.getString("Decision_Reason")), id);
    }

    public Optional<Evidence> evidence(String id, boolean registration) {
        String columns = registration
                ? "Registration_Evidence_Name AS filename, Registration_Evidence_Data AS contents"
                : "Authority_Evidence_Name AS filename, Authority_Evidence_Data AS contents";
        return jdbc.query("SELECT " + columns + " FROM COMPANY_VERIFICATION WHERE VerificationID = ?",
                (rs, row) -> new Evidence(rs.getString("filename"), rs.getBytes("contents")), id)
                .stream().filter(file -> file.data() != null && file.data().length > 0).findFirst();
    }

    public boolean decide(String id, String reviewer, String status, String reason, LocalDateTime submittedAt) {
        int changed = jdbc.update("""
                UPDATE COMPANY_VERIFICATION
                SET Status = ?, USER_UserID = ?, Reviewed_At = CURRENT_TIMESTAMP(6), Decision_Reason = ?
                WHERE VerificationID = ? AND Status = 'PENDING' AND Submitted_At = ?
                  AND (? <> 'APPROVED' OR (Declaration_Confirmed = TRUE
                       AND OCTET_LENGTH(Registration_Evidence_Data) > 0 AND OCTET_LENGTH(Authority_Evidence_Data) > 0))
                """, status, reviewer, reason, id, submittedAt, status);
        if (changed == 0) return false;

        jdbc.update("""
                INSERT INTO COMPANY_VERIFICATION_DECISION
                    (VerificationID, Reviewer_UserID, Status, Reviewed_At, Decision_Reason)
                SELECT VerificationID, USER_UserID, Status, Reviewed_At, Decision_Reason
                FROM COMPANY_VERIFICATION WHERE VerificationID = ?
                """, id);
        return true;
    }
}
