-- Apply once to an existing database after 006_job_seeker_profile.sql.
-- These additions preserve the existing verification records and table count.
ALTER TABLE RECRUITER
    ADD COLUMN Registered_Company_Name VARCHAR(255) NULL;

ALTER TABLE COMPANY_VERIFICATION
    ADD COLUMN Registration_Evidence_Name VARCHAR(120) NULL,
    ADD COLUMN Registration_Evidence_Type VARCHAR(100) NULL,
    ADD COLUMN Registration_Evidence_Data MEDIUMBLOB NULL,
    ADD COLUMN Authority_Evidence_Name VARCHAR(120) NULL,
    ADD COLUMN Authority_Evidence_Type VARCHAR(100) NULL,
    ADD COLUMN Authority_Evidence_Data MEDIUMBLOB NULL,
    ADD COLUMN Declaration_Confirmed BOOLEAN NOT NULL DEFAULT FALSE;
