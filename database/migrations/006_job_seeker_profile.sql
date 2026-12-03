-- Apply once after 005_user_review_status.sql.
ALTER TABLE JOB_SEEKER
    MODIFY COLUMN DateOfBirth DATE NULL,
    ADD COLUMN Profile_Skills_Text VARCHAR(2000) NULL,
    ADD COLUMN Profile_Skill_Evidence TEXT NULL;
