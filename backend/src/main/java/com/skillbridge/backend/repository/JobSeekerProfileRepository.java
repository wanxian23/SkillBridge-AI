package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.JobSeekerProfile.Education;
import com.skillbridge.backend.dto.JobSeekerProfile.Experience;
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
                       Start_Date, Start_Date_Precision, End_Date, End_Date_Precision
                FROM EDUCATION WHERE JOB_SEEKER_UserID = ?
                ORDER BY Start_Date DESC, EducationNo
                """, (rs, row) -> new Education(rs.getString("EducationNo"),
                rs.getString("Institution_Name"), rs.getString("Qualification"),
                rs.getString("Field_Of_Study"), readDate(rs, "Start_Date"),
                readDate(rs, "End_Date"), rs.getString("Result")), userId);
    }

    public List<Experience> listExperience(String userId) {
        return jdbc.query("""
                SELECT ExperienceNo, Job_Title, Company_Name, Employment_Type, Location,
                       Start_Date, Start_Date_Precision, End_Date, End_Date_Precision, Job_Description
                FROM WORK_EXPERIENCE WHERE JOB_SEEKER_UserID = ?
                ORDER BY Start_Date DESC, ExperienceNo
                """, (rs, row) -> new Experience(rs.getString("ExperienceNo"),
                rs.getString("Job_Title"), rs.getString("Company_Name"), rs.getString("Employment_Type"),
                rs.getString("Location"), readDate(rs, "Start_Date"), readDate(rs, "End_Date"),
                rs.getString("Job_Description")), userId);
    }

    public boolean lockAccount(String userId) {
        return !jdbc.queryForList("""
                SELECT UserID FROM `USER` WHERE UserID = ? AND Role = 'J' AND Account_Status = 'ACTIVE'
                FOR UPDATE
                """, String.class, userId).isEmpty();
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
        jdbc.update("""
                INSERT INTO EDUCATION (EducationNo, JOB_SEEKER_UserID, Institution_Name, Qualification,
                    Field_Of_Study, Result, Start_Date, Start_Date_Precision, End_Date,
                    End_Date_Precision, Is_Current, Location, Qualification_Level_Code)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'N', '', '') AS incoming
                ON DUPLICATE KEY UPDATE Institution_Name = incoming.Institution_Name,
                    Qualification = incoming.Qualification, Field_Of_Study = incoming.Field_Of_Study,
                    Result = incoming.Result, Start_Date = incoming.Start_Date,
                    Start_Date_Precision = incoming.Start_Date_Precision, End_Date = incoming.End_Date,
                    End_Date_Precision = incoming.End_Date_Precision,
                    Is_Current = IF(incoming.End_Date IS NULL, EDUCATION.Is_Current, 'N')
                """, id, userId, entry.institution().strip(), entry.qualification(),
                requireNonNullElse(entry.fieldOfStudy(), ""),
                entry.result(), start.value(), start.precision(), end.value(), end.precision());
    }

    public void saveExperience(String userId, BigDecimal id, Experience entry, ProfileDate start, ProfileDate end) {
        jdbc.update("""
                INSERT INTO WORK_EXPERIENCE (ExperienceNo, JOB_SEEKER_UserID, Job_Title, Company_Name,
                    Employment_Type, Location, Job_Description, Start_Date, Start_Date_Precision,
                    End_Date, End_Date_Precision, Is_Current)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'N') AS incoming
                ON DUPLICATE KEY UPDATE Job_Title = incoming.Job_Title, Company_Name = incoming.Company_Name,
                    Employment_Type = incoming.Employment_Type, Location = incoming.Location,
                    Job_Description = incoming.Job_Description, Start_Date = incoming.Start_Date,
                    Start_Date_Precision = incoming.Start_Date_Precision, End_Date = incoming.End_Date,
                    End_Date_Precision = incoming.End_Date_Precision,
                    Is_Current = IF(incoming.End_Date IS NULL, WORK_EXPERIENCE.Is_Current, 'N')
                """, id, userId, entry.jobTitle().strip(), requireNonNullElse(entry.company(), ""),
                requireNonNullElse(entry.employmentType(), ""), requireNonNullElse(entry.location(), ""),
                requireNonNullElse(entry.responsibilities(), ""), start.value(), start.precision(),
                end.value(), end.precision());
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
