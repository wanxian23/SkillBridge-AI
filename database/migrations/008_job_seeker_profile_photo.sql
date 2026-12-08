-- Apply once after 007_recruiter_company_verification.sql.
ALTER TABLE JOB_SEEKER
    ADD COLUMN Profile_Photo_Data MEDIUMBLOB NULL;
