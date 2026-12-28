import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyResumeSuggestion, batchResumeAiFields, collectResumeAiFields, isCurrentSuggestion,
} from '../src/utils/resumeAiReview.js'

test('reviews each project and keeps suggestions after unrelated edits', () => {
  const resume = {
    objective: '', skillEntries: [{ name: 'Java' }], education: [], experience: [],
    projects: [{ name: 'Portal', details: 'Built a portal.' }, { name: 'API', details: 'Built an API.' }],
  }
  const { items } = collectResumeAiFields(resume)
  const review = { ...items.find(item => item.list === 'projects'), suggestion: 'Developed a portal.' }
  const edited = { ...resume, projects: [{ ...resume.projects[0], extra: 'updated' }, resume.projects[1]] }
  assert.equal(isCurrentSuggestion(edited, review), true)
  assert.equal(applyResumeSuggestion(edited, review).projects[0].details, 'Developed a portal.')
  const changed = { ...edited, projects: [{ ...edited.projects[0], details: 'New details.' }, edited.projects[1]] }
  assert.equal(isCurrentSuggestion(changed, review), false)
  assert.equal(applyResumeSuggestion(changed, review), changed)
})

test('splits long reviews without losing field IDs', () => {
  const items = Array.from({ length: 19 }, (_, index) => ({ id: String(index), source: 'a'.repeat(4000) }))
  const batches = batchResumeAiFields(items)
  assert.ok(batches.every(batch => batch.length <= 8 && batch.reduce((n, item) => n + item.source.length, 0) <= 12000))
  assert.deepEqual(batches.flat().map(item => item.id), items.map(item => item.id))
})
