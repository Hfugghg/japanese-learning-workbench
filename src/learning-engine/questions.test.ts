import { describe, expect, it } from 'vitest'
import { loadCatalog } from '../curriculum/catalog'
import { buildQuestion } from './questions'

describe('questions', () => {
  const catalog = loadCatalog()

  it('always includes exactly one copy of the answer', () => {
    for (const item of catalog) {
      const question = buildQuestion(item, catalog, () => 0)
      expect(question.choices).toHaveLength(4)
      expect(question.choices.filter((choice) => choice === question.answer)).toHaveLength(1)
      expect(question.prompt.length).toBeGreaterThan(0)
    }
  })
})
