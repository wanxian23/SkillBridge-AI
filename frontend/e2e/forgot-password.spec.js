import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'
const pinEntryTimeout = 4 * 60 * 1000
const resetCase = {
  email: process.env.E2E_RESET_EMAIL?.trim(),
  newPassword: process.env.E2E_RESET_NEW_PASSWORD,
}

test.describe.configure({ retries: 0 })

test('a user can reset their password with an emailed PIN and sign in', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once because this test changes the account password.')

  const { email, newPassword } = resetCase
  test.skip(!email || !newPassword, 'Set E2E_RESET_EMAIL and E2E_RESET_NEW_PASSWORD for a verified test account.')
  test.setTimeout(pinEntryTimeout + 60_000)

  await page.goto(`${appUrl}/login`)
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Send reset PIN' }).click()

  const requested = page.getByRole('dialog', { name: 'Reset PIN requested' })
  await expect(requested).toBeVisible()
  await requested.getByRole('button', { name: 'Enter PIN' }).click()

  await page.getByLabel('New password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm new password', { exact: true }).fill(newPassword)
  const pin = page.getByLabel('6-digit PIN')
  await pin.focus()
  console.log('Type the six-digit PIN from the SkillBridge AI password reset email into the Playwright browser.')
  await expect(pin, 'Enter the PIN from the password reset email.').toHaveValue(/^\d{6}$/, { timeout: pinEntryTimeout })
  await page.getByRole('button', { name: 'Reset password', exact: true }).click()

  const changed = page.getByRole('dialog', { name: 'Password changed' })
  await expect(changed).toBeVisible()
  await changed.getByRole('button', { name: 'Back to sign in' }).click()
  await expect(page).toHaveURL(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(newPassword)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Signed in successfully' })).toBeVisible()
})
