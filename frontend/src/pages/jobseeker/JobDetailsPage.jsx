import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import backArrow from '../../assets/jobseeker/arrow-green.svg'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SaveJobButton from '../../components/jobseeker/SaveJobButton'
import ReportVacancyButton from '../../components/jobseeker/ReportVacancyButton'
import MatchScoreExplanation, { DetailMatchScore, MatchScoreNote } from '../../components/MatchScoreExplanation'
import { getJobSeekerVacancy } from '../../services/jobSeekerVacancies'
import { listApplications } from '../../services/jobSeekerApplications'
import useApiLoad from '../../hooks/useApiLoad'
import useSavedJobs from '../../hooks/useSavedJobs'
import { experienceLabels, vacancyClosingDate, vacancyModerationNotice, vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import VacancyDeactivationNotice from '../../components/VacancyDeactivationNotice'
import companyIcon from '../../assets/icons/briefcase.svg'
import locationIcon from '../../assets/icons/map.svg'
import employmentIcon from '../../assets/icons/file-earmark-person.svg'
import '../../styles/jobseeker/JobDetails.css'

const categoryLabels = { SKILLS: 'Skills and proficiency', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }
const skillLabels = { MET: 'Meets requirement', BELOW_REQUIRED: 'Below required level', UNKNOWN: 'Evidence needed' }
const points = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const proficiencyLabels = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }
const qualificationLabels = { CERTIFICATE: 'Certificate', DIPLOMA: 'Diploma', DEGREE: 'Bachelor’s degree', MASTERS: 'Master’s degree', DOCTORATE: 'Doctorate' }
const comparisonStatuses = [
  { key: 'MET', label: 'Meets requirement' },
  { key: 'NOT_MET', label: 'Does not meet requirement' },
  { key: 'UNKNOWN', label: 'Evidence needed' },
]

function CategoryEvidence({ category, skills, details }) {
  if (category.name === 'SKILLS') {
    if (!skills.length) return null
    return (
      <ul className="js-vacancy-skill-list js-vacancy-skill-comparison">
        {skills.map((skill) => (
          <li key={skill.skillId}>
            <div className="js-vacancy-skill-name">
              <strong>{skill.name}</strong>
              <span>{skill.mandatory ? 'Mandatory' : 'Optional'}</span>
            </div>
            <dl className="js-vacancy-skill-levels">
              <div><dt>Required level</dt><dd>{proficiencyLabels[skill.requiredProficiency] || skill.requiredProficiency}</dd></div>
              <div><dt>Your level</dt><dd>{proficiencyLabels[skill.currentProficiency] || skill.currentProficiency || 'Not recorded'}</dd></div>
            </dl>
            <span className={`js-vacancy-skill-status is-${skill.status.toLowerCase()}`}>
              {skillLabels[skill.status]}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  if (category.name === 'EXPERIENCE') {
    if (category.status === 'NOT_APPLICABLE') return null
    const duration = category.checks?.[0]
    if (!duration) return null
    return (
      <div className="js-vacancy-category-summary">
        <dl className="js-vacancy-experience-values">
          <div><dt>Required</dt><dd>{duration.required}</dd></div>
          <div><dt>Your profile</dt><dd>{duration.recorded || 'Not documented'}</dd></div>
        </dl>
        <span className={`js-vacancy-skill-status is-${duration.status === 'NOT_MET' ? 'below_required' : duration.status.toLowerCase()}`}>
          {comparisonStatuses.find(({ key }) => key === duration.status)?.label}
        </span>
      </div>
    )
  }

  if (category.status === 'NOT_APPLICABLE') {
    if (category.name !== 'EDUCATION') return null
    const fields = [{ label: 'Qualification level', value: 'No minimum specified' },
      { label: 'Field of study', value: 'No specific field required' }]
    return (
      <dl className="js-vacancy-category-evidence">
        {fields.map(({ label, value }) => (
          <div key={label}>
            <dt><strong>{label}</strong></dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    )
  }

  const isEducation = category.name === 'EDUCATION'
  const evidence = category.educationEvidence
  const checks = category.checks?.length ? category.checks : isEducation ? [
    { label: 'Qualification level', required: details.minimumQualificationLevel },
    { label: 'Field of study', required: details.acceptedFields },
  ].filter((check) => check.required && !['NONE', 'Not specified'].includes(check.required)) : []

  return (
    <>
      {isEducation && (
        <div className="js-vacancy-education-entry">
          <h4>{evidence?.status === 'UNCONFIRMED' ? 'Education entry awaiting completion evidence' : 'Education in your profile'}</h4>
          {evidence ? (
            <>
              <strong>{evidence.qualification || evidence.qualificationLevel || 'Qualification title not recorded'}</strong>
              {evidence.fieldOfStudy && <p>{evidence.fieldOfStudy}</p>}
              {evidence.institution && <p>{evidence.institution}</p>}
              {evidence.status === 'COMPLETED' && evidence.endDate && <p>Completed · {evidence.endDate}</p>}
            </>
          ) : (
            <p>{category.checks?.length ? 'No completed education entry is documented.' : 'Profile comparison is unavailable.'}</p>
          )}
        </div>
      )}
      <ul className="js-vacancy-category-evidence">
      {checks.map((check) => (
        <li key={check.label}>
          <div className="js-vacancy-category-heading">
            <strong>{check.label}</strong>
            {check.status && (
              <span className={`js-vacancy-skill-status is-${check.status === 'NOT_MET' ? 'below_required' : check.status.toLowerCase()}`}>
                {comparisonStatuses.find(({ key }) => key === check.status)?.label}
              </span>
            )}
          </div>
          <dl>
            <div><dt>Required</dt><dd>{qualificationLabels[check.required] || check.required}</dd></div>
            <div><dt>Your profile</dt><dd>{qualificationLabels[check.recorded] || check.recorded ||
              (check.status ? 'Not documented' : 'Unavailable')}</dd></div>
          </dl>
        </li>
      ))}
      </ul>
    </>
  )
}

export default function JobDetailsPage() {
  const { jobId } = useParams()
  return <JobDetails key={jobId} jobId={jobId} />
}

function JobDetails({ jobId }) {
  const [result, setResult] = useState({ status: 'loading' })
  const { state } = useLocation()
  const [attempt, setAttempt] = useState(0)
  const applications = useApiLoad(listApplications)
  const { status: savedStatus, saved, pending, saveError, toggleSaved, retry: retrySaved } = useSavedJobs()
  const existingApplication = applications.data?.find(application => application.jobId === jobId)
  const browseLink = (
    <Link className="js-vacancy-secondary-link"
      to={['saved', 'applied'].includes(state?.browseView) ? `/jobseeker/jobs?view=${state.browseView}` : '/jobseeker/jobs'}>
      <img className="js-vacancy-back-arrow" src={backArrow} alt="" />
      Back to browse jobs
    </Link>
  )
  useEffect(() => {
    const controller = new AbortController()
    getJobSeekerVacancy(jobId, controller.signal).then((details) => {
      if (!controller.signal.aborted) setResult({ status: 'ready', details })
    }, (error) => {
      if (!controller.signal.aborted) {
        setResult({ status: error.response?.status === 404 ? 'missing' : 'error' })
      }
    })
    return () => controller.abort()
  }, [jobId, attempt])

  if (result.status !== 'ready') {
    return (
      <div className="js-page">
        {result.status === 'loading' && <p role="status">Loading vacancy and analysing your profile…</p>}
        {result.status === 'missing' && (
          <PageHeading title="Vacancy unavailable" subtitle="It may have closed or been removed." />
        )}
        {result.status === 'error' && (
          <>
            <p role="alert">Could not load the vacancy and match analysis.</p>
            <Button variant="tint" onClick={() => {
              setResult({ status: 'loading' })
              setAttempt((value) => value + 1)
            }}>Try again</Button>
          </>
        )}
        {browseLink}
      </div>
    )
  }

  const { vacancy: job, match, ...details } = result.details
  const jobPath = `/jobseeker/jobs/${job.id}`
  const moderationNotice = vacancyModerationNotice(details.vacancyStatus)
  const underReview = details.vacancyStatus === 'UNDER_REVIEW'
  return (
    <div className="js-page js-job-details">
      <header className="js-job-details-heading">
        <div className="js-job-details-heading-copy">
          <h1>{job.title}</h1>
          <ul className="js-job-details-meta" aria-label="Vacancy information">
            {[[companyIcon, job.company], [locationIcon, job.location], [employmentIcon, job.employmentType]]
              .filter(([, label]) => label).map(([icon, label]) => (
                <li key={icon} style={{ '--vacancy-meta-icon': `url("${icon}")` }}>{label}</li>
              ))}
          </ul>
        </div>
        {details.vacancyStatus !== 'INACTIVE' && <div className="js-job-details-actions">
          <SaveJobButton job={job} saved={saved.has(job.id)}
            disabled={savedStatus !== 'ready' || Boolean(pending[job.id]) || (details.openForApplications === false && !saved.has(job.id))}
            onClick={() => toggleSaved(job)} />
          <ReportVacancyButton job={job} reported={underReview} onReported={() => {
            setResult({ status: 'loading' })
            setAttempt(value => value + 1)
          }} />
        </div>}
      </header>
      {saveError && <p className="js-error" role="alert">{saveError}</p>}
      {savedStatus === 'error' && <p role="alert">Could not load saved jobs.{' '}
        <button type="button" className="js-text-button" onClick={retrySaved}>Retry</button>
      </p>}
      {details.vacancyStatus === 'INACTIVE'
        ? <VacancyDeactivationNotice>{existingApplication ? moderationNotice : 'This vacancy no longer accepts applications.'}</VacancyDeactivationNotice>
        : moderationNotice ? <p className="js-vacancy-moderation-notice" role="status">{moderationNotice}</p>
        : details.openForApplications === false && <p role="status">This vacancy is closed.</p>}
      <Card title="About the role" className="js-vacancy-overview">
        <dl className="js-vacancy-facts">
          <div><dt>Monthly pay</dt><dd>{vacancySalary(job)}</dd></div>
          <div>
            <dt>Experience</dt>
            <dd>{experienceLabels[details.experienceType] || experienceLabels.UNSPECIFIED}
              {details.minimumExperienceMonths > 0 && ` · ${details.minimumExperienceMonths} months minimum`}
            </dd>
          </div>
          <div><dt>Closing date</dt><dd>{job.closingDate ? vacancyClosingDate(job.closingDate) : 'Not specified'}</dd></div>
        </dl>
        <div className="js-vacancy-details">
          <section>
            <h3>Job description</h3>
            <p className="js-vacancy-description">{details.description || 'No job description provided.'}</p>
          </section>
          <section>
            <h3>Qualifications</h3>
            <p>{details.qualificationRequirement || 'Not specified'}</p>
            {details.acceptedFields && (
              <dl className="js-vacancy-fields">
                <div><dt>Accepted fields of study</dt><dd>{details.acceptedFields}</dd></div>
              </dl>
            )}
          </section>
          {details.experienceRequirement && (
            <section>
              <h3>Experience requirements</h3>
              <p>{details.experienceRequirement}</p>
            </section>
          )}
        </div>
      </Card>
      {(job.aiAssistLowMatch || job.resultResponseDays) && <Card title="Application review and updates" className="js-vacancy-overview">
        {job.aiAssistLowMatch && <p className="js-vacancy-ai-review" role="note"><strong>AI-assisted review enabled.</strong> The hiring team may use AI to help review applications with a match score below 50%. Please keep your profile and resume details accurate. The employer makes the final decision.</p>}
        {job.resultResponseDays && <p>The employer aims to update applicants within <strong>{job.resultResponseDays} days</strong> after applying. If there is no update by then, {job.noUpdateOutcome === 'NOT_SELECTED' ? 'the employer asks applicants to consider the application not selected.' : 'the application may still be under review.'}</p>}
      </Card>}
      <Card title="How your profile compares" className="js-vacancy-analysis">
        <div className="js-vacancy-analysis-summary match-score-summary">
          <DetailMatchScore score={match.score} />
          <div className="js-vacancy-match-context match-score-summary__details">
            <MatchScoreExplanation match={match} />
            {match.status === 'PROVISIONAL' && <>
              <p><strong>Provisional match.</strong> Some requirements need more profile evidence.</p>
              {match.possibleUpperBound != null && (
                <p>Could reach <strong>{points.format(match.possibleUpperBound)}%</strong> if that evidence is confirmed.</p>
              )}
            </>}
          </div>
          <MatchScoreNote score={match.score} profileLabel="your saved profile" />
        </div>
        <h3 className="match-breakdown-heading">Detailed breakdown</h3>
        <div className="js-vacancy-category-stack">
          {match.categories.map((category) => (
            <section className="js-vacancy-category" key={category.name}>
              <div className="js-vacancy-category-heading">
                <h4>{categoryLabels[category.name]}</h4>
                <span className="js-job-detail-points" data-scored={category.status !== 'NOT_APPLICABLE'}>{category.status === 'NOT_APPLICABLE'
                  ? 'Not scored'
                  : <><strong>{points.format(category.earnedPoints)}</strong> / {category.weight} pts</>}</span>
              </div>
              {category.name === 'EXPERIENCE' && category.checks?.length
                ? <p>Role relevance is reviewed separately.</p>
                : <p>{category.explanation}</p>}
              <CategoryEvidence category={category} skills={match.skills} details={details} />
            </section>
          ))}
        </div>
      </Card>
      {(existingApplication || details.openForApplications !== false) && <div className="js-actions js-vacancy-decision-actions">
        {existingApplication ? (
          <Button to={`/jobseeker/applications/${existingApplication.id}`}>View application</Button>
        ) : details.openForApplications !== false && (
          <Button to={`${jobPath}/apply`} disabled={applications.status === 'loading'}>
            {applications.status === 'loading' ? 'Checking application…'
              : applications.status === 'error' ? 'Check application' : 'Apply for this job'}
          </Button>
        )}
        {details.openForApplications !== false && <Button to={`${jobPath}/skill-gaps`} variant="tint">Analyse skill gaps</Button>}
        {details.openForApplications !== false && <Button to={`/jobseeker/mock-interview?vacancyId=${encodeURIComponent(job.id)}`} variant="tint">
          Practise interview for this vacancy
        </Button>}
      </div>}
    </div>
  )
}
