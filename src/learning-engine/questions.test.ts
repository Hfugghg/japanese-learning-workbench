import { describe, expect, it } from 'vitest'
import { loadCatalog } from '../curriculum/catalog'
import { buildMixedQuestion, buildQuestion, mixedKind } from './questions'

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

  it('builds a mixed question and explains every option', () => {
    const rolls = [0, 0.5, 0.9]
    const kinds = ['audio', 'kana', 'zh'] as const
    rolls.forEach((roll, index) => {
      let used = false
      const question = buildMixedQuestion(catalog, () => {
        if (!used) {
          used = true
          return roll
        }
        return 0
      })
      expect(question).not.toBeNull()
      expect(question?.kind).toBe(kinds[index])
      expect(question?.choices).toHaveLength(4)
      expect(question?.choices.filter((choice) => choice.key === question.answerKey)).toHaveLength(1)
      for (const choice of question?.choices ?? []) {
        expect(choice.explain.length).toBeGreaterThan(0)
        expect(choice.speak.length).toBeGreaterThan(0)
      }
    })
  })

  it('keeps Chinese options in the minority', () => {
    expect(mixedKind(0)).toBe('audio')
    expect(mixedKind(0.5)).toBe('kana')
    expect(mixedKind(0.9)).toBe('zh')
  })
})
