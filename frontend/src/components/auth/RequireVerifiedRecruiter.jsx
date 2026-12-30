import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getCompanyVerification } from '../../services/recruiter'

function verificationStep(status) {
  if (status === 'PENDING') return '3'
  if (status === 'CHANGES_REQUESTED') return '4'
  if (status === 'REJECTED') return '5'
  if (status === 'APPROVED') return '6'
  return '1'
}

export default function RequireVerifiedRecruiter({ children }) {
  const location = useLocation()
  const [verification, setVerification] = useState(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const canOpenBeforeApproval =
    ['/hr/company', '/hr/company/edit', '/hr/notifications', '/hr/support'].includes(location.pathname)
    || location.pathname.startsWith('/hr/verification')

  useEffect(() => {
    const controller = new AbortController()

    getCompanyVerification(controller.signal).then(
      result => {
        if (!controller.signal.aborted) {
          setVerification(result)
          setError(false)
        }
      },
      () => {
        if (!controller.signal.aborted) setError(true)
      },
    )

    return () => controller.abort()
  }, [retry])

  if (error) {
    return (
      <div role="alert" className="hr-access-error">
        <p>We could not check your company verification status.</p>
        <button type="button" onClick={() => setRetry(value => value + 1)}>
          Try again
        </button>
      </div>
    )
  }

  if (!verification) return <p role="status">Checking company verification…</p>

  const isVerified = verification.status === 'APPROVED'

  if (!canOpenBeforeApproval && !isVerified) {
    return <Navigate to={`/hr/verification/${verificationStep(verification.status)}`} replace />
  }

  return children(isVerified, setVerification)
}
