# Jobseeker pages

These pages follow the Job Seeker workspace in the SkillBridge AI Figma file.
The sidebar, header and footer retain their existing design.

## Where to start

- `DashboardPage.jsx`: dashboard cards and links.
- `BrowseJobPage.jsx`: published vacancies, keyword search, filters, and an account-specific Saved jobs view. Apply migration `015_job_seeker_saved_jobs.sql` to existing databases before saving jobs.
- `JobDetailsPage.jsx`: selected vacancy and the signed-in job seeker's live match breakdown.
- `SkillGapsPage.jsx`: the two priority skills and next steps.
- `LearningRoadmapPage.jsx`: activity status and progress updates.
- `ResumeStudioPage.jsx`: saved resume library.
- `ResumeEditorPage.jsx`: editable source fields and optional photo upload.
- `ResumePreviewPage.jsx`: HTML resume preview, missing details and Save draft.
- `ReviewApplicationPage.jsx`: select and preview one ready resume, then confirm the application.
- `ApplicationsPage.jsx`: select an application to see its details.
- `MyProfilePage.jsx`: view saved profile information at `/jobseeker/profile`.
- `EditProfilePage.jsx`: edit career information at `/jobseeker/profile/edit`;
  saving returns to the overview, while Cancel discards unsaved changes.

Education and work experience are arrays in the profile record. Each entry has
an ID, so editing one record leaves the others unchanged. `ProfileEntryDialog`
provides the Figma add/edit dialogs. Save entry updates the form's draft; Save
profile persists the full profile. Cancel in a dialog discards that entry's
edits; Cancel on the edit page discards all changes since the last profile save.
Profile pages use the signed-in Job Seeker's database records. New accounts
start with their account name, private visibility and empty history. Demo
profiles previously held in browser storage are not imported automatically.

The API uses `GET /api/job-seekers/profile` and `PUT /api/job-seekers/profile`
with the login cookie and a fresh CSRF token for updates. Profile saves
update education and experience by entry ID and keep omitted entries. Dates
accept `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, with a required start date.

For an existing schema, apply any pending migrations in order, including
[`006_job_seeker_profile.sql`](../../../../database/migrations/006_job_seeker_profile.sql)
after 005. In MySQL Workbench, open your local SkillBridge schema and run each
missing migration once. Fresh Docker volumes load the updated schema directly.
No sample data is required. Run the Job Seeker profile requests in the shared
Postman collection using a verified local Job Seeker session.

## How it fits together

`routes/AppRoutes.jsx` lists the routes. `JobSeekerLayout` renders the shared
sidebar, header and footer, with the current page inside React Router's `Outlet`.
The sidebar checks the current URL to highlight the right item.

`styles/jobseeker/JobSeekerPages.css` styles the new page content. Class names
start with `js-` so they do not change the administrator pages. `Card`, `Button`
and `PageHeading` in `components/jobseeker` are small shared components, following
the same approach as the existing administrator pages. New icons and fonts live
in `assets/jobseeker`; page assets do not depend on temporary Figma URLs.

`data/jobseekerMockData.js` contains the Figma sample records. The pages use
ordinary `useState`, input change handlers and array methods. The two functions
in `utils/jobseekerStorage.js` read and save the demo data in browser localStorage.
Applications are stored in `JOB_APPLICATION`. For existing databases, apply migration `014_job_application_resume_snapshot.sql` before using the submission flow. Each new application stores a copy of the reviewed resume. **My Applications** displays the database status and the vacancy’s recruiter contact details.

## Gemini resume drafting

Create a Gemini API key in Google AI Studio and add it to the project root
`.env` as `GEMINI_API_KEY`. Set `GEMINI_MODEL=gemini-3.5-flash-lite` and restart
the backend with `docker compose up -d --build backend`. Keep the key private.
The example file contains no key.

Sign in as a Job Seeker, open Resume Studio and create a resume. Use **Fill from
my profile** to fill empty fields from the saved profile, or enter details
manually. Add a resume title and facts to any section, then select **Generate
with AI** to review the filled sections together. Choose **Accept** or **Keep
original** for each suggestion. Confirmed saves are stored in the existing MySQL `RESUME`
table. AI generation, previewing and returning to the editor do not save a
resume. Resume Studio lists only the signed-in job seeker's saved resumes.

The editor uses `POST /api/job-seekers/resume-drafts/polish` to send the title,
skills, and filled reviewable text fields to Gemini in one request. Remove
confidential information from these fields before generating. Referee formatting
runs locally, and the request excludes contact fields and photos. The existing
`/generate` endpoint is still available for the Postman **Resume generation** example.
