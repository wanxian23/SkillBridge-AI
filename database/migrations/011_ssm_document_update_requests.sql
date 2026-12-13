-- Apply after 010_company_profile_change_requests.sql.
-- Distinguishes document-only SSM refresh requests from profile detail changes.
ALTER TABLE COMPANY_PROFILE_CHANGE_REQUEST
    ADD COLUMN Request_Type VARCHAR(30) NOT NULL DEFAULT 'PROFILE_UPDATE' AFTER RECRUITER_UserID,
    ADD CONSTRAINT CPCR_TYPE_CK
        CHECK (Request_Type IN ('PROFILE_UPDATE', 'SSM_DOCUMENT_UPDATE'));
