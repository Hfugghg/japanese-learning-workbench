import { describe, expect, it } from 'vitest'
import { parseGeneratedQuiz } from './quiz'

describe('parseGeneratedQuiz', () => {
  it('accepts fenced JSON whose answer is one of the choices', () => {
    const raw = '```json\n{"prompt":"「水」怎么读？","choices":["みず","ひと"],"answer":"みず","explanation":"水读みず。"}\n```'
    const parsed = parseGeneratedQuiz(raw)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.quiz.answer).toBe('みず')
  })

  it('rejects an answer that is not a choice', () => {
    const raw = '{"prompt":"题","choices":["あ","い"],"answer":"う","explanation":"不对"}'
    const parsed = parseGeneratedQuiz(raw)
    expect(parsed.ok).toBe(false)
  })

  it('rejects prose that has no JSON object', () => {
    expect(parseGeneratedQuiz('我觉得选第一个。').ok).toBe(false)
  })
})
