import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Field from '../../components/admin/Field'
import Button from '../../components/admin/Button'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import { useAdminProfile } from '../../hooks/useAdminProfile'
import { errorMessage, errorStatus, updateAdminProfile } from '../../services/adminApi'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(values) {
  const errors = {}
  const name = values.fullName.trim()
  const email = values.email.trim()
  if (!name) errors.fullName = 'Enter your full name.'
  else if (name.length > 100) errors.fullName = 'Full name must not exceed 100 characters.'
  if (!email) errors.email = 'Enter your email address.'
  else if (email.length > 100 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  return errors
}

function ProfileForm({ profile }) {
  const navigate = useNavigate()
  const { setProfile } = useAdminProfile()
  const [values, setValues] = useState({ fullName: profile.fullName, email: profile.email })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  // null | { kind: 'saved' | 'invalid' | 'failed', message? }
  const [dialog, setDialog] = useState(null)

  function bind(name) {
    return {
      value: values[name],
      error: errors[name],
      onChange: (event) => {
        setValues((current) => ({ ...current, [name]: event.target.value }))
        if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
      },
    }
  }

  async function save() {
    setSaving(true)
    try {
      const updated = await updateAdminProfile({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
      })
      setProfile(updated)
      setValues({ fullName: updated.fullName, email: updated.email })
      setDialog({ kind: 'saved' })
    } catch (error) {
      const status = errorStatus(error)
      // 400 = rejected input, 409 = email already used by another account.
      if (status === 400 || status === 409) {
        setDialog({ kind: 'invalid', message: errorMessage(error) })
      } else {
        setDialog({ kind: 'failed' })
      }
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (saving) return
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setDialog({ kind: 'invalid' })
      return
    }
    save()
  }

  const closeDialog = () => setDialog(null)

  return (
    <>
      <PageHeading
        title="Edit my profile"
        subtitle="Manage the account details used to identify your administrative actions."
      />
      <div className="adm-columns">
        <form onSubmit={handleSubmit} noValidate className="adm-form">
          <Card title="Account details">
            <Field label="Full name" required autoComplete="name" {...bind('fullName')} />
            <Field
              label="Email address"
              required
              type="email"
              autoComplete="email"
              {...bind('email')}
            />
            <div className="adm-actions adm-actions--stack">
              <Button type="submit" disabled={saving} style={{ width: 200 }}>
                {saving ? 'Saving…' : 'Save changes'}
              </Button>
              <Button to="/admin/profile" variant="tint" style={{ width: 200 }}>
                Cancel
              </Button>
            </div>
          </Card>
        </form>

        <Card title="Your administrator identity" tone="tint" className="adm-identity">
          <p className="adm-eyebrow-muted">ADMINISTRATOR ID</p>
          <p className="adm-identity-id">{profile.userId}</p>
          <p className="adm-ink adm-identity-line">Role: Administrator</p>
          <p className="adm-ink adm-identity-line">Account status: Active</p>
          <p>Company verification decisions are recorded against your administrator account.</p>
          <p className="adm-note">Your administrator ID and role cannot be edited here.</p>
        </Card>
      </div>

      {dialog?.kind === 'saved' && (
        <FeedbackDialog
          status="SUCCESS"
          title="Profile updated successfully"
          message="Your administrator profile details have been saved."
          details={`Account: ${profile.userId} · Your administrator ID and review history remain unchanged.`}
          secondary={{ label: 'Continue editing', onClick: closeDialog }}
          primary={{ label: 'View my profile', onClick: () => navigate('/admin/profile') }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'invalid' && (
        <FeedbackDialog
          tone="error"
          status="VALIDATION ERROR"
          title="Check your profile details"
          message={
            dialog.message ??
            'Enter your full name and a valid, unique email address before saving.'
          }
          details="Your administrator ID, role and account status are read-only."
          secondary={{ label: 'Back to form', onClick: closeDialog }}
          primary={{ label: 'Review profile', onClick: closeDialog }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'failed' && (
        <FeedbackDialog
          tone="error"
          status="SAVE FAILED"
          title="Profile could not be saved"
          message="Your profile changes were not saved. Keep the form open and retry."
          details="Your last saved name and email remain unchanged."
          secondary={{ label: 'Back to form', onClick: closeDialog }}
          primary={{
            label: 'Try again',
            onClick: () => {
              closeDialog()
              save()
            },
          }}
          onClose={closeDialog}
        />
      )}
    </>
  )
}

export default function ProfileEditPage() {
  const { profile, status, reload } = useAdminProfile()

  if (!profile) {
    return (
      <>
        <PageHeading title="Edit my profile" />
        <LoadNotice status={status} onRetry={reload} what="your profile" />
      </>
    )
  }

  // key resets the form if the profile is reloaded.
  return <ProfileForm key={profile.userId} profile={profile} />
}
