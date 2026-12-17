ALTER TABLE SKILL_GAP_ANALYSIS
    DROP CHECK SGA_SCORE_STATUS_CK,
    MODIFY Compatibility_Score DECIMAL(5,2) NULL,
    ADD COLUMN Possible_Upper_Bound DECIMAL(5,2) NULL AFTER Compatibility_Score,
    ADD CONSTRAINT SGA_SCORE_STATE_CK CHECK (
        (Score_Status = 'UNAVAILABLE' AND Compatibility_Score IS NULL)
        OR (Score_Status IN ('PROVISIONAL', 'COMPLETE') AND Compatibility_Score IS NOT NULL)
    ),
    ADD CONSTRAINT SGA_UPPER_BOUND_CK CHECK (
        Possible_Upper_Bound IS NULL
        OR (Score_Status = 'PROVISIONAL' AND Possible_Upper_Bound BETWEEN Compatibility_Score AND 100)
    );

ALTER TABLE SCORE_BREAKDOWN
    DROP CHECK SB_STATUS_POINTS_CK,
    ADD COLUMN Possible_Points DECIMAL(5,2) NULL AFTER Earned_Points,
    ADD CONSTRAINT SB_DOCUMENTED_POINTS_CK CHECK (
        (Status = 'EVALUATED' AND Earned_Points IS NOT NULL)
        OR (Status = 'UNKNOWN' AND Applicable_Weight > 0)
        OR (Status = 'NOT_APPLICABLE' AND Earned_Points IS NULL AND Applicable_Weight = 0)
    ),
    ADD CONSTRAINT SB_POSSIBLE_POINTS_CK CHECK (
        Possible_Points BETWEEN COALESCE(Earned_Points, 0) AND Applicable_Weight
    );
