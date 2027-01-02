package com.skillbridge.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.interactive.annotation.PDAnnotationLink;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.sql.ResultSet;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ApplicantReportPdfServiceTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ApplicantReportPdfService service = new ApplicantReportPdfService(jdbc);

    @Test
    void appendsAvailableResumesInSelectionOrder() throws Exception {
        byte[] first = pdf(400);
        byte[] last = pdf(500, 550);
        approved();
        // Database row order intentionally differs from the requested PDF order.
        doAnswer(invocation -> {
            var handler = invocation.getArgument(1, RowCallbackHandler.class);
            handler.processRow(sizeRow("last", last.length));
            handler.processRow(sizeRow("first", first.length));
            handler.processRow(sizeRow("missing", 0));
            return null;
        }).when(jdbc).query(contains("OCTET_LENGTH"), any(RowCallbackHandler.class),
                eq("recruiter"), eq("first"), eq("missing"), eq("last"));
        storedPdf("first", first);
        storedPdf("last", last);

        byte[] result = service.appendResumes("recruiter", List.of("first", "missing", "last"), pdf(600));

        try (var merged = Loader.loadPDF(result)) {
            assertEquals(4, merged.getNumberOfPages());
            assertEquals(600, merged.getPage(0).getMediaBox().getWidth());
            assertEquals(400, merged.getPage(1).getMediaBox().getWidth());
            assertEquals(500, merged.getPage(2).getMediaBox().getWidth());
            assertEquals(550, merged.getPage(3).getMediaBox().getWidth());
            var labels = new PDFTextStripper().getText(merged).lines().map(String::trim).toList();
            assertEquals(List.of("Page 600", "Page 400", "Page 500", "Page 550"), labels);
            assertTrue(merged.getPage(0).getAnnotations().isEmpty());
        }
    }

    @Test
    @SuppressWarnings("unchecked")
    void deniesASelectionContainingAnApplicationTheRecruiterDoesNotOwn() throws Exception {
        approved();
        doAnswer(invocation -> {
            invocation.getArgument(1, RowCallbackHandler.class).processRow(sizeRow("owned", 100));
            return null;
        }).when(jdbc).query(contains("OCTET_LENGTH"), any(RowCallbackHandler.class),
                eq("recruiter"), eq("owned"), eq("foreign"));

        var error = assertThrows(ResponseStatusException.class,
                () -> service.appendResumes("recruiter", List.of("owned", "foreign"), pdf(600)));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(jdbc, never()).query(contains("SELECT a.Resume_PDF"), any(ResultSetExtractor.class), any(Object[].class));
    }

    private void approved() {
        when(jdbc.queryForObject(contains("COMPANY_VERIFICATION"), eq(Integer.class), eq("recruiter"))).thenReturn(1);
    }

    @SuppressWarnings("unchecked")
    private void storedPdf(String id, byte[] file) {
        when(jdbc.query(contains("SELECT a.Resume_PDF"), any(ResultSetExtractor.class), eq("recruiter"), eq(id)))
                .thenReturn(file);
    }

    private static ResultSet sizeRow(String id, int size) throws Exception {
        var row = mock(ResultSet.class);
        when(row.getString(1)).thenReturn(id);
        when(row.getInt(2)).thenReturn(size);
        return row;
    }

    private static byte[] pdf(int... widths) throws IOException {
        try (var pdf = new PDDocument(); var output = new ByteArrayOutputStream()) {
            for (int width : widths) {
                var page = new PDPage(new PDRectangle(width, 800));
                pdf.addPage(page);
                try (var contents = new PDPageContentStream(pdf, page)) {
                    contents.beginText();
                    contents.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 14);
                    contents.newLineAtOffset(20, 750);
                    contents.showText("Page " + width);
                    contents.endText();
                }
                var annotation = new PDAnnotationLink();
                annotation.setRectangle(new PDRectangle(20, 745, 65, 20));
                page.getAnnotations().add(annotation);
            }
            pdf.save(output);
            return output.toByteArray();
        }
    }
}
