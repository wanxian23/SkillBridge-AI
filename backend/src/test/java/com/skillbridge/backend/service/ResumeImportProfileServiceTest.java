package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.dto.ResumeImportData;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.*;

class ResumeImportProfileServiceTest {
    @Test
    void onlyFillsApprovedEmptyFields() {
        var profiles = mock(JobSeekerProfileService.class);
        var repository = mock(JobSeekerProfileRepository.class);
        var skills = mock(SkillService.class);
        var extra = new JobSeekerProfile.AdditionalProfile(null, "", null, "", null, null,
                null, null, null, null, null, null);
        var current = new JobSeekerProfile("Aina", "Melaka, Malaysia", "", "", "", "", "", "Private",
                List.of(), List.of(), null, null, null, List.of(), null, null, extra, null);
        when(profiles.getProfile("user")).thenReturn(current);
        when(repository.lockAccount("user")).thenReturn(true);
        var data = new ResumeImportData("Other name", "Johor, Malaysia", "", "", "Software graduate.",
                "", "", List.of(), List.of(), List.of(), List.of(), "", "", "");
        var service = new ResumeImportProfileService(profiles, repository, skills);

        var proposal = service.preview("user", data);
        assertFalse(proposal.containsKey("location"));
        assertEquals("Software graduate.", proposal.get("summary"));
        verify(profiles, never()).updateProfile(anyString(), any());

        service.apply("user", data, List.of("summary", "location"));
        var saved = ArgumentCaptor.forClass(JobSeekerProfile.class);
        verify(profiles).updateProfile(eq("user"), saved.capture());
        assertEquals("Aina", saved.getValue().name());
        assertEquals("Melaka, Malaysia", saved.getValue().location());
        assertEquals("Software graduate.", saved.getValue().summary());
    }
}
