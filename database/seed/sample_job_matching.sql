-- Optional local demo. Run sample_skills.sql first.
-- Run this setting with your approved test recruiter's email in the same session:
-- SET @matching_demo_recruiter_email = 'your-test-recruiter@example.com';
START TRANSACTION;

SET @matching_demo_job_id = 202612150001;
SET @matching_demo_title = '[Demo] Junior Java Developer';
SET @matching_demo_recruiter = (
    SELECT r.UserID
    FROM RECRUITER r
    JOIN `USER` u ON u.UserID = r.UserID
    WHERE u.Email = @matching_demo_recruiter_email AND u.Account_Status = 'ACTIVE'
      AND EXISTS (
          SELECT 1 FROM COMPANY_VERIFICATION verification
          WHERE verification.RECRUITER_UserID = r.UserID AND verification.Status = 'APPROVED'
      )
);
SET @matching_demo_java = (
    SELECT SkillID FROM SKILL WHERE LOWER(Skill_Name) = 'java' ORDER BY SkillID LIMIT 1
);
SET @matching_demo_git = (
    SELECT SkillID FROM SKILL WHERE LOWER(Skill_Name) = 'git' ORDER BY SkillID LIMIT 1
);

INSERT INTO JOB_VACANCY (
    JobID, Job_Title, Job_Description, Job_Category, Location, Employment_Type,
    Salary_Min, Salary_Max, Qualification_Req, Exp_Req_Type, Vacancy_Status,
    Career_Level, Accepts_Intern_Exp, Min_Qualification_Level, Accepted_Fields,
    Accepts_Equivalent, Accepts_Proj_Evidence, Posted_At, Closing_Date, RECRUITER_UserID
)
SELECT @matching_demo_job_id, @matching_demo_title, 'Build and test Java features with a small product team.',
       'Information technology', 'Melaka', 'Full-time', 3200, 4200, 'Open to fresh graduates.',
       'NONE', 'PUBLISHED', 'Junior', 'Y', 'NONE', '',
       'N', 'N', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL 90 DAY, @matching_demo_recruiter
WHERE @matching_demo_recruiter IS NOT NULL
  AND @matching_demo_java IS NOT NULL AND @matching_demo_git IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM JOB_VACANCY WHERE JobID = @matching_demo_job_id);

INSERT INTO JOB_REQUIRED_SKILL (SKILL_SkillID, JOB_VACANCY_JobID, Required_Proficiency, Is_Mandatory)
SELECT skill.id, job.JobID, 'BEGINNER', skill.mandatory
FROM JOB_VACANCY job
CROSS JOIN (
    SELECT @matching_demo_java AS id, 'Y' AS mandatory
    UNION ALL
    SELECT @matching_demo_git, 'N'
) skill
WHERE job.JobID = @matching_demo_job_id
  AND job.Job_Title = @matching_demo_title AND job.RECRUITER_UserID = @matching_demo_recruiter
  AND skill.id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM JOB_REQUIRED_SKILL existing
      WHERE existing.SKILL_SkillID = skill.id AND existing.JOB_VACANCY_JobID = job.JobID
  );

COMMIT;

SELECT JobID, Job_Title, Closing_Date FROM JOB_VACANCY
WHERE JobID = @matching_demo_job_id
  AND Job_Title = @matching_demo_title AND RECRUITER_UserID = @matching_demo_recruiter;
