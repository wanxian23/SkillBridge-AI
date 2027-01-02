package com.skillbridge.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.io.IOUtils;
import org.apache.pdfbox.io.RandomAccessReadBuffer;
import org.apache.pdfbox.multipdf.PDFCloneUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDResources;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

@Service
public class ApplicantReportPdfService {
    private static final int MAX_APPLICATION_IDS = 100;
    private static final int MAX_REPORT_BYTES = 5 * 1024 * 1024;
    private static final int MAX_SOURCE_BYTES = 24 * 1024 * 1024;
    private static final int MAX_OUTPUT_BYTES = 30 * 1024 * 1024;
    private static final int MAX_REPORT_PAGES = 150;
    private static final int MAX_MERGED_PAGES = 250;
    private static final String OWNED_APPLICATIONS = """
            FROM JOB_APPLICATION a JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            WHERE v.RECRUITER_UserID = ?
            """;

    private final JdbcTemplate jdbc;

    public ApplicantReportPdfService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public static void validateReportSize(long size) {
        if (size == 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Supply a report PDF.");
        if (size > MAX_REPORT_BYTES) {
            throw tooLarge("The report PDF is larger than 5 MB. Select fewer applicants or omit resume attachments.");
        }
    }

    @Transactional(readOnly = true)
    public byte[] appendResumes(String recruiter, List<String> applicationIds, byte[] report) {
        validateReportSize(report.length);
        List<String> ids = distinctIds(applicationIds);
        Integer approved = jdbc.queryForObject("""
                SELECT COUNT(*) FROM COMPANY_VERIFICATION WHERE RECRUITER_UserID = ? AND Status = 'APPROVED'
                """, Integer.class, recruiter);
        if (approved == null || approved == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Company verification must be approved.");
        }
        Map<String, Integer> sizes = ownedResumeSizes(recruiter, ids);
        long combinedSize = report.length + sizes.values().stream().mapToLong(Integer::longValue).sum();
        if (combinedSize > MAX_SOURCE_BYTES) {
            throw tooLarge("The report and resumes are too large to combine. Select fewer applicants or omit attachments.");
        }

        try (var combined = new PDDocument(IOUtils.createTempFileOnlyStreamCache())) {
            var cloner = new ReportPageCloner(combined);
            copyPdf(combined, cloner, report, MAX_REPORT_PAGES, "The report PDF could not be opened.", HttpStatus.BAD_REQUEST);
            for (String id : ids) {
                if (sizes.get(id) == 0) continue;
                byte[] resume = jdbc.query("SELECT a.Resume_PDF " + OWNED_APPLICATIONS + " AND a.ApplicationID = ?",
                        rows -> rows.next() ? rows.getBytes(1) : null, recruiter, id);
                if (resume != null && resume.length > 0) {
                    copyPdf(combined, cloner, resume, MAX_MERGED_PAGES,
                            "A submitted resume could not be opened. Generate the report without resume attachments.",
                            HttpStatus.CONFLICT);
                }
            }
            var output = new BoundedPdfOutput();
            combined.save(output);
            return output.bytes.toByteArray();
        } catch (IOException failure) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "The report PDF could not be combined.", failure);
        }
    }

    private Map<String, Integer> ownedResumeSizes(String recruiter, List<String> ids) {
        var args = new ArrayList<Object>();
        args.add(recruiter);
        args.addAll(ids);
        Map<String, Integer> sizes = new HashMap<>();
        var placeholders = String.join(", ", Collections.nCopies(ids.size(), "?"));
        jdbc.query("SELECT a.ApplicationID, COALESCE(OCTET_LENGTH(a.Resume_PDF), 0) " + OWNED_APPLICATIONS
                        + " AND a.ApplicationID IN (" + placeholders + ")",
                row -> {
                    sizes.put(row.getString(1), row.getInt(2));
                }, args.toArray());
        if (sizes.size() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more selected applications could not be found.");
        }
        return sizes;
    }

    private static List<String> distinctIds(List<String> applicationIds) {
        if (applicationIds == null || applicationIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select applications to include.");
        }
        if (applicationIds.size() > MAX_APPLICATION_IDS) {
            throw tooLarge("Resume attachments are limited to 100 applications per report.");
        }
        var ids = new LinkedHashSet<String>();
        for (String id : applicationIds) {
            if (id == null || !id.matches("[A-Za-z0-9]{1,10}")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "An application ID is invalid.");
            }
            ids.add(id);
        }
        return List.copyOf(ids);
    }

    private static void copyPdf(PDDocument output, ReportPageCloner cloner, byte[] data, int pageLimit,
                                String invalidMessage, HttpStatus invalidStatus) {
        try (var source = Loader.loadPDF(new RandomAccessReadBuffer(data), IOUtils.createTempFileOnlyStreamCache())) {
            if (source.isEncrypted() || source.getNumberOfPages() < 1) {
                throw new ResponseStatusException(invalidStatus, invalidMessage);
            }
            if (output.getNumberOfPages() + (long) source.getNumberOfPages() > pageLimit) {
                throw tooLarge("The PDF has too many pages. Select fewer applicants or omit resume attachments.");
            }
            for (PDPage page : source.getPages()) {
                output.addPage(cloner.copy(page));
            }
        } catch (IOException | IllegalArgumentException failure) {
            throw new ResponseStatusException(invalidStatus, invalidMessage, failure);
        }
    }

    private static ResponseStatusException tooLarge(String message) {
        return new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, message);
    }

    // Copy only visual page data, leaving source actions, forms and annotations out of the report.
    private static final class ReportPageCloner extends PDFCloneUtility {
        private ReportPageCloner(PDDocument destination) {
            super(destination);
        }

        private PDPage copy(PDPage source) throws IOException {
            var page = new PDPage(new PDRectangle(cloneForNewDocument(source.getMediaBox().getCOSArray())));
            page.setCropBox(new PDRectangle(cloneForNewDocument(source.getCropBox().getCOSArray())));
            page.setRotation(source.getRotation());
            if (source.getResources() != null) {
                page.setResources(new PDResources(cloneForNewDocument(source.getResources().getCOSObject())));
            }
            var sourceDictionary = source.getCOSObject();
            var pageDictionary = page.getCOSObject();
            pageDictionary.setItem(COSName.CONTENTS, cloneForNewDocument(sourceDictionary.getDictionaryObject(COSName.CONTENTS)));
            pageDictionary.setItem(COSName.GROUP, cloneForNewDocument(sourceDictionary.getDictionaryObject(COSName.GROUP)));
            return page;
        }
    }

    private static final class BoundedPdfOutput extends OutputStream {
        private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();

        @Override
        public void write(int value) {
            checkSize(1);
            bytes.write(value);
        }

        @Override
        public void write(byte[] data, int offset, int length) {
            checkSize(length);
            bytes.write(data, offset, length);
        }

        private void checkSize(int length) {
            if (length > MAX_OUTPUT_BYTES - bytes.size()) {
                throw tooLarge("The combined PDF is too large. Select fewer applicants or omit attachments.");
            }
        }
    }
}
