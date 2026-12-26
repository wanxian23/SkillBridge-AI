package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.JobSeekerProfile.Education;
import com.skillbridge.backend.dto.JobSeekerProfile.AdditionalProfile;
import com.skillbridge.backend.dto.JobSeekerProfile.Experience;
import com.skillbridge.backend.dto.JobSeekerProfile.SelectedSkill;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;

import static java.util.Objects.requireNonNullElse;

@Repository
public class JobSeekerProfileRepository {
    private final JdbcTemplate jdbc;

    public JobSeekerProfileRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Details(String name, String location, String interest, String summary,
                          String skills, String evidence, String employment, String visibility) {}

    public record ProfileDate(LocalDate value, String precision) {}

    public Details getDetails(String userId) {
        return jdbc.queryForObject("""
                SELECT u.FullName, j.Location, j.Career_Interest, j.Career_Summary,
                       j.Profile_Skills_Text, j.Profile_Skill_Evidence, j.Current_Employ_Status,
                       COALESCE(j.Profile_Visibility, 'N') AS Profile_Visibility
                FROM `USER` u LEFT JOIN JOB_SEEKER j ON j.UserID = u.UserID
                WHERE u.UserID = ? AND u.Role = 'J'
                """, (rs, row) -> new Details(rs.getString("FullName"), rs.getString("Location"),
                rs.getString("Career_Interest"), rs.getString("Career_Summary"),
                rs.getString("Profile_Skills_Text"), rs.getString("Profile_Skill_Evidence"),
                rs.getString("Current_Employ_Status"), rs.getString("Profile_Visibility")), userId);
    }

    public List<Education> listEducation(String userId) {
        return jdbc.query("""
                SELECT EducationNo, Institution_Name, Qualification, Field_Of_Study, Result,
                       Start_Date, Start_Date_Precision, End_Date, End_Date_Precision,
                       Location, Qualification_Level_Code, Additional_Details, Is_Current
                FROM EDUCATION WHERE JOB_SEEKER_UserID = ?
                ORDER BY Start_Date DESC, EducationNo
                """, (rs, row) -> new Education(rs.getString("EducationNo"),
                rs.getString("Institution_Name"), rs.getString("Qualification"),
                rs.getString("Field_Of_Study"), readDate(rs, "Start_Date"),
                readDate(rs, "End_Date"), rs.getString("Result"), rs.getString("Location"),
                rs.getString("Qualification_Level_Code"), rs.getString("Additional_Details"),
                "Y".equals(rs.getString("Is_Current"))), userId);
    }

    public AdditionalProfile getAdditionalProfile(String userId) {
        return jdbc.queryForObject("""
                SELECT j.DateOfBirth, j.Nationality, j.Mailing_Address, j.Education_Level,
                       j.Graduation_Year, j.Profile_Photo_Path, j.LinkedIn_URL, j.Portfolio_URL,
                       j.Preferred_Location, j.Preferred_Work_Mode, j.Preferred_Employment_Type, j.Notice_Period_Days
                FROM `USER` u LEFT JOIN JOB_SEEKER j ON j.UserID = u.UserID
                WHERE u.UserID = ? AND u.Role = 'J'
                """, (rs, row) -> new AdditionalProfile(rs.getObject("DateOfBirth", LocalDate.class),
                rs.getString("Nationality"), rs.getString("Mailing_Address"), rs.getString("Education_Level"),
                rs.getString("Graduation_Year"), rs.getString("Profile_Photo_Path"), rs.getString("LinkedIn_URL"),
                rs.getString("Portfolio_URL"), rs.getString("Preferred_Location"), rs.getString("Preferred_Work_Mode"),
                rs.getString("Preferred_Employment_Type"), rs.getString("Notice_Period_Days")), userId);
    }

    public void saveAdditionalProfile(String userId, AdditionalProfile profile) {
        jdbc.update("""
                UPDATE JOB_SEEKER SET DateOfBirth = ?, Nationality = ?, Mailing_Address = ?, Education_Level = ?,
                    Graduation_Year = ?, LinkedIn_URL = ?, Portfolio_URL = ?,
                    Preferred_Location = ?, Preferred_Work_Mode = ?, Preferred_Employment_Type = ?, Notice_Period_Days = ?
                WHERE UserID = ?
                """, profile.dateOfBirth(), requireNonNullElse(profile.nationality(), ""), profile.mailingAddress(),
                requireNonNullElse(profile.educationLevel(), ""), profile.graduationYear(),
                profile.linkedInUrl(), profile.portfolioUrl(), profile.preferredLocation(), profile.preferredWorkMode(),
                profile.preferredEmploymentType(), profile.noticePeriodDays(), userId);
    }

    public void savePhoto(String userId, String url, byte[] data) {
        jdbc.update("UPDATE JOB_SEEKER SET Profile_Photo_Path = ?, Profile_Photo_Data = ? WHERE UserID = ?",
                url, data, userId);
    }

    public byte[] getPhoto(String userId) {
        return jdbc.query("SELECT Profile_Photo_Data FROM JOB_SEEKER WHERE UserID = ?",
                rs -> rs.next() ? rs.getBytes("Profile_Photo_Data") : null, userId);
    }

    public List<Experience> listExperience(String userId) {
        return jdbc.query("""
                SELECT ExperienceNo, Job_Title, Company_Name, Employment_Type, Location,
                       Start_Date, Start_Date_Precision, End_Date, End_Date_Precision, Job_Description, Is_Current
                FROM WORK_EXPERIENCE WHERE JOB_SEEKER_UserID = ?
                ORDER BY Start_Date DESC, ExperienceNo
                """, (rs, row) -> new Experience(rs.getString("ExperienceNo"),
                rs.getString("Job_Title"), rs.getString("Company_Name"), rs.getString("Employment_Type"),
                rs.getString("Location"), readDate(rs, "Start_Date"), readDate(rs, "End_Date"),
                rs.getString("Job_Description"), "Y".equals(rs.getString("Is_Current"))), userId);
    }

    public boolean lockAccount(String userId) {
        return !jdbc.queryForList("""
                SELECT UserID FROM `USER` WHERE UserID = ? AND Role = 'J' AND Account_Status = 'ACTIVE'
                FOR UPDATE
                """, String.class, userId).isEmpty();
    }

    public void ensureSeekerProfile(String userId) {
        jdbc.update("""
                INSERT INTO JOB_SEEKER
                    (UserID, Location, Career_Summary, Career_Interest, Education_Level, Profile_Visibility, Nationality)
                VALUES (?, '', '', '', '', 'N', '') ON DUPLICATE KEY UPDATE UserID = UserID
                """, userId);
    }

    public void saveDetails(String userId, Details details) {
        jdbc.update("UPDATE `USER` SET FullName = ? WHERE UserID = ?", details.name(), userId);
        jdbc.update("""
                INSERT INTO JOB_SEEKER (UserID, Location, Career_Interest, Career_Summary,
                    Profile_Skills_Text, Profile_Skill_Evidence, Current_Employ_Status,
                    Profile_Visibility, Education_Level, Nationality)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '') AS incoming
                ON DUPLICATE KEY UPDATE Location = incoming.Location,
                    Career_Interest = incoming.Career_Interest, Career_Summary = incoming.Career_Summary,
                    Profile_Skills_Text = incoming.Profile_Skills_Text,
                    Profile_Skill_Evidence = incoming.Profile_Skill_Evidence,
                    Current_Employ_Status = incoming.Current_Employ_Status,
                    Profile_Visibility = incoming.Profile_Visibility
                """, userId, details.location(), details.interest(), details.summary(),
                details.skills(), details.evidence(), details.employment(), details.visibility());
    }

    public void saveEducation(String userId, BigDecimal id, Education entry, ProfileDate start, ProfileDate end) {
        String current = currentFlag(entry.current(), end);
        jdbc.update("""
                INSERT INTO EDUCATION (EducationNo, JOB_SEEKER_UserID, Institution_Name, Qualification,
                    Field_Of_Study, Result, Start_Date, Start_Date_Precision, End_Date,
                    End_Date_Precision, Is_Current, Location, Qualification_Level_Code, Additional_Details)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, 'N'), COALESCE(?, ''), COALESCE(?, ''), ?) AS incoming
                ON DUPLICATE KEY UPDATE Institution_Name = incoming.Institution_Name,
                    Qualification = incoming.Qualification, Field_Of_Study = incoming.Field_Of_Study,
                    Result = incoming.Result, Start_Date = incoming.Start_Date,
                    Start_Date_Precision = incoming.Start_Date_Precision, End_Date = incoming.End_Date,
                    End_Date_Precision = incoming.End_Date_Precision,
                    Is_Current = COALESCE(?, EDUCATION.Is_Current),
                    Location = COALESCE(?, EDUCATION.Location),
                    Qualification_Level_Code = COALESCE(?, EDUCATION.Qualification_Level_Code),
                    Additional_Details = COALESCE(incoming.Additional_Details, EDUCATION.Additional_Details)
                """, id, userId, entry.institution().strip(), entry.qualification(),
                requireNonNullElse(entry.fieldOfStudy(), ""),
                entry.result(), start.value(), start.precision(), end.value(), end.precision(),
                current, entry.location(), entry.qualificationLevel(), entry.additionalDetails(),
                current, entry.location(), entry.qualificationLevel());
    }

    public void saveExperience(String userId, BigDecimal id, Experience entry, ProfileDate start, ProfileDate end) {
        String current = currentFlag(entry.current(), end);
        jdbc.update("""
                INSERT INTO WORK_EXPERIENCE (ExperienceNo, JOB_SEEKER_UserID, Job_Title, Company_Name,
                    Employment_Type, Location, Job_Description, Start_Date, Start_Date_Precision,
                    End_Date, End_Date_Precision, Is_Current)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, 'N')) AS incoming
                ON DUPLICATE KEY UPDATE Job_Title = incoming.Job_Title, Company_Name = incoming.Company_Name,
                    Employment_Type = incoming.Employment_Type, Location = incoming.Location,
                    Job_Description = incoming.Job_Description, Start_Date = incoming.Start_Date,
                    Start_Date_Precision = incoming.Start_Date_Precision, End_Date = incoming.End_Date,
                    End_Date_Precision = incoming.End_Date_Precision,
                    Is_Current = COALESCE(?, WORK_EXPERIENCE.Is_Current)
                """, id, userId, entry.jobTitle().strip(), requireNonNullElse(entry.company(), ""),
                requireNonNullElse(entry.employmentType(), ""), requireNonNullElse(entry.location(), ""),
                requireNonNullElse(entry.responsibilities(), ""), start.value(), start.precision(),
                end.value(), end.precision(), current, current);
    }

    private static String currentFlag(Boolean current, ProfileDate end) {
        if (end.value() != null) return "N";
        if (current == null) return null;
        return current ? "Y" : "N";
    }

    public void removeEducation(String userId, BigDecimal id) {
        jdbc.update("DELETE FROM EDUCATION WHERE JOB_SEEKER_UserID = ? AND EducationNo = ?", userId, id);
    }

    public void removeExperience(String userId, BigDecimal id) {
        jdbc.update("DELETE FROM WORK_EXPERIENCE WHERE JOB_SEEKER_UserID = ? AND ExperienceNo = ?", userId, id);
    }

    public List<SelectedSkill> listSkills(String userId) {
        return jdbc.query("""
                SELECT s.SkillID, s.Skill_Name, ss.Proficiency_Level
                FROM SEEKER_SKILL ss JOIN SKILL s ON s.SkillID = ss.SKILL_SkillID
                WHERE ss.JOB_SEEKER_UserID = ?
                ORDER BY s.Skill_Name, s.SkillID
                """, (rs, row) -> new SelectedSkill(rs.getString("SkillID"), rs.getString("Skill_Name"),
                rs.getString("Proficiency_Level")), userId);
    }

    public boolean addSkill(String userId, String skillId) {
        return jdbc.update("""
                INSERT INTO SEEKER_SKILL (JOB_SEEKER_UserID, SKILL_SkillID, Proficiency_Level)
                SELECT ?, SkillID, 'BEGINNER' FROM SKILL WHERE SkillID = ?
                """, userId, skillId) == 1;
    }

    public void removeSkill(String userId, String skillId) {
        jdbc.update("DELETE FROM SEEKER_SKILL WHERE JOB_SEEKER_UserID = ? AND SKILL_SkillID = ?", userId, skillId);
    }

    public void updateSkillProficiency(String userId, String skillId, String proficiencyLevel) {
        jdbc.update("""
                UPDATE SEEKER_SKILL SET Proficiency_Level = ?
                WHERE JOB_SEEKER_UserID = ? AND SKILL_SkillID = ?
                """, proficiencyLevel, userId, skillId);
    }

    private String readDate(ResultSet rs, String column) throws SQLException {
        String date = rs.getString(column);
        if (date == null) {
            return "";
        }
        return switch (rs.getString(column + "_Precision")) {
            case "YEAR" -> date.substring(0, 4);
            case "MONTH" -> date.substring(0, 7);
            default -> date;
        };
    }
}
