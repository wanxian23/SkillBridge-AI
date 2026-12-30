import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'
const shortlistCase = {
  message: 'Thanks for applying. Please wait for our interview scheduling email.',
}

test.describe.configure({ retries: 0 })

async function signIn(page, email, password) {
  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
}

test('shortlisting sends the job seeker a notification and recruiter message', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once because this test changes the application status.')

  const {
    E2E_HR_EMAIL: hrEmail,
    E2E_HR_PASSWORD: hrPassword,
    E2E_SEEKER_EMAIL: seekerEmail,
    E2E_SEEKER_PASSWORD: seekerPassword,
    E2E_APPLICATION_ID: applicationId,
  } = process.env
  test.skip(!hrEmail || !hrPassword || !seekerEmail || !seekerPassword || !applicationId,
    'Set the E2E account credentials and application ID to run this test against the local app.')

  const recruiter = await browser.newPage()
  const seeker = await browser.newPage()
  const id = encodeURIComponent(applicationId)
  const applicationPath = `/jobseeker/applications/${id}`
  const message = `${shortlistCase.message} Test reference ${randomUUID()}.`

  try {
    await signIn(seeker, seekerEmail, seekerPassword)
    await seeker.goto(`${appUrl}${applicationPath}`)
    await expect(seeker.getByRole('heading', { name: 'Application progress' })).toBeVisible()
    await seeker.goto(`${appUrl}/jobseeker/applications`)

    await signIn(recruiter, hrEmail, hrPassword)
    await recruiter.goto(`${appUrl}/hr/applicants/detail/${id}`)
    const statusSelect = recruiter.getByLabel('New status')
    await expect(statusSelect.getByRole('option', { name: 'Shortlisted' }),
      'Use an open test application that has not already been shortlisted.').toBeAttached()
    await statusSelect.selectOption('SHORTLISTED')
    await recruiter.getByRole('button', { name: 'Review status change' }).click()

    const confirmation = recruiter.getByRole('dialog', { name: 'Update application status?' })
    const confirm = confirmation.getByRole('button', { name: 'Confirm update' })
    await expect(confirm).toBeDisabled()
    await confirmation.getByLabel('Message to applicant').fill(message)
    await confirm.click()
    await expect(recruiter.getByText('Status updated to Shortlisted.', { exact: true })).toBeVisible()

    await seeker.getByRole('button', { name: /^Notifications/ }).click()
    const notification = seeker.getByRole('region', { name: 'Notifications' })
      .getByRole('link', { name: /Application update:.*shortlisted/i }).and(seeker.locator(`a[href="${applicationPath}"]`)).first()
    await notification.click()
    await expect(seeker).toHaveURL(`${appUrl}${applicationPath}`)
    await expect(seeker.getByText('Shortlisted', { exact: true }).first()).toBeVisible()
    await expect(seeker.getByRole('heading', { name: 'Message from the recruiter' })).toBeVisible()
    await expect(seeker.getByText(message, { exact: true })).toBeVisible()
  } finally {
    await Promise.all([recruiter.close(), seeker.close()])
  }
})
