-- Apply once to an existing SkillBridge schema before starting the updated backend.
ALTER TABLE `USER`
    MODIFY COLUMN Password VARCHAR(255) NULL,
    ADD COLUMN Google_Subject VARCHAR(255) NULL,
    ADD CONSTRAINT USER_GoogleSubject_UN UNIQUE (Google_Subject);
