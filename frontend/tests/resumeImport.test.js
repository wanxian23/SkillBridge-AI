import test from 'node:test'
import assert from 'node:assert/strict'
import { fillResumeFromProfile, importedResumeFields } from '../src/utils/resumeEntries.js'

test('imports multiple projects and skills while keeping existing resume edits', () => {
  const imported = importedResumeFields({
    name: 'Aina', objective: 'From CV', skills: [{ name: 'Java', proficiency: 'Intermediate' }],
    projects: [{ name: 'Portal', details: 'Built a portal.' }, { name: 'API', details: 'Built an API.' }],
  })
  const filled = fillResumeFromProfile({ name: 'Existing name', objective: '', education: [], experience: [],
    skillEntries: [], projects: [] }, imported)
  assert.equal(filled.name, 'Existing name')
  assert.equal(filled.objective, 'From CV')
  assert.equal(filled.skillEntries[0].name, 'Java')
  assert.equal(filled.projects.length, 2)
})
