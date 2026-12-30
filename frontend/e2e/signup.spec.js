import { randomUUID } from 'node:crypto'
import { test } from '@playwright/test'
import { codeEntryTimeout, signUpAndVerify } from './signup-flow.js'

const signupCase = {
  fullName: 'Playwright Signup Test',
  phone: '0100000000',
  email: process.env.E2E_SIGNUP_EMAIL?.trim(),
  password: process.env.E2E_SIGNUP_PASSWORD || randomUUID(),
  role: /^Job Seeker/,
  nextButton: 'Open workspace',
  destination: '/jobseeker/dashboard',
}

test.describe.configure({ retries: 0 })

test('a job seeker can sign up and verify their email', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once in Chromium because sign-up creates an account.')
  test.skip(!signupCase.email, 'Set E2E_SIGNUP_EMAIL to an unused address in a test inbox you control.')
  test.setTimeout(codeEntryTimeout + 60_000)

  await signUpAndVerify(page, signupCase)
})
