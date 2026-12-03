-- Optional development sample data for the SKILL table (safe to run more than once).
-- Not part of the schema; run in MySQL Workbench against skillbridge_ai.
INSERT IGNORE INTO SKILL (SkillID, Skill_Name, Skill_Category, Skill_Description) VALUES
 ('SKDOCKER01', 'Docker',        'Containers',      'Build and run containerised applications with Docker and Compose.'),
 ('SKJUNIT001', 'JUnit',         'Testing',         'Write automated Java tests with the JUnit framework.'),
 ('SKUNITTEST', 'Unit testing',  'Testing',         'Design small isolated tests that verify individual units of code.'),
 ('SKGIT00001', 'Git',           'Version control', 'Track changes, branch and collaborate using Git and GitHub.'),
 ('SKJAVA0001', 'Java',          'Programming',     'Core Java language, collections and object-oriented design.'),
 ('SKSQL00001', 'SQL',           'Databases',       'Query and modify relational data with SQL.');
