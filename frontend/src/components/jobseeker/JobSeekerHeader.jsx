import '../../styles/jobseeker/JobSeekerLayout.css'

const JobSeekerHeader = ({ fullName }) => {
  return (
    <div className="jobseeker-header">
      <h5>JOB SEEKER</h5>
      {fullName && <h5>{fullName} · JOB SEEKER</h5>}
    </div>
  )
}

export default JobSeekerHeader
