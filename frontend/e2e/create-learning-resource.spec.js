import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'

const fields = [
  ['Resource title', 'Wireframing for Beginners'],
  ['Description', 'Learn how to create low-fidelity, mid-fidelity and high-fidelity wireframes for websites and mobile applications. Practise organising interface elements, planning screen layouts and establishing user flows before developing detailed UI designs.'],
  ['Resource URL', 'https://www.figma.com/resource-library/what-is-wireframing/'],
  ['Estimated duration', '45 minutes'],
]

const selections = [
  ['Resource type', 'ARTICLE'],
  ['Difficulty level', 'BEGINNER'],
  ['Resource status', 'ACTIVE'],
]

const skills = ['Wireframing']

test.describe.configure({ retries: 0 })

test('fill the learning resource form for manual review', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Use Chromium for the manual form review.')

  const email = process.env.E2E_ADMIN_EMAIL?.trim()
  const password = process.env.E2E_ADMIN_PASSWORD
  test.skip(!email || !password, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD for an admin test account.')
  test.setTimeout(0)
  page.setDefaultTimeout(10_000)

  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.goto(`${appUrl}/admin/learning/new`)
  await expect(page.getByRole('heading', { name: 'Add learning resource', exact: true })).toBeVisible()

  for (const [label, value] of fields) await page.getByLabel(label).fill(value)
  for (const [label, value] of selections) await page.getByLabel(label).selectOption(value)

  const skillInput = page.getByRole('combobox', { name: /^Skills/ })
  for (const skill of skills) {
    await skillInput.fill(skill)
    const escapedSkill = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const option = page.getByRole('option', { name: new RegExp(`^${escapedSkill}(?: \\(.*\\))?$`, 'i') })
    await expect(option, `Add "${skill}" to the Skill Catalogue or change the skills test data.`).toBeVisible()
    await option.click()
    await expect(page.getByRole('list', { name: 'Selected skills' }).getByText(skill)).toBeVisible()
  }

  await expect(page.getByRole('button', { name: 'Save resource', exact: true })).toBeVisible()
  console.log('Review the filled form and click Save resource yourself. Resume in Playwright Inspector when finished.')
  await page.pause()
})
