package com.skillbridge.backend.service;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class RecruiterApplicantReportServiceTest {
    @Test
    void rejectsTheWholeSelectionWhenAnApplicationIsNotOwned() throws Exception {
        var jdbc = mock(JdbcTemplate.class);
        var applications = mock(RecruiterApplicationService.class);
        var vacancies = mock(JobSeekerVacancyService.class);
        when(jdbc.query(anyString(), ArgumentMatchers.<RowMapper<Object>>any(), any(Object[].class))).thenAnswer(call -> {
            String sql = call.getArgument(0);
            assertTrue(sql.contains("WHERE v.RECRUITER_UserID = ?"));
            assertArrayEquals(new Object[]{"recruiter", "owned", "other"}, (Object[]) call.getRawArguments()[2]);
            RowMapper<Object> mapper = call.getArgument(1);
            return List.of(mapper.mapRow(application("owned"), 0));
        });
        var reports = new RecruiterApplicantReportService(jdbc, JsonMapper.builder().build(), applications, vacancies);

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> reports.report("recruiter", List.of("owned", "other"), List.of("matchScore"))).getStatusCode());
        verify(applications).requireApproved("recruiter");
        verifyNoInteractions(vacancies);
    }

    @Test
    void returnsSelectedFieldsInApplicationOrderAndLabelsLegacyHistory() throws Exception {
        var jdbc = mock(JdbcTemplate.class);
        var applications = mock(RecruiterApplicationService.class);
        var vacancies = mock(JobSeekerVacancyService.class);
        when(jdbc.query(anyString(), ArgumentMatchers.<RowMapper<Object>>any(), any(Object[].class))).thenAnswer(call -> {
            String sql = call.getArgument(0);
            if (sql.contains("FROM JOB_APPLICATION_STATUS_EVENT")) return List.of();
            assertFalse(sql.contains("seeker.Email"));
            assertFalse(sql.contains("seeker.Phone"));
            assertFalse(sql.contains("a.Resume_Snapshot"));
            RowMapper<Object> mapper = call.getArgument(1);
            return List.of(mapper.mapRow(application("first"), 0), mapper.mapRow(application("second"), 1));
        });
        var reports = new RecruiterApplicantReportService(jdbc, JsonMapper.builder().build(), applications, vacancies);

        var result = reports.report("recruiter", List.of("second", "first"), List.of("history", "vacancy"));

        assertEquals(List.of("second", "first"),
                result.applications().stream().map(RecruiterApplicantReportService.ReportApplication::id).toList());
        assertEquals(Set.of("history", "vacancy"), result.applications().get(0).fields().keySet());
        assertEquals("QA analyst", result.applications().get(0).fields().get("vacancy"));
        var history = (List<?>) result.applications().get(0).fields().get("history");
        assertEquals(2, history.size());
        assertTrue(((String) history.get(0)).endsWith("Submitted"));
        assertTrue(((String) history.get(1)).endsWith("Shortlisted (latest status without a recorded transition)"));
        verifyNoInteractions(vacancies);
    }

    private static ResultSet application(String id) throws Exception {
        var row = mock(ResultSet.class);
        when(row.getString("ApplicationID")).thenReturn(id);
        when(row.getString("Job_Title")).thenReturn("QA analyst");
        when(row.getString("Application_Status")).thenReturn("SHORTLISTED");
        when(row.getTimestamp("Applied_At")).thenReturn(Timestamp.from(Instant.parse("2026-11-01T00:00:00Z")));
        when(row.getTimestamp("Updated_At")).thenReturn(Timestamp.from(Instant.parse("2026-11-02T00:00:00Z")));
        return row;
    }
}
