-- Optional sample data for the admin "Manage user accounts" pages. All data is fictional.
-- Requires migration 005. Safe to run more than once: existing rows are left unchanged.
-- These accounts have no password and no Google link, so nobody can sign in with them.
INSERT INTO `USER`
    (UserID, FullName, Email, Phone, Role, Account_Status, Password, Email_Verified, Created_At, Review_Reason)
VALUES
    ('UDEMO00001', 'Nadia Karim', 'nadia.karim@example.com', '01234500001', 'J', 'UNDER_REVIEW', NULL, TRUE, NOW(),
     'Account activity was flagged for administrative review.'),
    ('UDEMO00002', 'Haziq Omar', 'haziq.omar@example.com', '01234500002', 'J', 'UNDER_REVIEW', NULL, TRUE, NOW(),
     'Several profile reports were received in one day.'),
    ('UDEMO00003', 'Lina Tan', 'lina.tan@example.com', '01234500003', 'R', 'UNDER_REVIEW', NULL, TRUE, NOW(),
     'Vacancy listing reported for asking applicants to pay a fee.'),
    ('UDEMO00004', 'Farid Zain', 'farid.zain@example.com', '01234500004', 'J', 'SUSPENDED', NULL, TRUE, NOW(),
     'Suspended after a confirmed policy breach.')
ON DUPLICATE KEY UPDATE UserID = UserID;
