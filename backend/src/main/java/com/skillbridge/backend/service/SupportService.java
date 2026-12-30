package com.skillbridge.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class SupportService {
    private static final int PAGE_SIZE = 6;
    private static final String FAQ_SELECT = "SELECT FaqID, Question, Answer, Published, Audience FROM SUPPORT_FAQ";
    private static final String FAQ_ORDER = " ORDER BY Created_At, FaqID";
    private static final RowMapper<Faq> FAQ_ROW = (row, index) -> new Faq(row.getString("FaqID"),
            row.getString("Question"), row.getString("Answer"), row.getBoolean("Published"),
            FaqAudience.valueOf(row.getString("Audience")));
    private final JdbcTemplate jdbc;

    public SupportService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Faq> allFaqs() {
        return jdbc.query(FAQ_SELECT + FAQ_ORDER, FAQ_ROW);
    }

    public List<Faq> publishedFaqs(FaqAudience audience) {
        return jdbc.query(FAQ_SELECT + " WHERE Published = TRUE AND Audience IN ('BOTH', ?)" + FAQ_ORDER,
                FAQ_ROW, audience.name());
    }

    public Faq saveFaq(String id, String question, String answer, boolean published, FaqAudience audience) {
        String cleanQuestion = question.strip();
        String cleanAnswer = answer.strip();
        if (id == null) {
            id = UUID.randomUUID().toString();
            jdbc.update("""
                    INSERT INTO SUPPORT_FAQ (FaqID, Question, Answer, Published, Audience) VALUES (?, ?, ?, ?, ?)
                    """, id, cleanQuestion, cleanAnswer, published, audience.name());
        } else if (jdbc.update("""
                UPDATE SUPPORT_FAQ SET Question = ?, Answer = ?, Published = ?, Audience = ? WHERE FaqID = ?
                """, cleanQuestion, cleanAnswer, published, audience.name(), id) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ not found.");
        }
        return new Faq(id, cleanQuestion, cleanAnswer, published, audience);
    }

    public String submitFeedback(String userId, Category category, String subject, String message) {
        String id = UUID.randomUUID().toString();
        jdbc.update("""
                INSERT INTO SUPPORT_FEEDBACK (FeedbackID, Submitted_By, Category, Subject, Message)
                VALUES (?, ?, ?, ?, ?)
                """, id, userId, category.name(), subject.strip(), message.strip());
        return id;
    }

    @Transactional(readOnly = true)
    public FeedbackPage feedback(int page, Category category, Boolean reviewed) {
        List<Object> parameters = new ArrayList<>();
        StringBuilder filters = new StringBuilder(" WHERE 1 = 1");
        if (category != null) {
            filters.append(" AND f.Category = ?");
            parameters.add(category.name());
        }
        if (reviewed != null) filters.append(reviewed ? " AND f.Reviewed_At IS NOT NULL" : " AND f.Reviewed_At IS NULL");
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM SUPPORT_FEEDBACK f" + filters,
                Long.class, parameters.toArray());
        long totalPages = (total + PAGE_SIZE - 1) / PAGE_SIZE;
        long currentPage = Math.min(page, Math.max(0, totalPages - 1));
        parameters.add(PAGE_SIZE);
        parameters.add(currentPage * PAGE_SIZE);
        List<Feedback> rows = jdbc.query("""
                SELECT f.FeedbackID, f.Category, f.Subject, f.Message, f.Created_At, f.Reviewed_At,
                       account.FullName, account.Role
                FROM SUPPORT_FEEDBACK f LEFT JOIN `USER` account ON account.UserID = f.Submitted_By
                """ + filters + " ORDER BY f.Created_At DESC, f.FeedbackID DESC LIMIT ? OFFSET ?",
                (row, index) -> new Feedback(row.getString("FeedbackID"), Category.valueOf(row.getString("Category")),
                        row.getString("Subject"), row.getString("Message"), row.getString("FullName"),
                        row.getString("Role"), row.getTimestamp("Created_At").toInstant(),
                        row.getTimestamp("Reviewed_At") != null),
                parameters.toArray());
        return new FeedbackPage(rows, currentPage + 1 < totalPages, currentPage, totalPages);
    }

    public void setReviewed(String id, boolean reviewed) {
        int updated = jdbc.update("""
                UPDATE SUPPORT_FEEDBACK SET Reviewed_At =
                    CASE WHEN ? THEN COALESCE(Reviewed_At, CURRENT_TIMESTAMP(6)) ELSE NULL END
                WHERE FeedbackID = ?
                """, reviewed, id);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Feedback not found.");
    }

    public enum Category { BUG, IMPROVEMENT, OTHER }
    public enum FaqAudience { JOB_SEEKER, RECRUITER, BOTH }
    public record Faq(String id, String question, String answer, boolean published, FaqAudience audience) {}
    public record Feedback(String id, Category category, String subject, String message, String submittedBy,
                           String role, Instant createdAt, boolean reviewed) {}
    public record FeedbackPage(List<Feedback> items, boolean hasMore, long page, long totalPages) {}
}
