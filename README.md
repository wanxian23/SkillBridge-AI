# SkillBridge AI

**AI-Powered Job Recommendation and Personalised Career Development System**

SkillBridge AI is a web-based project intended to help fresh graduates, particularly those seeking entry-level IT jobs in Malaysia, explore career opportunities and improve their employability.

The project aims to bring job discovery and career development support together in one platform. The system is currently in its initial development stage, with the development environment established and the core application features yet to be implemented.

## Table of Contents

- [Project Overview](#project-overview)
- [Project Objectives](#project-objectives)
- [Target Users](#target-users)
- [Workspace Features](#workspace-features)
- [Current Development Status](#current-development-status)
- [Technologies Used](#technologies-used)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Project](#running-the-project)
- [Run Playwright end-to-end tests](#run-playwright-end-to-end-tests)
- [Accessing the Services](#accessing-the-services)
- [Connect MySQL Workbench](#connect-mysql-workbench)
- [Backend API reference](#backend-api-reference)
- [Set up Google sign-in](#set-up-google-sign-in)
- [Set up Gmail for verification, password reset, and notifications](#set-up-gmail-for-verification-password-reset-and-notifications)
- [Registration email verification](#registration-email-verification)
- [Test the API in Postman](#test-the-api-in-postman)
- [Useful Commands](#useful-commands)
- [Project Directory Structure](#project-directory-structure)
- [Database Information](#database-information)
- [Troubleshooting](#troubleshooting)
- [Version Control and Collaboration](#version-control-and-collaboration)
- [Development Notes](#development-notes)

## Project Overview

Fresh graduates may face difficulties finding suitable entry-level jobs because they lack work experience, have limited awareness of employer requirements, or are uncertain about the skills needed for their desired careers.

SkillBridge AI aims to address these challenges by providing a platform that supports job discovery, skill assessment, and personalised career development.

The project is being developed as part of an undergraduate Workshop II project. Its scope, methodology, and detailed system design will be refined as development progresses.

## Project Objectives

The initial objectives of SkillBridge AI are to:

1. Help fresh graduates discover job opportunities that align with their skills and career interests.
2. Assist job seekers in identifying skill gaps between their current abilities and the requirements of their desired jobs.
3. Provide personalised career development guidance and relevant learning resources.
4. Enable recruiters to manage job vacancies and review potential candidates.
5. Provide administrators with tools to manage and maintain the platform.

These objectives may be refined during the project development process.

## Target Users

The system supports three main user roles.

| User Role | Description |
|---|---|
| Job Seeker | Creates a profile, manages skills, explores job opportunities, and receives career development guidance. |
| HR / Recruiter | Manages job vacancies and reviews applicants or potential candidates. |
| Administrator | Manages users and oversees the overall operation of the system. |

## Workspace Features

### Job Seeker

- Profile and skill management, including adding a skill while editing a profile.
- Resume Studio with profile autofill, preview, and PDF and Word export.
- Browse, save, and apply for jobs. Review the selected resume and enter optional expected salary per week, month, or year.
- View application status and recruiter feedback. The application retains the PDF submitted at the time of application.
- Save skill gap analyses and use them to generate learning roadmaps with catalogue resources and progress tracking.
- Practise with a vacancy-specific AI mock interview, then download the feedback summary, transcript, or both.

### HR / Recruiter

- Company profile, verification, and evidence preview.
- Vacancy creation and management, applicant matching and filtering, submitted resume previews, and decisions with a message to the applicant.
- **Vacancies → Overview** compares application counts per role. **Applicants → Overview** shows current status counts and a 12-week trend of applications received. Both overviews are separate from their lists and offer PDF preview and Excel export.
- **Applicant Reports** in the HR sidebar builds a printable PDF from selected applications. Recruiters can select individual records or all matching results, choose fields and ordering, add an internal note, use a comparison table or detailed profiles, and optionally append the original submitted resume PDFs.
- Query, the applicant AI assistant, answers questions about the selected application.

### Administrator

- Account review, company verification, and vacancy moderation.
- Learning resource demand and a skill catalogue with a **User-Added Skills** view for recruiter- and job seeker-added skills.
- A **Reports** page with PDF previews and Excel exports for user accounts, company verification, vacancy moderation, and learning resource demand.

### AI-Assisted Capabilities

Job matching uses versioned Java scoring rules. Server-side Gemini features include skill gap advice, resume writing assistance, applicant Q&A, and mock interview questions and feedback.

All three roles can open the notification inbox and mark items read or unread.

### Job Seeker dashboard

The dashboard loads the highest-scoring open vacancy the job seeker has yet to apply for, priority gaps from their latest saved analysis, and progress on a saved roadmap. Profile completeness counts five sections: personal information, career direction, job preferences, education, and skills. The dashboard uses the signed-in job seeker's records through `GET /api/job-seekers/dashboard`.

### Help and feedback

Job seekers and recruiters can open **Help & Feedback** from their sidebar to search published FAQs, report a bug, or suggest an improvement. Recruiters can use it while company verification is pending.

Administrators use **Support Management** to filter, review, and reopen feedback and to create, edit, publish, or unpublish FAQs. Each FAQ can be published for job seekers, recruiters, or both. The inbox and FAQ lists display six entries per page.

For existing databases, apply [migration 029](database/migrations/029_support_center.sql) to create the support tables, then [migration 030](database/migrations/030_faq_audience.sql) to add FAQ visibility. Existing FAQs remain available to both roles.

### Vacancy reports and moderation

Job seekers can use the flag beside the bookmark on Job Details to submit a reason. A reported vacancy stays available to job seekers until an admin deactivates it. Only job seekers who submitted a report see the under-review notice. After deactivation, existing applicants can still view the vacancy and their applications. In **Vacancy moderation**, admins can deactivate or restore a listing. Restoring retains the original report and returns a deactivated vacancy to job discovery if the closing date has not passed.

Each job seeker can report a vacancy once per review round. Restoring the vacancy starts a new round so the same job seeker can submit a new report while earlier reports remain in history.

The first report adds the vacancy to the moderation queue. Once three distinct job seekers report it in the same review round, active admins and the recruiter receive one in-app alert. If an admin deactivates the vacancy, the recruiter, existing applicants, and job seekers who reported it in the current round receive a deactivation alert. Both alerts also send email when SMTP is configured. Apply [migration 028](database/migrations/028_vacancy_report_alert_round.sql) to an existing database to track which round has already triggered a threshold alert.

Apply [migration 016](database/migrations/016_vacancy_reports.sql), [migration 017](database/migrations/017_pause_reported_vacancies.sql), and [migration 018](database/migrations/018_vacancy_report_rounds.sql) once, in order, to an existing database. Fresh Docker volumes use the updated schema.

Apply [migration 019](database/migrations/019_vacancy_report_review_index.sql) to an existing database to index the admin's paginated vacancy reports. The review page has separate views for current and previous reviews, each showing five reports per page.

Apply [migration 020](database/migrations/020_application_decision_message.sql) before starting the updated backend on an existing database. Recruiters must enter a message when shortlisting, approving, or rejecting an applicant. The applicant can read the message for their current decision in My Applications.

### Recruiter Applicant AI Assistant

Open **Applicants**, select an application, and open **Applicant AI Assistant**. Try “What evidence in this resume supports the required skills?” or “Which vacancy requirements still need confirmation?”

Query uses the same server-side Gemini configuration as Skill Gap Analysis. It receives the selected application's expected salary, status and submission dates, job-related fields from the submitted resume, and the current Java match breakdown. Professional links are treated as applicant-supplied references. Query does not open the links, recalculate the score, or change the application status.

The endpoint is `POST /api/recruiters/applications/{id}/assistant`. It requires an approved recruiter, ownership of the vacancy, and a CSRF token. Requests contain a question and up to four optional previous questions for follow-up context. Chat history is held in the applicant review screen and does not require a database migration. Use fictional applications for demonstrations because selected resume and match evidence are sent to Gemini.

### Custom applicant reports

Select applications from **Applicants → Applications** and click **Generate Report**, or open **Applicant Reports** directly. The report uses the fields selected by the recruiter. Education, work experience, and skills in the resume sections come from the application's submitted resume snapshot. Matching sections use the current saved match evidence. Appended resumes include the information in the original submitted PDFs. Use the PDF viewer to print, or download the PDF.

Apply [migration 031](database/migrations/031_application_status_history.sql) to an existing database before running the updated backend. The timeline shows the submission date and newly recorded status transitions. Prior statuses without a recorded transition are labelled, so the report does not infer missing steps.

Apply [migration 032](database/migrations/032_vacancy_review_preferences.sql) to an existing database before running the updated backend. It adds optional AI review assistance for applications below 50% match and the response-time guidance shown to applicants.

The report data endpoint is `POST /api/recruiters/applicant-reports/data`. It accepts up to 50 application IDs per request, and the browser handles larger selections in batches. The optional `POST /api/recruiters/applicant-reports/append-resumes` endpoint combines the generated report with stored resume PDFs in the selected order. Both require an approved recruiter and ownership of the applications. Large PDF attachments can be split across reports.

### Job seeker vacancy matching

The HR **Applicants** list applies the same Java scoring rules to each applicant’s current saved profile and the vacancy’s requirements. It sorts by documented score from highest to lowest, with unavailable scores last and newest applications first when scores tie. Applicant details show the category breakdown, recorded evidence, and provisional status. The submitted resume remains the original application snapshot. The score supports review and does not set the application status.

New job applications store their own two-page maximum A4 PDF of the resume reviewed at submission. HR and the applicant preview and download that same copy. Word export uses the saved resume snapshot. Earlier applications keep the snapshot preview. Editing or deleting a resume in Resume Studio leaves submitted copies available. Apply [migration 025](database/migrations/025_submitted_resume_pdf.sql) to an existing database before restarting the backend.

Apply [migration 026](database/migrations/026_company_verification_submission_history.sql) to an existing database before starting the backend with the company verification activity chart. The migration backfills the latest saved submission date for each verification. Future submissions and resubmissions are recorded individually. The chart counts decisions by their dates in the verification decision history.

Expected salary on job applications can be entered per week, month, or year. Apply [migration 027](database/migrations/027_weekly_application_salary.sql) to an existing database before rebuilding the backend to accept weekly amounts.

#### Connect a Gemini API key

1. Open [Google AI Studio API Keys](https://aistudio.google.com/apikey), sign in, and choose **Create API key**. Give the key a name such as **SkillBridge AI - Local Development**.
2. Select your SkillBridge Google Cloud project or **Default Gemini Project**. Each teammate can create their own key for local development. Keys in the same Google Cloud project share that project's quota. [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
3. Add these settings to the **project-root `.env`** beside `docker-compose.yml`. Replace the placeholder with your own key. Keep the key in the local `.env` and use `.env.example` for placeholders.

   ```dotenv
   GEMINI_API_KEY=your_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

4. Start Docker Desktop and run this command from the project root so Compose passes the settings to Spring Boot.

   ```powershell
   docker compose up --build -d backend
   ```

5. Start the frontend if needed. Sign in as a job seeker with a fictional demo profile and open **Browse Jobs → View job → Analyse skill gaps → Analyse gaps with AI**. Choose a vacancy with at least one skill gap to see AI-generated practice and evidence suggestions.

To continue to a learning roadmap, select **Analyse skill gaps** on Job Details. The analysis shows the vacancy's skill gaps and recorded proficiency levels. Select **Analyse gaps with AI** for additional advice or **Generate learning roadmap** to save a plan linked to the current analysis. The plan prioritises mandatory gaps and matches their skill IDs to active resources in the admin catalogue. It picks a suitable difficulty and uses shorter resources to break ties. Skills with no suitable resource are shown separately. Use **Learning Roadmap** in the sidebar to reopen saved plans and track progress. If an updated analysis recommends a resource already started or completed for the same vacancy, the new plan carries over that progress.

Opening Skill Gap Analysis saves the comparison through `POST /api/job-seekers/vacancies/{id}/skill-gap-analysis`. The endpoint returns the analysis ID and vacancy comparison. It reuses an existing analysis for identical inputs, scoring version, and assessment date. Existing databases need [migration 012](database/migrations/012_save_skill_gap_analyses.sql). Fresh Docker volumes use the updated schema.

The **Skill Gaps** sidebar shows the latest analysis for each vacancy. Running an analysis again reuses the latest result if its inputs, scoring version, and date match. A new result replaces the visible entry. Earlier analyses stay linked to any roadmaps that use them. Existing databases need [migration 013](database/migrations/013_latest_skill_gap_analysis.sql) for precise ordering.

When a saved learning roadmap has a skill gap with no active catalogue resource, generating or reopening the roadmap alerts admins once for that skill. When an admin adds the first active resource for it, affected job seekers receive a notification linking to their roadmap. Existing databases need [migration 022](database/migrations/022_learning_resource_demand.sql) for this feature.

Recruiters can delete eligible vacancies even when a job seeker has saved a skill gap analysis or learning roadmap. Deletion removes the vacancy and its visible skill gap analyses. Existing roadmaps keep their learning activities and progress, and can still pick up new resources. Apply [migration 023](database/migrations/023_keep_roadmaps_after_vacancy_deletion.sql) once to an existing database before starting the updated backend.

Gemini receives category scores and up to three prioritised gaps with catalogue skill names, mandatory status, and required and recorded proficiency levels. It suggests a practice task and evidence to save for each gap. Java calculates the match score and ranking, and the rule-based recommendation remains available if Gemini is unavailable or the quota is reached. The advice endpoint is `POST /api/job-seekers/vacancies/{id}/ai-advice` and requires a signed-in job seeker and CSRF token.

Both endpoints require a signed-in job seeker. `GET /api/job-seekers/vacancies` lists published vacancies up to and including their closing date in Malaysia, ranked by the seeker's documented match score from highest to lowest. Equal scores keep the newest posting first, and vacancies with no score appear last. `GET /api/job-seekers/vacancies/{id}` returns the selected vacancy and its full breakdown, or 404 for vacancies outside the browse list. Both endpoints recalculate using the same rules and the saved profile. Analysis snapshots are not stored.

To test in the UI, publish a vacancy from an approved recruiter account, then sign in as a job seeker and select **Browse Jobs → View job**. For an empty development database, run [sample_skills.sql](database/seed/sample_skills.sql), set the approved recruiter's email in [sample_job_matching.sql](database/seed/sample_job_matching.sql), and run the vacancy seed in the same MySQL session as that email setting. The sample uses Java and Git from the skill catalogue. Add Java to your seeker profile and open the sample vacancy to compare documented versus missing skill evidence. Existing vacancy and profile tables are sufficient for this flow.

| Category | Version 2 weight | How points are awarded |
| --- | ---: | --- |
| Skills | 50 | Compare shared catalogue IDs and recorded proficiency (Beginner, Intermediate, Advanced). A mandatory skill is worth two units and an optional skill is worth one. Multiply 50 by the fraction of units met. A skill below the required level earns zero units. An unlisted skill is marked unknown and earns zero documented units. |
| Education | 25 | Award all 25 points when one completed education entry meets the minimum level and an accepted field, if specified. Field names are compared case-insensitively against alternatives separated by commas, slashes, semicolons, newlines, or “or.” Incomplete or unrecognised evidence and potential equivalencies can make the result provisional. |
| Experience | 25 | Award all 25 points when recorded work reaches the minimum number of months under either a required or preferred policy. Merge overlapping periods, count complete months in each merged period, and exclude internships unless accepted. Partial dates use the latest possible start and earliest possible end. Duration measures documented work history. The relevance of a role and any project evidence require review. |

**Formula** — Add the earned points, divide by the sum of the applicable weights, and multiply by 100. A category with no applicable requirement contributes zero to the denominator. Round the final percentage to two decimals.

- **Complete** means the applicable rules could be evaluated from the recorded evidence. The result can include unmet requirements.
- **Provisional** means some evidence is unknown. The documented score gives zero credit for unresolved criteria. The possible upper bound shows what the score could reach if those criteria were confirmed.
- **Unavailable** means no scoring rules apply. The API returns a null score.

**Example for the showcase** — A vacancy requires Software Testing at Intermediate level and lists Git as optional at Beginner level. The seeker has Software Testing at Intermediate level, no Git entry, and a completed qualification that matches. The vacancy has no experience requirement. Skills earn about 33.33 points (50 × 2/3) and education earns 25. The documented score is 77.78% (the unrounded earned points divided by 75), with a possible upper bound of 100% if the Git requirement can be confirmed.

Apply [migration 024](database/migrations/024_reweight_job_match_scores.sql) once to an existing database with the backend stopped. It updates saved Version 1 category points, possible points, and total percentages using the recorded evidence. Start the updated backend after the migration.

Learning resources may initially use curated external links.

## Current Development Status

| Component | Current Status |
|---|---|
| Workspace frontend | React and Vite with signed-in Job Seeker, Recruiter, and Administrator workspaces, responsive navigation, and light and dark themes. |
| Backend and database | Spring Boot APIs with MySQL 8.4. Docker Compose runs the backend and database locally. |
| Authentication | Role-based sessions, email verification, password reset, and optional Google sign-in. |
| Reporting | Admin and recruiter overviews use API data. The browser generates PDF previews and Excel reports. |
| Testing | Backend tests, a Postman collection for API flows, and Playwright specs for browser flows. |

## Technologies Used

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Frontend development server and build tool |
| React Router | Client-side page navigation |
| Axios | HTTP client prepared for future Spring Boot API integration |
| Java 17 | Backend programming language |
| Spring Boot | Backend application development |
| Spring Data JPA | Database access and persistence support |
| Hibernate | Object-relational mapping and database schema management |
| MySQL 8.4 | Relational database |
| Maven | Backend dependency management and build tool |
| Docker | Containerised backend and database services |
| Docker Compose | Management of multiple Docker services |
| Git | Version control |
| GitHub | Source code hosting and collaboration |
| ESLint | JavaScript and React code checking |

## Prerequisites

Install the following software before running the project on a new computer.

- **Git** — to clone the repository and manage source code.
- **Docker Desktop** — to run the backend and MySQL containers.
- **Node.js and npm** — to install frontend dependencies and run Vite.
- **MySQL Workbench** for browsing the Docker database. [MySQL Workbench download](https://dev.mysql.com/downloads/workbench/)
- **Postman Desktop** for running the shared authentication requests against localhost. [Postman download](https://www.postman.com/downloads/)

The frontend is currently run directly on the host computer, so Node.js and npm are required even when the backend runs in Docker.

For reference, the development environment has been tested with Node.js 22.18.0, npm 10.9.3, and Java 17. The backend's Java runtime is provided by Docker.

On Windows, PowerShell is used for the commands in this README.

## Getting Started

### 1. Clone or pull the repository

New contributors can clone the repository (replace the URL with the actual repository URL):

```powershell
git clone <your-github-repository-url>
cd skillbridge-ai
```

Existing contributors should switch to `main` and pull the latest changes using GitHub Desktop or Git. Create a feature branch before making changes.

### 2. Set up the frontend

You can start Vite on its own for static UI work. Sign-in and role workspace flows need the backend and database.

From the project root:

```powershell
cd frontend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Open the local address displayed by Vite, usually `http://localhost:5173/`.

The frontend `.env` file should contain:

```dotenv
VITE_API_BASE_URL=http://localhost:8080/api
```

Restart Vite after changing `.env` so it picks up the backend address.

To check code quality, open another terminal in `frontend/` and run:

```powershell
npm.cmd run lint
```

Use `npm.cmd ci` when setting up a fresh checkout with the committed lockfile. Use `npm.cmd install <package>` only when intentionally adding or updating a dependency; commit both `package.json` and `package-lock.json` when they change.

### 3. Set up the backend and database for full-stack testing

Backend work and integration require Docker Desktop. From the **project root**, copy the root environment template:

```powershell
Copy-Item .env.example .env
```

Edit the root `.env` and replace example database passwords with private local values. `MYSQL_PASSWORD` and `SPRING_DATASOURCE_PASSWORD` must match; the MySQL root password can be different. Do not commit either `.env` file.

Start Docker Desktop, then run from the project root:

```powershell
docker compose up --build -d
docker compose ps
```

The MySQL service should become healthy and the backend should start. The backend and database are not needed for frontend-only UI development.

## Environment Configuration

The project uses **two separate local environment files**:

| Location | Purpose | Tracked by Git? |
|---|---|---|
| Root `.env.example` | Template for Docker/MySQL/Spring Boot configuration | Yes |
| Root `.env` | Private local database and backend settings | No |
| `frontend/.env.example` | Template for Vite API URL | Yes |
| `frontend/.env` | Local Vite API URL | No |

The root `.env.example` documents these variables:

| Variable | Purpose |
|---|---|
| `MYSQL_ROOT_PASSWORD` | Password for the MySQL root account |
| `MYSQL_DATABASE` | Name of the application database |
| `MYSQL_USER` | MySQL application account username |
| `MYSQL_PASSWORD` | Password for the MySQL application account |
| `SPRING_DATASOURCE_URL` | Example Spring Boot database URL; Compose supplies its container-specific URL |
| `SPRING_DATASOURCE_USERNAME` | Spring Boot database username |
| `SPRING_DATASOURCE_PASSWORD` | Spring Boot database password |
| `SPRING_JPA_DDL_AUTO` | Hibernate schema setting; currently defaults to `update` |
| `SPRING_JPA_SHOW_SQL` | Whether Hibernate displays SQL in logs |

The frontend uses `VITE_API_BASE_URL=http://localhost:8080/api` for cookie-based authentication. Use `http://localhost:5173` for the frontend so it matches the backend's allowed origin.

Variables prefixed `VITE_` are exposed to browser code: **never store passwords, API keys, or secrets in frontend environment files**.

Docker Compose connects the backend to MySQL through the internal hostname `mysql`. These configurations are for local development, not production secret management.

## Running the Project

### Frontend development

From the project root:

```powershell
cd frontend
npm.cmd run dev
```

Open the URL displayed by Vite, usually `http://localhost:5173/`. The backend and database do not need to be running while working on static UI, routing, or mock data.

Stop Vite with `Ctrl + C`. Run `npm.cmd run lint` from `frontend/` to check the frontend code.

### Backend and database (when needed)

Start Docker Desktop. From the project root:

```powershell
docker compose up -d
```

If Java backend source files have changed and need rebuilding:

```powershell
docker compose up --build -d backend
```

To stop the containers without deleting stored database data:

```powershell
docker compose stop
```

Avoid `docker compose down -v` unless intentionally deleting the database volume and its contents.

## Run Playwright end-to-end tests

Start the backend and MySQL with `docker compose up -d` from the project root. Keep Vite running at `http://localhost:5173` in a separate terminal. Use local test accounts and data because the tests create accounts, change passwords, and update application statuses.

From `frontend/`, install the dependencies and Chromium on first setup:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
```

Set the variables for the flow you want to run in the same PowerShell session. Tests skip when their required variables are missing.

| Spec | Required variables | Test setup and browser steps |
|---|---|---|
| `signup.spec.js` | `E2E_SIGNUP_EMAIL` | Use an unregistered address in an inbox you control. Enter the emailed code and verify that the job seeker dashboard opens. |
| `recruiter-signup.spec.js` | `E2E_RECRUITER_SIGNUP_EMAIL` | Use a different unregistered address. Enter the emailed code and verify that company verification opens. |
| `forgot-password.spec.js` | `E2E_RESET_EMAIL`, `E2E_RESET_NEW_PASSWORD` | Use a verified test account with a reachable inbox. Enter the emailed reset PIN in Chromium. |
| `company-verification.spec.js` | `E2E_HR_EMAIL`, `E2E_HR_PASSWORD` | Use a recruiter with no prior company verification submission. Upload both PDFs, check the declaration, and submit and confirm in Chromium. |
| `create-vacancy.spec.js` | `E2E_HR_EMAIL`, `E2E_HR_PASSWORD` | Use an approved recruiter. Review the filled form, publish or save a draft if desired, then resume in Playwright Inspector. |
| `create-learning-resource.spec.js` | `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | Use an administrator account. The script fills the form. Review it and save manually in the browser. |
| `edit-job-seeker-profile.spec.js` | `E2E_SEEKER_EMAIL`, `E2E_SEEKER_PASSWORD` | Use a test job seeker. The script fills the profile and adds education, work experience, and skills. Review and save the profile manually. |
| `shortlist.spec.js` | `E2E_HR_EMAIL`, `E2E_HR_PASSWORD`, `E2E_SEEKER_EMAIL`, `E2E_SEEKER_PASSWORD`, `E2E_APPLICATION_ID` | Use an approved recruiter and a job seeker with an application that the recruiter can shortlist. |

For example, run the sign-up flow from `frontend/`:

```powershell
$env:E2E_SIGNUP_EMAIL = 'replace-with-your-unused-test-email'
npx.cmd playwright test e2e/signup.spec.js --project=chromium --headed
```

Run other flows by substituting the spec file and setting its variables. Add `--debug` for the vacancy, resource, and profile form-fill specs to open Playwright Inspector. Set test credentials in your local PowerShell session. For sign-up and password reset, configure the [backend email settings](#set-up-gmail-for-verification-password-reset-and-notifications).

Change sample values in the constants near the top of each spec. To use a known signup password, set `E2E_SIGNUP_PASSWORD` for the job seeker or `E2E_RECRUITER_SIGNUP_PASSWORD` for the recruiter. Otherwise, each script generates a password.

To reuse a signup address, open [the cleanup script](frontend/e2e/cleanup-signup.sql) in MySQL Workbench on the local test database. Set the test email, run the preview, then run the delete statements and explicitly commit only if the intended account was deleted.

## Accessing the Services

### Azure deployment configuration

The frontend Dockerfile builds the React app and serves it with Nginx. It uses `/api` by default and forwards those requests through the frontend's Dapr sidecar on port 3500 to the backend app ID `myapp-api`. Configure the sidecar and backend app ID to match the proxy, and route public traffic to the frontend on port 80.

Pass `VITE_GOOGLE_CLIENT_ID` as a frontend build argument if Google sign-in is enabled. Set the backend's `FRONTEND_URL` to the public HTTPS origin and `APP_SECURITY_COOKIE_SECURE=true`. Store production secrets in Azure and inject them as backend environment variables. Keep local deployment values in the ignored `.env.azure` file.

For Postman, use the public HTTPS origin as `baseUrl` and obtain a fresh CSRF token and session on that host. The **Append submitted resumes to an applicant report** request requires a local PDF selected in Postman and an application owned by the signed-in recruiter.

| Service | Address | Purpose |
|---|---|---|
| React + Vite frontend | `http://localhost:5173/` | Welcome, sign-in, and role workspaces |
| Spring Boot backend | `http://localhost:8080/api/users` | Base path for the authentication endpoints |
| MySQL from the host computer | `127.0.0.1:3307` | Optional database client connection |
| MySQL inside Docker | `mysql:3306` | Backend container's database connection |

The frontend opens on the Welcome page at `/` and links to `/login` and `/register`. Workspace routes still use the demo UI.

Host port `3307` is used for the Docker MySQL instance because local port `3306` may already be occupied.

## Connect MySQL Workbench

1. Start Docker Desktop. From the repository root, create `.env` with `Copy-Item .env.example .env` if it is missing, then set your local MySQL passwords.
2. Run `docker compose up --build -d`, then run `docker compose ps` and wait for `mysql` to report `healthy`.
3. In MySQL Workbench, click **+** next to **MySQL Connections** and enter these values.

| Setting | Value |
|---|---|
| Connection Name | `SkillBridge AI (Docker)` |
| Connection Method | `Standard (TCP/IP)` |
| Hostname | `127.0.0.1` |
| Port | `3307` |
| Username | `MYSQL_USER` from your root `.env` (template: `skillbridge_app`) |
| Password | `MYSQL_PASSWORD` from your root `.env` |
| Default Schema | `MYSQL_DATABASE` from your root `.env` (template: `skillbridge_ai`) |

4. Click **Test Connection**, save, and open the connection. In **Schemas**, expand your schema and **Tables**. Run this query to see accounts you create through Postman.

```sql
SELECT UserID, FullName, Email, Role, Account_Status, Created_At
FROM `USER`
ORDER BY Created_At DESC
LIMIT 20;
```

Each teammate connects to their own local Docker database. The published address `127.0.0.1:3307` is for Workbench on the host, while the backend container uses `mysql:3306`. [MySQL Workbench TCP/IP settings](https://dev.mysql.com/doc/workbench/en/wb-mysql-connections-methods-standard.html)

MySQL applies `database/schema.sql` and initializes its user credentials when the volume is first created. If you have an older volume, check that the `USER` table has `LoginToken_Expiry` and a unique index on `LoginToken`. Preserve existing data by applying the missing schema changes to that volume. Changing `.env` alone does not update credentials stored in an existing MySQL volume.

## Backend API reference

The local backend base URL is `http://localhost:8080`. The following endpoints are implemented in [UserController.java](backend/src/main/java/com/skillbridge/backend/controller/UserController.java). Access rules are defined in [SecurityConfig.java](backend/src/main/java/com/skillbridge/backend/config/SecurityConfig.java).

| Method and path | Access | Request | Success response |
|---|---|---|---|
| `GET /api/users/csrf` | Public | No body | `200 OK` with `headerName` and `token`. Sets or reuses the `XSRF-TOKEN` cookie. |
| `POST /api/users/register` | Public, CSRF required | JSON with `fullName`, `email`, `phone`, `password`, and `role` | `201 Created` with `verificationRequired: true` and a verification cookie. |
| `POST /api/users/login` | Public, CSRF required | JSON with `email` and `password` | `200 OK` with account details and `verificationRequired`. Sets the verification cookie for pending accounts or `skillbridge_token` for verified accounts. Clears the CSRF cookie. |
| `GET /api/users/me` | Signed in | Send the `skillbridge_token` cookie | `200 OK` with `userId`, `fullName`, `email`, and `role`. |
| `POST /api/users/logout` | CSRF required | No body. Send the login cookie if present. | `200 OK` with a confirmation `message`. Invalidates the supplied login token and clears both cookies. |
| `GET /api/users/count` | Signed-in administrator (`A`) | Send the `skillbridge_token` cookie | `200 OK` with the total user count as a JSON number. |
| `POST /api/users/google/register` | Public, CSRF required | JSON with Google ID token as `credential`, plus `fullName`, `phone`, and `role` | `201 Created` with the login response and session cookie. |
| `POST /api/users/google/login` | Public, CSRF required | JSON with `credential` | `200 OK` with the login response and session cookie for the linked user. |
| `POST /api/users/google/link` | Signed in, CSRF required | JSON with `credential` | `200 OK` with a confirmation `message`. Links Google to the current account. |

For POST requests, call `GET /api/users/csrf` first, keep the `XSRF-TOKEN` cookie, and send the returned `token` in the `X-XSRF-TOKEN` header. Fetch a fresh CSRF token after login or logout before the next POST. Use `Content-Type: application/json` for registration and login. Browser requests from the Vite frontend should include credentials so the browser can receive and send the backend cookies.

Registration accepts role `J` (Job Seeker) or `R` (Recruiter). Send `phone` as a string of 10–11 digits. Passwords must be at least eight characters and at most 72 UTF-8 bytes. Expected errors include `400` for invalid input, `401` for invalid login credentials or missing authentication on a protected route, `403` for an inactive account, insufficient permissions, or a missing or invalid CSRF token, and `409` for a duplicate registration email or other database constraint conflict.

The Google endpoints return `503` when the backend has no Google client ID configured.

### Job Seeker profile

Use `GET /api/job-seekers/profile` to load the signed-in Job Seeker's profile and
`PUT /api/job-seekers/profile` to save it. Both require a Job Seeker session.
Fetch a fresh CSRF token before the PUT. Both return `200` with the profile.
The **Job Seeker profile** folder in the Postman collection has example requests.

### Recruiter profile and company verification

Recruiters can use `GET` and `PUT /api/recruiters/profile` to read and update their own
company and recruiter details. `GET /api/recruiters/verification` returns the current
verification state. `PUT /api/recruiters/verification` saves the registered company
details, two supporting documents (PDF, PNG, or JPG, up to 5 MB each), and the recruiter
declaration. Each request belongs to the signed-in recruiter. Write requests require a
fresh CSRF token. The **Recruiter profile and verification** folder in the Postman
collection contains request examples.

Recruiter dashboard, vacancies, and applicants stay behind the company approval gate.
Recruiters can still open their company profile and verification pages while approval is
pending. Company verification remains separate from the recruiter account status.

Administrators use **Company verification** to open a submission, download its
evidence, and approve, reject, or request changes. Rejections and change requests
require a reason that the recruiter can see. Each decision stores the reviewer and
timestamp in the submission's review history. The **Admin company verification**
folder in Postman covers review, evidence downloads, and all three decisions.

On an existing database, apply pending migrations in order through
[`027_weekly_application_salary.sql`](database/migrations/027_weekly_application_salary.sql)
before starting the backend. In Workbench, select your local SkillBridge schema and
execute each missing migration once. Fresh Docker volumes already have these changes in
[`database/schema.sql`](database/schema.sql).

## Set up Google sign-in

### Teammate setup after pulling

Follow these steps once your branch includes the Google sign-in code and `database/migrations/001_google_identity.sql`.

1. Ask the project maintainer for the shared **Google OAuth Web client ID**. You can reuse it for `http://localhost:5173`. Share only the client ID and keep the downloaded OAuth JSON and client secret private.
2. If either local `.env` file is missing, copy the corresponding `.env.example`. Keep your existing database settings and put the same client ID in both files.

   | File | Setting |
   |---|---|
   | Root `.env` | `GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com` |
   | `frontend/.env` | `VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com` |

3. Start Docker Desktop. If you already have a SkillBridge MySQL volume from before Google sign-in, start MySQL with `docker compose up -d mysql`. Open your SkillBridge schema in Workbench and run `database/migrations/001_google_identity.sql` once. A fresh volume gets the updated schema automatically.
4. From the repository root, run `docker compose up --build -d backend`. In `frontend/`, restart Vite with `npm.cmd run dev` and open `http://localhost:5173/login`.
5. For a new account, choose **Register → Continue with Google**. For an existing SkillBridge account, sign in with your password first, choose **Link Google account** in the sidebar, then use **Sign in with Google** on future visits. If Google restricts your account during testing, ask the maintainer to check the OAuth audience and test-user settings.

### Google Cloud setup for maintainers

1. In Google Cloud Console, configure Google Auth Platform branding and audience, then create an OAuth client of type **Web application**. Add `http://localhost:5173` to **Authorized JavaScript origins**. If the consent configuration requires test users, add the accounts your team will use. This popup flow uses the web client ID in both apps. [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
2. For a new database, Compose loads the updated `database/schema.sql`. For an existing database, open its schema in Workbench and run [the Google identity migration](database/migrations/001_google_identity.sql) once before starting the new backend. Confirm that any older authentication schema changes described above have already been applied.
3. Set `GOOGLE_CLIENT_ID` in the root `.env` and `VITE_GOOGLE_CLIENT_ID` in `frontend/.env` to the same web client ID. Restart Vite and rebuild the backend with `docker compose up --build -d backend`.

The ERD change is limited to `USER`: add nullable, unique `Google_Subject VARCHAR(255)` for Google's stable account ID and make `Password VARCHAR(255)` nullable for Google-only accounts. Existing password hashes and roles are preserved.

New Job Seekers and Recruiters can register with email or with a Gmail or Google Workspace account. Existing users, including administrators, can sign in with their password once, then select **Link Google account** in their workspace sidebar. Google sign-in uses the linked Google account ID and the user's saved role. Public registration offers Job Seeker and Recruiter roles. Google verifies its own identity credential, while SkillBridge email verification and password reset remain outside this flow. [Google ID token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

| Saved role | Dashboard |
|---|---|
| `J` | `/jobseeker/dashboard` |
| `R` | `/hr/dashboard` |
| `A` | `/admin/dashboard` |

**Sign out** calls the backend to invalidate the session and returns to the Welcome page.

## Set up Gmail for verification, password reset, and notifications

Local Docker Compose uses Mailpit by default to preview email without sending messages to real inboxes. To send email to a real mailbox, each developer can use a Gmail mailbox they control as the sender. SkillBridge sends registration codes and password reset PINs to the user's registered email address, including addresses hosted outside Gmail.

1. Turn on **2-Step Verification** for the sender's Google account. Open [Google App Passwords](https://myaccount.google.com/apppasswords) and create one named `SkillBridge AI`. Copy the generated App Password without the spaces between character groups. Some Google accounts, including some school or work accounts, restrict this option. [Google App Password help](https://support.google.com/mail/answer/185833?hl=en)
2. Add or update the following settings in the **root `.env`**, next to `docker-compose.yml`. Use the same sender address for `SMTP_USERNAME` and `PASSWORD_RESET_FROM`. [Gmail SMTP settings](https://support.google.com/mail/answer/7104828?hl=en)

   ```dotenv
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USERNAME=your-sender@gmail.com
   SMTP_PASSWORD=paste_google_app_password_here
   SMTP_AUTH=true
   SMTP_STARTTLS_REQUIRED=true
   PASSWORD_RESET_FROM=your-sender@gmail.com
   PASSWORD_RESET_SECRET=paste_generated_secret_here
   NOTIFICATION_FROM=your-sender@gmail.com
   ```

   In-app notifications are stored for the signed-in user. System emails are sent for job application submission and status updates, company verification decisions, and company profile change requests. If `NOTIFICATION_FROM` is blank, the app uses `PASSWORD_RESET_FROM` as the sender. When SMTP is not configured, notifications still appear in the app and email delivery is skipped.

### Preview a notification locally

With the default Mailpit settings in `.env.example`, start the local services with `docker compose up --build -d`. Trigger a notification by submitting a test application or updating its status, then check the recipient’s notification panel and Mailpit at `http://localhost:8025`. Mailpit captures the email locally and does not deliver it to a real mailbox. Compose also enables the demo endpoint for local API testing.

3. Generate the server secret once for your local setup by running the command below. Paste the output into `PASSWORD_RESET_SECRET`. The backend uses this secret to protect stored codes for both flows. If you already generated one, keep it. Keep both secrets in your local `.env` and out of Git and chat.

   ```powershell
   node -p "require('crypto').randomBytes(32).toString('hex')"
   ```

4. If you use an existing MySQL volume, apply any missing migrations in order. Run [003 for password reset](database/migrations/003_password_reset_pin.sql), [004 for registration verification](database/migrations/004_registration_email_verification.sql), and [021 for notifications](database/migrations/021_notifications.sql). Apply each only once. Fresh volumes get these tables from `database/schema.sql`. Notifications require no seed data.
5. From the project root, rebuild and recreate the backend so it uses the new code and settings.

   ```powershell
   docker compose up --build -d backend
   ```

6. To test registration verification, register with an unused email address whose inbox you can access. To test password reset, use **Forgot password?** with an active, verified SkillBridge account that has a password. Check the recipient's inbox and spam folder for the code.

### Password reset API

The browser uses the existing CSRF cookie and header for both requests.

| Endpoint | Request body | Result |
|---|---|---|
| `POST /api/users/password-reset/request` | `email` | `202` with a generic acknowledgement for eligible and ineligible email addresses |
| `POST /api/users/password-reset/confirm` | `email`, `pin` as a six-character string, `newPassword` | `200` on success or `400` for an invalid, expired, used, or locked PIN |

PINs expire after 10 minutes, allow five incorrect guesses, and can be reissued at most once a minute per account. A new PIN replaces the previous one. A successful reset invalidates the existing sign-in session. Google-only accounts continue to use Google sign-in.

## Registration email verification

Registration uses the same [Gmail setup](#set-up-gmail-for-verification-and-password-reset) as password reset.

New email registrations remain pending until the six-digit code is confirmed. Codes expire after 10 minutes and allow five incorrect attempts. Resending or correcting the address replaces the previous code. Both actions share a one-minute cooldown. Sign in with the registration email and password to resume a pending registration. Existing accounts keep their access, and new Google registrations use Google's verified email.

| Endpoint | Request | Result |
|---|---|---|
| `GET /api/users/email-verification` | HttpOnly verification cookie | Pending account details |
| `POST /api/users/email-verification/resend` | Verification cookie and CSRF header | Request a replacement code |
| `POST /api/users/email-verification/change-email` | Verification cookie, CSRF header, and `email` | Update the pending address and request a replacement code |
| `POST /api/users/email-verification/confirm` | Verification cookie, CSRF header, and six-digit string `code` | Verify the address and start a full session |

Fetch a fresh CSRF token after registration, sign-in, or confirmation. After confirmation, recruiters continue to company verification and job seekers open their dashboard.

## Test the API in Postman

1. Start the backend and database as above. In Postman Desktop, choose **Import** and select the repository's [local auth collection](postman/SkillBridge-AI-Auth.postman_collection.json).
2. Open the imported collection's **Variables** tab. Keep `baseUrl` at `http://localhost:8080` unless you changed the backend port. Set `demoEmail` to an unused test email and `demoPassword` to a local test password of at least eight characters. Keep Postman's cookie jar enabled and use the same hostname throughout.
3. Send **Get CSRF token** and **Register** using an inbox you can access. Registration returns `201` and a pending verification cookie. Fetch a fresh CSRF token and submit the code to the confirmation endpoint above. Once verified, you can also test **Sign in** with the new account.
4. Send **Get current user** to confirm sign-in. Send **Get CSRF token** again before **Sign out** because sign-in clears the previous CSRF token.

The collection's **Google Identity Services** folder accepts a fresh ID token issued for this app's Google Web client ID in the local `googleCredential` variable. Use the configured web app for the complete Google popup flow. The **Link Google account** request also requires a signed-in SkillBridge session.

Use the role-specific folders to test vacancies and learning roadmaps, application submissions and resume copies, notifications, HR document previews, admin report data, and mock interview questions and feedback. Sign in with the right test role, use IDs returned by the list requests, and fetch a fresh CSRF token for write requests. PDF and Excel report generation and browser media controls are exercised in the web app.

In **Help and feedback**, submit feedback as a job seeker or recruiter, then sign in as an admin to review it and create an FAQ. Set `supportFeedbackId` and `supportFaqId` from the create responses before updating either record. Publish a role-specific FAQ and use **List FAQs for the current role** with each role to verify its visibility. In **Vacancy reports and moderation**, use **Page through vacancy reports** to check the current and previous review rounds.

The Git copy includes the core requests with local variables. The original [SkillBridge AI API collection](https://go.postman.co/collection/50388469-38ad1b24-6430-4c80-87c8-a18d8548151b) is available to teammates with workspace access. When exporting changes for Git, clear live cookie and CSRF values, real credentials, and saved responses containing account data. [Postman import guide](https://learning.postman.com/docs/getting-started/importing-and-exporting/importing-data) · [Postman export guide](https://learning.postman.com/docs/getting-started/importing-and-exporting/exporting-data)

## Useful Commands

Run Docker Compose commands from the project root directory; run npm commands from `frontend/`.

| Frontend command | Description |
|---|---|
| `npm.cmd ci` | Install exactly the dependencies from `package-lock.json` |
| `npm.cmd run dev` | Start the Vite frontend development server |
| `npm.cmd run lint` | Run ESLint checks |
| `npm.cmd run build` | Build the frontend for production |

Backend and Git commands:

| Command | Description |
|---|---|
| `docker compose up -d` | Start services in the background |
| `docker compose up --build -d` | Build images and start services |
| `docker compose up --build -d backend` | Rebuild and start the backend service |
| `docker compose stop` | Stop services without removing containers or database data |
| `docker compose ps` | Check service status |
| `docker compose logs --tail=100 backend` | View recent backend logs |
| `docker compose logs --tail=100 mysql` | View recent MySQL logs |
| `docker compose restart backend` | Restart the backend container |
| `docker compose down` | Stop and remove containers and the Compose network, while preserving named volumes |
| `git status` | Check local Git changes |
| `git pull` | Retrieve updates from the configured Git remote |
| `git add .` | Stage changes for a commit; review the files before committing |
| `git commit -m "Describe your changes"` | Create a commit |
| `git push` | Push committed changes to the remote repository |

**Warning:** Avoid `docker compose down -v` unless you intentionally want to delete the Compose-managed database volume and its stored data.

## Project Directory Structure

The current frontend contains basic routing and service setup. Some organizational folders may still be empty locally; Git does not track empty folders.

```text
skillbridge-ai/
├── frontend/
│   ├── .env                 # Local Vite config (ignored)
│   ├── .env.example         # Shared Vite config template
│   ├── public/              # Public assets, including project SVG
│   ├── src/
│   │   ├── assets/          # Images and other imported assets
│   │   ├── components/      # Reusable UI components (as developed)
│   │   ├── layouts/         # Shared page layouts (as developed)
│   │   ├── pages/
│   │   │   ├── auth/        # LoginPage, RegisterPage
│   │   │   └── jobseeker/   # Job seeker workspace pages
│   │   ├── routes/
│   │   │   └── AppRoutes.jsx
│   │   ├── services/
│   │   │   └── api.js       # Shared Axios client
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/skillbridge/backend/BackendApplication.java
│       │   └── resources/application.properties
│       └── test/
├── .env                    # Local Docker/backend secrets (ignored)
├── .env.example            # Shared Docker/backend config template
├── .gitattributes
├── .gitignore
├── README.md
└── docker-compose.yml
```

Additional folders such as `hooks/`, `context/`, `utils/`, `styles/`, `recruiter/`, and `admin/` can be populated as their features are implemented. `frontend/node_modules/`, `frontend/dist/`, and `backend/target/` are generated locally and should not be committed.

## Database Information

The project currently uses MySQL 8.4 in a Docker container.

The database is configured through Docker Compose, and Spring Boot has successfully connected to it.

At the current stage:

- The `skillbridge_ai` database is created when the MySQL container initializes its data volume.
- The backend has database connectivity configured.
- The schema includes the recruiter profile and company verification tables used by HR endpoints.
- Keep `SPRING_JPA_DDL_AUTO=validate`; use the ordered SQL migration files for schema changes.

Apply new schema changes through additive, ordered migration files to preserve existing data and support collaboration.

The named Docker volume `mysql_data` stores the database data across ordinary container stops and removals.

## Troubleshooting

### Docker is not running

**Symptom:** Docker commands fail to connect to the Docker engine.

**Solution:** Start Docker Desktop, wait until it is ready, and retry the command.

### MySQL does not become healthy

**Symptom:** The backend waits for the database or fails to start.

**Solution:** Check the database logs:

```powershell
docker compose logs --tail=100 mysql
```

Confirm that the `.env` file exists and contains valid values.

### Backend fails to connect to MySQL

**Symptom:** Spring Boot reports a database connection error.

**Solution:**

- Confirm that the MySQL container is healthy.
- Check the database username and password in `.env`.
- Ensure the database name is correct.
- Use the Docker service hostname `mysql` and port `3306` in the backend container's JDBC URL. Do not use `localhost:3307` for this internal connection.

### Port 8080 or 3307 is already in use

**Symptom:** Docker cannot bind a configured host port.

**Solution:** Check whether another application is using the port. Stop the conflicting service or update the relevant port mapping in `docker-compose.yml` if needed.

### Frontend dependencies are missing

**Symptom:** Vite cannot start or reports missing packages.

**Solution:** Run the following command inside `frontend/`:

```powershell
npm.cmd ci
```

Then restart the development server:

```powershell
npm.cmd run dev
```

### Frontend URL does not open

**Symptom:** The browser cannot connect to `localhost:5173`.

**Solution:** Confirm that `npm.cmd run dev` is still running and open the exact local URL displayed in the terminal.

### Backend code changes are not reflected

**Symptom:** Changes to backend source files do not appear in the running container.

**Solution:** Rebuild and restart the backend:

```powershell
docker compose up --build -d backend
```

Check the logs if the application does not start successfully.

## Version Control and Collaboration

Git and GitHub are used for group collaboration. The `main` branch is covered by an active branch ruleset; teammates without bypass permissions should use feature branches and pull requests rather than pushing directly to `main`.

### Before committing

- Run `git status` and review the staged files.
- Commit source files, images used by the app, `package.json`, `package-lock.json`, and `.env.example` templates.
- Do **not** commit root or frontend `.env`, database passwords, `node_modules/`, `frontend/dist/`, or `backend/target/`.
- Review unrelated temporary files (for example, a root `tmp/` folder) rather than staging them automatically.

### Suggested team workflow

1. Pull the latest `main` branch before starting work.
2. Create a feature branch, such as `feature/jobseeker-ui` or `feature/recruiter-ui`.
3. Implement and test the assigned changes locally (`npm.cmd run lint` for frontend changes).
4. Commit with a descriptive message and push the feature branch.
5. Open a pull request targeting `main` and follow the repository's review rules.
6. After merging, everyone pulls the updated `main` branch. Run `npm.cmd ci` if frontend dependencies changed.

Repository administrators or other authorized bypass users may have different permissions. Required approval counts are determined by the active ruleset, not by the number of teammates. Coordinate edits to shared files such as `AppRoutes.jsx`, `package.json`, and configuration files to reduce merge conflicts.

## Development Notes

Use separate local test accounts for each role when testing end-to-end flows. Playwright and Postman both use the running backend and its configured database.

**Still in development:** Job recommendations and additional AI-assisted capabilities.

The team should agree on API request/response formats before connecting the frontend to Spring Boot, but API endpoints do not need to be implemented during the initial UI design phase.

This README should be updated as features are completed.
