import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from '../pages/auth/LoginPage'
import WelcomePage from '../pages/auth/WelcomePage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'
import EmailVerificationPage from '../pages/auth/EmailVerificationPage'
import RegisterPage from '../pages/auth/RegisterPage'
import DashboardPage from '../pages/jobseeker/DashboardPage'
import BrowseJobPage from '../pages/jobseeker/BrowseJobPage'
import JobDetailsPage from '../pages/jobseeker/JobDetailsPage'
import VacancyNextStepPage from '../pages/jobseeker/VacancyNextStepPage'
import SkillGapsPage from '../pages/jobseeker/SkillGapsPage'
import LearningRoadmapPage from '../pages/jobseeker/LearningRoadmapPage'
import ResumeStudioPage from '../pages/jobseeker/ResumeStudioPage'
import ResumeEditorPage from '../pages/jobseeker/ResumeEditorPage'
import ResumePreviewPage from '../pages/jobseeker/ResumePreviewPage'
import ReviewApplicationPage from '../pages/jobseeker/ReviewApplicationPage'
import ApplicationsPage, { ApplicationStatusPage } from '../pages/jobseeker/ApplicationsPage'
import MockInterviewPage from '../pages/jobseeker/MockInterviewPage'
import MyProfilePage from '../pages/jobseeker/MyProfilePage'
import EditProfilePage from '../pages/jobseeker/EditProfilePage'
import JobSeekerLayout from '../layouts/JobSeekerLayout'
import AdminDataProvider from '../context/AdminDataProvider'
import AdminLayout from '../layouts/AdminLayout'
import AdminDashboardPage from '../pages/admin/DashboardPage'
import UserAccountsPage from '../pages/admin/UserAccountsPage'
import UserReviewPage from '../pages/admin/UserReviewPage'
import UserOutcomePage from '../pages/admin/UserOutcomePage'
import CompanyVerificationPage, { CompanyVerificationOverview, CompanyVerificationSubmissions } from '../pages/admin/CompanyVerificationPage'
import CompanyProfileChangesPage, { CompanyProfileChangeDetailPage } from '../pages/admin/CompanyProfileChangesPage'
import CompanyReviewPage from '../pages/admin/CompanyReviewPage'
import CompanyEvidencePage from '../pages/admin/CompanyEvidencePage'
import CompanyRequestChangesPage from '../pages/admin/CompanyRequestChangesPage'
import CompanyRejectPage from '../pages/admin/CompanyRejectPage'
import CompanyDecisionPage from '../pages/admin/CompanyDecisionPage'
import VacancyModerationPage, { VacancyModerationListings, VacancyModerationOverview } from '../pages/admin/VacancyModerationPage'
import VacancyReviewPage from '../pages/admin/VacancyReviewPage'
import VacancyOutcomePage from '../pages/admin/VacancyOutcomePage'
import ProfilePage from '../pages/admin/ProfilePage'
import ProfileEditPage from '../pages/admin/ProfileEditPage'
import LearningCataloguePage from '../pages/admin/LearningCataloguePage'
import ResourceEditorPage from '../pages/admin/ResourceEditorPage'
import SkillCategoriesPage from '../pages/admin/SkillCategoriesPage'
import ReportsPage from '../pages/admin/ReportsPage'
import HrWorkspace from '../pages/hr/HrWorkspace'
import NotificationsPage from '../pages/NotificationsPage'
import HelpAndFeedbackPage from '../pages/HelpAndFeedbackPage'
import SupportManagementPage from '../pages/admin/SupportManagementPage'
import RequireRole from '../components/auth/RequireRole'
import RequireVerifiedRecruiter from '../components/auth/RequireVerifiedRecruiter'

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/hr/*"
          element={
            <RequireRole role="R">
              <RequireVerifiedRecruiter>
                {(isVerified, onVerificationChange) => (
                  <HrWorkspace isVerified={isVerified} onVerificationChange={onVerificationChange} />
                )}
              </RequireVerifiedRecruiter>
            </RequireRole>
          }
        />
        <Route path="/" element={<WelcomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<EmailVerificationPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/jobseeker" element={<RequireRole role="J"><JobSeekerLayout /></RequireRole>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="support" element={<HelpAndFeedbackPage />} />
          <Route path="jobs" element={<BrowseJobPage />} />
          <Route path="jobs/:jobId" element={<JobDetailsPage />} />
          <Route path="jobs/:jobId/apply" element={<ReviewApplicationPage />} />
          <Route path="jobs/:jobId/skill-gaps" element={<VacancyNextStepPage />} />
          <Route path="jobs/:jobId/roadmap" element={<LearningRoadmapPage />} />
          <Route path="jobs/:jobId/submitted" element={<Navigate to="/jobseeker/applications" replace />} />
          <Route path="skill-gaps" element={<SkillGapsPage />} />
          <Route path="skill-gaps/:analysisId" element={<SkillGapsPage />} />
          <Route path="learning-roadmap" element={<LearningRoadmapPage />} />
          <Route path="learning-roadmap/:roadmapId" element={<LearningRoadmapPage />} />
          <Route path="resume-studio" element={<ResumeStudioPage />} />
          <Route path="resume-studio/new" element={<ResumeEditorPage key="new" />} />
          <Route path="resume-studio/saved" element={<Navigate to="/jobseeker/resume-studio" replace />} />
          <Route path="resume-studio/:resumeId/edit" element={<ResumeEditorPage />} />
          <Route path="resume-studio/:resumeId/preview" element={<ResumePreviewPage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="applications/:applicationId" element={<ApplicationStatusPage />} />
          <Route path="mock-interview" element={<MockInterviewPage />} />
          <Route path="profile" element={<MyProfilePage />} />
          <Route path="profile/edit" element={<EditProfilePage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RequireRole role="A">
              <AdminDataProvider>
                <AdminLayout />
              </AdminDataProvider>
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="notifications" element={<NotificationsPage />} />

          <Route path="users" element={<UserAccountsPage />} />
          <Route path="users/:id/review" element={<UserReviewPage />} />
          <Route path="users/:id/outcome" element={<UserOutcomePage />} />

          <Route path="companies" element={<CompanyVerificationPage />}>
            <Route index element={<CompanyVerificationOverview />} />
            <Route path="submissions" element={<CompanyVerificationSubmissions />} />
          </Route>
          <Route path="company-profile-changes" element={<CompanyProfileChangesPage />} />
          <Route path="company-profile-changes/:requestId" element={<CompanyProfileChangeDetailPage />} />
          <Route path="companies/:id" element={<CompanyReviewPage />} />
          <Route path="companies/:id/evidence" element={<CompanyEvidencePage />} />
          <Route path="companies/:id/request-changes" element={<CompanyRequestChangesPage />} />
          <Route path="companies/:id/reject" element={<CompanyRejectPage />} />
          <Route path="companies/:id/decision" element={<CompanyDecisionPage />} />

          <Route path="vacancies" element={<VacancyModerationPage />}>
            <Route index element={<VacancyModerationOverview />} />
            <Route path="listings" element={<VacancyModerationListings />} />
          </Route>
          <Route path="vacancies/:id/review" element={<VacancyReviewPage />} />
          <Route path="vacancies/:id/outcome" element={<VacancyOutcomePage />} />

          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/edit" element={<ProfileEditPage />} />

          <Route path="learning" element={<LearningCataloguePage />} />
          <Route path="learning/new" element={<ResourceEditorPage />} />
          <Route path="learning/skills" element={<Navigate to="/admin/skills" replace />} />
          <Route path="skills" element={<SkillCategoriesPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="support" element={<SupportManagementPage />} />
          <Route path="learning/:id/edit" element={<ResourceEditorPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}





