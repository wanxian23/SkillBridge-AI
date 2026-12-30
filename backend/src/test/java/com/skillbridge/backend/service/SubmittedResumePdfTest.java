package com.skillbridge.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SubmittedResumePdfTest {
    @Test
    void retainsBothReviewedPagesAsA4() throws IOException {
        String page = png(794, 1123);
        try (var pdf = Loader.loadPDF(SubmittedResumePdf.create(List.of(page, page)))) {
            assertEquals(2, pdf.getNumberOfPages());
            assertEquals(PDRectangle.A4.getWidth(), pdf.getPage(0).getMediaBox().getWidth());
            assertEquals(PDRectangle.A4.getHeight(), pdf.getPage(1).getMediaBox().getHeight());
        }
    }

    @Test
    void rejectsNonA4ImagesAndExtraPages() throws IOException {
        assertThrows(ResponseStatusException.class, () -> SubmittedResumePdf.create(List.of(png(1000, 1000))));
        assertThrows(ResponseStatusException.class, () -> SubmittedResumePdf.create(List.of("a", "b", "c")));
    }

    private static String png(int width, int height) throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return Base64.getEncoder().encodeToString(bytes.toByteArray());
    }
}
