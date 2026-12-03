-- Apply once to an existing database before starting the updated backend.
-- Allows the UNDER_REVIEW account status and stores why an account was flagged.
-- Existing rows and statuses are unchanged.
ALTER TABLE `USER` ADD COLUMN Review_Reason VARCHAR(255) NULL;

ALTER TABLE `USER` DROP CHECK ACCOUNT_STATUS_CK;

ALTER TABLE `USER`
    ADD CONSTRAINT ACCOUNT_STATUS_CK
    CHECK (Account_Status IN ('ACTIVE', 'UNDER_REVIEW', 'SUSPENDED', 'BANNED'));
