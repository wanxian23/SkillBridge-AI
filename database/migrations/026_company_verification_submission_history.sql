-- Earlier resubmission dates were overwritten. Backfill the latest saved date for each verification.
CREATE TABLE IF NOT EXISTS COMPANY_VERIFICATION_SUBMISSION_EVENT (
    VerificationID VARCHAR(10) NOT NULL,
    Submitted_At DATETIME(6) NOT NULL,
    PRIMARY KEY (VerificationID, Submitted_At),
    INDEX CVSE_SUBMITTED_IDX (Submitted_At),
    CONSTRAINT CVSE_VERIFICATION_FK FOREIGN KEY (VerificationID)
        REFERENCES COMPANY_VERIFICATION (VerificationID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

INSERT INTO COMPANY_VERIFICATION_SUBMISSION_EVENT (VerificationID, Submitted_At)
SELECT v.VerificationID, v.Submitted_At
FROM COMPANY_VERIFICATION v
WHERE NOT EXISTS (
    SELECT 1 FROM COMPANY_VERIFICATION_SUBMISSION_EVENT event
    WHERE event.VerificationID = v.VerificationID AND event.Submitted_At = v.Submitted_At
);
