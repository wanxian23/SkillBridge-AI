import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'
const codeEntryTimeout = 4 * 60 * 1000

test.describe.configure({ retries: 0 })

test('a job seeker can sign up and verify their email', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once because sign-up creates a real account.')

  const email = process.env.E2E_SIGNUP_EMAIL?.trim()
  test.skip(!email, 'Set E2E_SIGNUP_EMAIL to an unused address in a test inbox you control.')
  test.setTimeout(codeEntryTimeout + 60_000)

  // const password = process.env.E2E_SIGNUP_PASSWORD || randomUUID()
  const password = '12345678' // Use a fixed password for testing purposes

  await page.goto(`${appUrl}/register`)
  await page.getByRole('link', { name: /^Job Seeker/ }).click()
  await page.getByRole('link', { name: 'Continue with email' }).click()
  await page.getByLabel('Full name').fill('Playwright Signup Test')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Phone number').fill('0100000000')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page, 'Use an email address that is not already registered.').toHaveURL(`${appUrl}/verify-email`)
  await expect(page.getByText('Pending email verification', { exact: true })).toBeVisible()
  const prompt = page.getByRole('dialog', { name: 'Verification code requested' })
  await expect(prompt).toContainText(email)
  await prompt.getByRole('button', { name: 'Enter code' }).click()

  const code = page.getByLabel('Verification code')
  await code.focus()
  console.log('Check your test inbox and type the six-digit code in the Playwright browser. The test will submit it.')
  await expect(code, 'Enter the code from the signup email in the browser.').toHaveValue(/^\d{6}$/, { timeout: codeEntryTimeout })
  await page.getByRole('button', { name: 'Verify email' }).click()

  const success = page.getByRole('dialog', { name: 'Email verified' })
  await expect(success).toBeVisible()
  await success.getByRole('button', { name: 'Open workspace' }).click()
  await expect(page).toHaveURL(`${appUrl}/jobseeker/dashboard`)
})
