-- Step 1: Run through the preview in the local SkillBridge database.
SET @signup_email = NULL; -- Replace NULL with the quoted email of the local test account.
SET @signup_name = NULL;
SET @signup_user_id = NULL;

START TRANSACTION;

SELECT UserID, FullName
INTO @signup_user_id, @signup_name
FROM `USER`
WHERE Email = @signup_email
  AND Role = 'J'
FOR UPDATE;

SELECT UserID, FullName, Email, Role
FROM `USER`
WHERE UserID = @signup_user_id;

-- Step 2: Run only after confirming the preview, in the same Workbench tab.
DELETE FROM JOB_SEEKER
WHERE UserID = @signup_user_id;

DELETE FROM `USER`
WHERE UserID = @signup_user_id
  AND Email = @signup_email
  AND FullName = @signup_name
  AND Role = 'J';

SELECT ROW_COUNT() AS test_accounts_deleted;

-- Step 3: Execute COMMIT; if both deletes succeeded and test_accounts_deleted is 1.
-- Otherwise execute ROLLBACK; including if the preview did not match.
