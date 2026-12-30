import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'
const uploadTimeout = 10 * 60 * 1000

test.describe.configure({ retries: 0 })

test('a recruiter can complete company verification with their own documents', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once because this test saves company information.')

  const email = process.env.E2E_HR_EMAIL?.trim()
  const password = process.env.E2E_HR_PASSWORD
  test.skip(!email || !password, 'Set E2E_HR_EMAIL and E2E_HR_PASSWORD for a local recruiter test account.')
  test.setTimeout(uploadTimeout + 60_000)

  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.goto(`${appUrl}/hr/verification/1`)
  await expect(page.getByRole('heading', { name: 'Verify your company', exact: true }),
    'Use a recruiter test account that has not submitted company verification yet.').toBeVisible()

  await page.getByLabel(/^Registered company name/).fill(
    process.env.E2E_COMPANY_NAME || 'SwiftRoute Logistics Sdn. Bhd.'
  )

  await page.getByLabel(/^SSM registration number/).fill(
    process.env.E2E_COMPANY_SSM || '202601034567'
  )

  await page.getByLabel(/^Company address/).fill(
    process.env.E2E_COMPANY_ADDRESS || 'No. 28, Jalan Industri 4, 81700 Pasir Gudang, Johor, Malaysia'
  )

  await page.getByLabel(/^Company website/).fill(
    'https://swiftroute.example.test'
  )

  await page.getByLabel(/^Job position/).fill(
    'Senior Human Resources Executive'
  )
  await expect(page.getByLabel(/^Recruiter name/)).not.toHaveValue('')
  await expect(page.getByLabel(/^Contact email/)).toHaveValue(email)
  await expect(page.getByLabel(/^Contact phone/)).not.toHaveValue('')
  const [saveResponse] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/recruiters/profile') && response.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Continue to documents' }).click(),
  ])
  if (!saveResponse.ok()) {
    const failure = await saveResponse.json().catch(() => null)
    throw new Error(`Company details could not be saved (HTTP ${saveResponse.status()}): ${failure?.message || 'Check the backend response.'}`)
  }

  await expect(page.getByRole('heading', { name: 'Submit verification', exact: true })).toBeVisible()
  console.log('In the Playwright browser, upload both PDFs, check the declaration, then submit and confirm.')

  const submitted = page.getByRole('dialog', { name: 'Verification submitted' })
  await expect(submitted, 'Upload the evidence and confirm submission within 10 minutes.').toBeVisible({ timeout: uploadTimeout })
  await submitted.getByRole('button', { name: 'View submission status' }).click()
  await expect(page.getByRole('heading', { name: 'Verification submitted', exact: true })).toBeVisible()
  await expect(page.getByText('Awaiting review', { exact: true }).first()).toBeVisible()
})
