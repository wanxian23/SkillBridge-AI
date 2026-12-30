START TRANSACTION;

-- Reuse the recorded evidence so historical comparisons keep the same inputs.
-- Keep eight decimal places here, as in Java, before rounding the final percentage.
CREATE TEMPORARY TABLE match_points_v2 AS
WITH skill_units AS (
    SELECT b.SKILL_GAP_ANALYSIS_AnalysisID AS AnalysisID,
           SUM(IF(s.mandatory = 1, 2, 1)) AS total_units,
           SUM(IF(s.skill_status = 'MET', IF(s.mandatory = 1, 2, 1), 0)) AS earned_units,
           SUM(IF(s.skill_status IN ('MET', 'UNKNOWN'), IF(s.mandatory = 1, 2, 1), 0)) AS possible_units
    FROM SCORE_BREAKDOWN b
    JOIN SKILL_GAP_ANALYSIS a ON a.AnalysisID = b.SKILL_GAP_ANALYSIS_AnalysisID
    JOIN JSON_TABLE(
        IF(JSON_TYPE(b.Candidate_Evidence_JSON) = 'ARRAY', b.Candidate_Evidence_JSON, JSON_ARRAY()),
        '$[*]' COLUMNS (
            mandatory INT PATH '$.mandatory',
            skill_status VARCHAR(20) PATH '$.status'
        )
    ) s
    WHERE a.Scoring_Version = 1 AND b.Scoring_Category = 'SKILLS' AND b.Applicable_Weight = 60
    GROUP BY b.SKILL_GAP_ANALYSIS_AnalysisID
)
SELECT a.AnalysisID, b.Scoring_Category,
       CASE
           WHEN b.Scoring_Category = 'SKILLS' AND b.Applicable_Weight = 60 THEN 50
           WHEN b.Scoring_Category = 'EXPERIENCE' AND b.Applicable_Weight = 15 THEN 25
           ELSE b.Applicable_Weight
       END AS weight_v2,
       ROUND(CASE
           WHEN b.Earned_Points IS NULL THEN NULL
           WHEN b.Scoring_Category = 'SKILLS' AND b.Applicable_Weight = 60 THEN
               COALESCE(CAST(50 * s.earned_units AS DECIMAL(24,12)) / s.total_units, b.Earned_Points * 5 / 6)
           WHEN b.Scoring_Category = 'EXPERIENCE' AND b.Applicable_Weight = 15 THEN b.Earned_Points * 5 / 3
           ELSE b.Earned_Points
       END, 8) AS earned_v2,
       ROUND(CASE
           WHEN b.Possible_Points IS NULL THEN NULL
           WHEN b.Scoring_Category = 'SKILLS' AND b.Applicable_Weight = 60 THEN
               COALESCE(CAST(50 * s.possible_units AS DECIMAL(24,12)) / s.total_units, b.Possible_Points * 5 / 6)
           WHEN b.Scoring_Category = 'EXPERIENCE' AND b.Applicable_Weight = 15 THEN b.Possible_Points * 5 / 3
           ELSE b.Possible_Points
       END, 8) AS possible_v2
FROM SKILL_GAP_ANALYSIS a
JOIN SCORE_BREAKDOWN b ON b.SKILL_GAP_ANALYSIS_AnalysisID = a.AnalysisID
LEFT JOIN skill_units s ON s.AnalysisID = a.AnalysisID
WHERE a.Scoring_Version = 1;

UPDATE SCORE_BREAKDOWN b
JOIN match_points_v2 p
    ON p.AnalysisID = b.SKILL_GAP_ANALYSIS_AnalysisID AND p.Scoring_Category = b.Scoring_Category
SET b.Applicable_Weight = p.weight_v2,
    b.Earned_Points = ROUND(p.earned_v2, 2),
    b.Possible_Points = ROUND(p.possible_v2, 2);

UPDATE SKILL_GAP_ANALYSIS a
JOIN (
    SELECT AnalysisID, SUM(weight_v2) AS available,
           SUM(COALESCE(earned_v2, 0)) AS earned,
           SUM(COALESCE(possible_v2, earned_v2, 0)) AS possible
    FROM match_points_v2
    GROUP BY AnalysisID
) p ON p.AnalysisID = a.AnalysisID
SET a.Compatibility_Score = CASE WHEN a.Score_Status = 'UNAVAILABLE' THEN NULL
        ELSE ROUND(100 * p.earned / NULLIF(p.available, 0), 2) END,
    a.Possible_Upper_Bound = CASE WHEN a.Score_Status = 'PROVISIONAL'
        THEN ROUND(100 * p.possible / NULLIF(p.available, 0), 2) ELSE NULL END,
    a.Scoring_Version = 2;

DROP TEMPORARY TABLE match_points_v2;

COMMIT;
