import { expect } from '@playwright/test'

const appUrl = 'http://localhost:5173'
export const codeEntryTimeout = 4 * 60 * 1000

export async function signUpAndVerify(page, { fullName, phone, email, password, role, nextButton, destination }) {
  await page.goto(`${appUrl}/register`)
  await page.getByRole('link', { name: role }).click()
  await page.getByRole('link', { name: 'Continue with email' }).click()
  await page.getByLabel('Full name').fill(fullName)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Phone number').fill(phone)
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
  await success.getByRole('button', { name: nextButton }).click()
  await expect(page).toHaveURL(`${appUrl}${destination}`)
}
