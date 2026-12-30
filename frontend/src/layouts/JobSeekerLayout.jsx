import { Outlet, useLocation } from 'react-router-dom'
import JobSeekerSidebar from '../components/jobseeker/JobSeekerSidebar'
import JobSeekerHeader from '../components/jobseeker/JobSeekerHeader'
import Footer from '../components/common/Footer'
import WorkspaceContent from '../components/common/WorkspaceContent'
import useApiLoad from '../hooks/useApiLoad'
import { getCurrentUser } from '../services/auth'
import { getJobSeekerProfile, jobSeekerPhotoUrl } from '../services/jobSeekerProfile'
import '../styles/jobseeker/JobSeekerLayout.css'
import '../styles/jobseeker/JobSeekerPages.css'

const loadAccount = (_key, signal) => getCurrentUser(signal)

export default function JobSeekerLayout() {
  const location = useLocation()
  const { key } = location
  const account = useApiLoad(loadAccount, key)
  const profile = useApiLoad(getJobSeekerProfile, key)
  const fullName = account.data?.fullName || ''
  const profilePhoto = jobSeekerPhotoUrl(profile.data?.additionalProfile?.profilePhotoPath)

  return (
    <div className="jobseeker-layout workspace-frame">
      <JobSeekerSidebar />

      <div className="jobseeker-main workspace-column">
        <JobSeekerHeader fullName={fullName} profilePhoto={profilePhoto} />

        <WorkspaceContent>
        <main className="jobseeker-content">
            {/* Outlet below referring to the nested routes
                which means it is linked to file like DashboardPage.jsx, BrowseJobPage.jsx, SkillGapsPage.jsx, LearningRoadmapPage.jsx, ResumeStudioPage.jsx, ApplicationsPage.jsx, MyProfilePage.jsx\
                but why not direct import, because those files are dynamic, which page change whenever user click on it
                so, static use import while dynamic use Outlet, so that it can change the page whenever user click on it
            */}
          <Outlet context={{ fullName, profilePhoto }} />
        </main>
        <Footer />
        </WorkspaceContent>
      </div>
    </div>
  )
}
