import assert from 'node:assert/strict'
import { it } from 'node:test'
import { autoStages, sectionSlides } from '../utils/stages.ts'

it('a chapter slide opens a section, as a section slide does', () => {
  const slides = ['cover', 'chapter', 'default', 'section'].map((layout, i) => ({ no: i + 1, meta: { slide: { title: layout, frontmatter: { layout } } } }))
  assert.deepEqual(autoStages(sectionSlides(slides)), { stages: ['chapter', 'section'], starts: [2, 4] })
})
