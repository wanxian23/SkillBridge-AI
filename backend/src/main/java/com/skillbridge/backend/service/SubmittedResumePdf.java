package com.skillbridge.backend.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.List;

final class SubmittedResumePdf {
    private SubmittedResumePdf() {}

    static byte[] create(List<String> pages) {
        if (pages == null || pages.isEmpty() || pages.size() > 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The submitted resume must contain one or two A4 pages.");
        }
        try (var document = new PDDocument(); var output = new ByteArrayOutputStream()) {
            for (String encoded : pages) {
                BufferedImage image = decodePage(encoded);
                var page = new PDPage(PDRectangle.A4);
                document.addPage(page);
                try (var content = new PDPageContentStream(document, page)) {
                    content.drawImage(LosslessFactory.createFromImage(document, image), 0, 0,
                            page.getMediaBox().getWidth(), page.getMediaBox().getHeight());
                }
            }
            document.save(output);
            return output.toByteArray();
        } catch (IOException | IllegalArgumentException failure) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not create the submitted resume PDF.", failure);
        }
    }

    private static BufferedImage decodePage(String encoded) throws IOException {
        byte[] bytes = Base64.getDecoder().decode(encoded);
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new IllegalArgumentException("Invalid resume page image.");
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (!"png".equalsIgnoreCase(reader.getFormatName())
                        || width < 700 || width > 1800 || height < 1000 || height > 2600
                        || Math.abs((double) width / height - 210.0 / 297) > .01) {
                    throw new IllegalArgumentException("Invalid A4 resume page image.");
                }
                return reader.read(0);
            } finally {
                reader.dispose();
            }
        }
    }
}
