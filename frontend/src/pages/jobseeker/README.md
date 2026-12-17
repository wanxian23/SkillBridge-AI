# Jobseeker pages

These pages follow the Job Seeker workspace in the SkillBridge AI Figma file.
The sidebar, header and footer retain their existing design.

## Where to start

- `DashboardPage.jsx`: dashboard cards and links.
- `BrowseJobPage.jsx`: search inputs, filters and job cards.
- `JobDetailsPage.jsx`: shared vacancy layout and match breakdown for all three
  roles, using role-specific sample comparisons in `data/jobDetailsMockData.js`.
- `SkillGapsPage.jsx`: the two priority skills and next steps.
- `LearningRoadmapPage.jsx`: activity status and progress updates.
- `ResumeStudioPage.jsx`: saved resume library.
- `ResumeEditorPage.jsx`: editable source fields and optional photo upload.
- `ResumePreviewPage.jsx`: HTML resume preview, missing details and Save draft.
- `ReviewApplicationPage.jsx`: select one saved resume and submit the demo application.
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
Progress, saved resumes and submitted applications still use browser storage.

## Gemini resume drafting

Create a Gemini API key in Google AI Studio and add it to the project root
`.env` as `GEMINI_API_KEY`. Set `GEMINI_MODEL=gemini-3.5-flash-lite` and restart
the backend with `docker compose up -d --build backend`. Keep the key private.
The example file contains no key.

Sign in as a Job Seeker, open Resume Studio and create a resume. Use **Fill from
my profile** to fill empty fields from the saved profile, or enter details
manually. Add a resume title and skills, experience or project details, then
select **Generate with AI**. Review the generated wording before previewing and
saving the draft. The existing resume library stores drafts in browser storage.

The authenticated endpoint is `POST /api/job-seekers/resume-drafts/generate`.
It sends the title, skills, experience description and project description to
Gemini. Remove personal or confidential information from these fields before
generating. Contact fields and photos are excluded. The Postman collection
includes a fictional example under **Resume generation**.

Match percentages and application submission still use demo data. Resume
generation builds an HTML draft from the supplied fields. The profile saves
the visibility preference for future recruiter integration.
