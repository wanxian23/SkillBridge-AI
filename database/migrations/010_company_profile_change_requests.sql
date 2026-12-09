-- Apply after 009_admin_company_verification.sql.
-- Keeps approved company details active while an Admin reviews sensitive changes.
CREATE TABLE COMPANY_PROFILE_CHANGE_REQUEST (
    RequestID VARCHAR(10) NOT NULL PRIMARY KEY,
    RECRUITER_UserID VARCHAR(10) NOT NULL,
    Status VARCHAR(30) NOT NULL,
    Submitted_At DATETIME(6) NOT NULL,
    Reviewed_At DATETIME(6) NULL,
    Reviewer_UserID VARCHAR(10) NULL,
    Decision_Reason LONGTEXT NULL,
    Current_Profile JSON NOT NULL,
    Requested_Profile JSON NOT NULL,
    Registration_Evidence_Name VARCHAR(120) NULL,
    Registration_Evidence_Type VARCHAR(100) NULL,
    Registration_Evidence_Data MEDIUMBLOB NULL,
    Authority_Evidence_Name VARCHAR(120) NULL,
    Authority_Evidence_Type VARCHAR(100) NULL,
    Authority_Evidence_Data MEDIUMBLOB NULL,
    Declaration_Confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    INDEX CPCR_RECRUITER_IDX (RECRUITER_UserID, Submitted_At),
    INDEX CPCR_STATUS_IDX (Status, Submitted_At),
    CONSTRAINT CPCR_STATUS_CK CHECK (Status IN ('PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED')),
    CONSTRAINT CPCR_RECRUITER_FK FOREIGN KEY (RECRUITER_UserID) REFERENCES RECRUITER (UserID),
    CONSTRAINT CPCR_REVIEWER_FK FOREIGN KEY (Reviewer_UserID) REFERENCES `USER` (UserID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
