import { randomUUID } from 'node:crypto'
import { test } from '@playwright/test'
import { codeEntryTimeout, signUpAndVerify } from './signup-flow.js'

const signupCase = {
  fullName: 'Playwright Recruiter Test',
  phone: '0100000001',
  email: process.env.E2E_RECRUITER_SIGNUP_EMAIL?.trim(),
  password: process.env.E2E_RECRUITER_SIGNUP_PASSWORD || randomUUID(),
  role: /^HR \/ Recruiter/,
  nextButton: 'Continue to company verification',
  destination: '/hr/verification/1',
}

test.describe.configure({ retries: 0 })

test('a recruiter can sign up and continue to company verification', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Run once in Chromium because sign-up creates an account.')
  test.skip(!signupCase.email, 'Set E2E_RECRUITER_SIGNUP_EMAIL to an unused address in a test inbox you control.')
  test.setTimeout(codeEntryTimeout + 60_000)

  await signUpAndVerify(page, signupCase)
})
