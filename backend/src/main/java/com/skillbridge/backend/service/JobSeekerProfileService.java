package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.JobSeekerProfileRepository.Details;
import com.skillbridge.backend.repository.JobSeekerProfileRepository.ProfileDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.Year;
import java.time.YearMonth;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class JobSeekerProfileService {
    private static final String PHOTO_URL = "/api/job-seekers/profile/photo";
    private static final int MAX_PHOTO_BYTES = 2 * 1024 * 1024;
    private static final Map<String, String> EMPLOYMENT_LABELS = Map.of(
            "EMPLOYED", "Employed",
            "SELF_EMPLOYED", "Self-employed",
            "NOT_EMPLOYED", "Not currently employed",
            "PREFER_NOT_TO_SAY", "Prefer not to say");
    private static final Map<String, String> VISIBILITY_LABELS = Map.of(
            "Y", "Visible to recruiters", "N", "Private");

    private final JobSeekerProfileRepository profiles;
    private final SkillService skills;

    public JobSeekerProfileService(JobSeekerProfileRepository profiles, SkillService skills) {
        this.profiles = profiles;
        this.skills = skills;
    }

    @Transactional(readOnly = true)
    public JobSeekerProfile getProfile(String userId) {
        return readProfile(userId);
    }

    @Transactional(readOnly = true)
    public byte[] getPhoto(String userId) {
        return profiles.getPhoto(userId);
    }

    @Transactional
    public JobSeekerProfile updateProfile(String userId, JobSeekerProfile profile) {
        if (!profiles.lockAccount(userId)) {
            throw new InvalidCredentialsException("Job Seeker account not found.");
        }
        String employment = text(profile.employment());
        profiles.saveDetails(userId, new Details(profile.name().strip(), text(profile.location()),
                text(profile.interest()), text(profile.summary()), text(profile.skills()), text(profile.evidence()),
                employment.isEmpty() ? null : optionCode(EMPLOYMENT_LABELS, employment, "employment status"),
                optionCode(VISIBILITY_LABELS, profile.visibility(), "profile visibility")));
        if (profile.additionalProfile() != null) {
            profiles.saveAdditionalProfile(userId, profile.additionalProfile());
        }
        if (profile.photoData() != null) {
            profiles.savePhoto(userId, PHOTO_URL, decodePhoto(profile.photoData()));
        }
        for (var entry : profile.education()) {
            ProfileDate start = parseDate(entry.startDate());
            ProfileDate end = parseEndDate(entry.endDate(), start);
            profiles.saveEducation(userId, entryId(entry.id()), entry, start, end);
        }
        for (var entry : profile.experience()) {
            ProfileDate start = parseDate(entry.startDate());
            ProfileDate end = parseEndDate(entry.endDate(), start);
            profiles.saveExperience(userId, entryId(entry.id()), entry, start, end);
        }
        if (profile.removedEducationIds() != null) {
            for (String id : profile.removedEducationIds()) {
                profiles.removeEducation(userId, entryId(id));
            }
        }
        if (profile.removedExperienceIds() != null) {
            for (String id : profile.removedExperienceIds()) {
                profiles.removeExperience(userId, entryId(id));
            }
        }
        saveSkills(userId, profile);
        return readProfile(userId);
    }

    private void saveSkills(String userId, JobSeekerProfile profile) {
        Map<String, String> proficiencies = new LinkedHashMap<>();
        if (profile.skillProficiencies() != null) {
            proficiencies.putAll(profile.skillProficiencies());
        }
        if (profile.newSkills() != null && !profile.newSkills().isEmpty()) {
            var requested = new LinkedHashSet<>(profile.skillIds() == null
                    ? profiles.listSkills(userId).stream().map(JobSeekerProfile.SelectedSkill::skillId).toList()
                    : profile.skillIds());
            for (var newSkill : profile.newSkills()) {
                String id = skills.findOrCreateForJobSeeker(newSkill.name());
                requested.add(id);
                proficiencies.putIfAbsent(id, newSkill.proficiency());
            }
            updateSkills(userId, requested);
        } else if (profile.skillIds() != null) {
            updateSkills(userId, Set.copyOf(profile.skillIds()));
        }
        if (!proficiencies.isEmpty()) {
            Set<String> selectedIds = profiles.listSkills(userId).stream()
                    .map(JobSeekerProfile.SelectedSkill::skillId).collect(Collectors.toSet());
            if (!selectedIds.containsAll(proficiencies.keySet())) {
                throw new IllegalArgumentException("Select a skill before setting its proficiency.");
            }
            proficiencies.forEach((id, level) -> profiles.updateSkillProficiency(userId, id, level));
        }
    }

    private static byte[] decodePhoto(String encoded) {
        byte[] bytes = Base64.getDecoder().decode(encoded);
        if (bytes.length > MAX_PHOTO_BYTES) throw new IllegalArgumentException("Choose a photo up to 2 MB.");
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("Choose a JPEG or PNG photo.");
            var reader = readers.next();
            try {
                String format = reader.getFormatName();
                if (!"JPEG".equalsIgnoreCase(format) && !"PNG".equalsIgnoreCase(format)) {
                    throw new IllegalArgumentException("Choose a JPEG or PNG photo.");
                }
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width > 4096 || height > 4096) {
                    throw new IllegalArgumentException("Choose a photo no larger than 4096 × 4096 pixels.");
                }
                double scale = Math.min(1, 512.0 / Math.max(width, height));
                int outputWidth = Math.max(1, (int) Math.round(width * scale));
                int outputHeight = Math.max(1, (int) Math.round(height * scale));
                var photo = new BufferedImage(outputWidth, outputHeight, BufferedImage.TYPE_INT_ARGB);
                var graphics = photo.createGraphics();
                try {
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    graphics.drawImage(reader.read(0), 0, 0, outputWidth, outputHeight, null);
                } finally {
                    graphics.dispose();
                }
                var output = new ByteArrayOutputStream();
                ImageIO.write(photo, "png", output);
                return output.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (IOException ex) {
            throw new IllegalArgumentException("The photo could not be read. Choose a different JPEG or PNG.");
        }
    }

    private void updateSkills(String userId, Set<String> requested) {
        Set<String> existing = profiles.listSkills(userId).stream()
                .map(JobSeekerProfile.SelectedSkill::skillId)
                .collect(Collectors.toSet());
        for (String skillId : requested) {
            if (!existing.contains(skillId) && !profiles.addSkill(userId, skillId)) {
                throw new IllegalArgumentException("A selected skill is no longer available. Reload your profile and try again.");
            }
        }
        for (String skillId : existing) {
            if (!requested.contains(skillId)) profiles.removeSkill(userId, skillId);
        }
    }

    private JobSeekerProfile readProfile(String userId) {
        Details details = profiles.getDetails(userId);
        return new JobSeekerProfile(details.name(), text(details.location()), text(details.interest()),
                text(details.summary()), text(details.skills()), text(details.evidence()),
                EMPLOYMENT_LABELS.getOrDefault(text(details.employment()), ""),
                VISIBILITY_LABELS.get(details.visibility()), profiles.listEducation(userId),
                profiles.listExperience(userId), null, null, null, profiles.listSkills(userId), null, null,
                profiles.getAdditionalProfile(userId), null);
    }

    private static String text(String value) {
        return Objects.requireNonNullElse(value, "");
    }

    private static String optionCode(Map<String, String> labels, String value, String field) {
        return labels.entrySet().stream()
                .filter(option -> option.getValue().equals(value))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Select a valid " + field + "."));
    }

    private static BigDecimal entryId(String id) {
        if (id.matches("-?[0-9]{1,38}")) {
            return new BigDecimal(id);
        }
        if (id.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}")) {
            // Use the same decimal key on retries. The existing primary key also includes the owner.
            return new BigDecimal(new BigInteger(id.replace("-", "").substring(1), 16));
        }
        throw new IllegalArgumentException("Invalid education or experience entry ID.");
    }

    private static ProfileDate parseDate(String value) {
        try {
            if (value.matches("[1-9][0-9]{3}")) {
                return new ProfileDate(Year.parse(value).atDay(1), "YEAR");
            }
            if (value.matches("[1-9][0-9]{3}-[0-9]{2}")) {
                return new ProfileDate(YearMonth.parse(value).atDay(1), "MONTH");
            }
            if (value.matches("[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}")) {
                return new ProfileDate(LocalDate.parse(value), "DAY");
            }
        } catch (DateTimeException ex) {
            throw new IllegalArgumentException("Enter a valid calendar date.", ex);
        }
        throw new IllegalArgumentException("Enter dates as YYYY, YYYY-MM, or YYYY-MM-DD.");
    }

    private static ProfileDate parseEndDate(String value, ProfileDate start) {
        if (value == null || value.isBlank()) {
            return new ProfileDate(null, null);
        }
        ProfileDate end = parseDate(value);
        // Existing date-order constraints compare the stored dates at the given precision.
        if (end.value().isBefore(start.value())) {
            throw new IllegalArgumentException("End date must be on or after the start date.");
        }
        return end;
    }
}
