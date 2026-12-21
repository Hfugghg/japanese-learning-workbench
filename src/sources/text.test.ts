import { describe, expect, it } from 'vitest'
import { meaningQuiz, stripFurigana } from './text'

describe('third-party text helpers', () => {
  it('strips furigana markup without dropping the word', () => {
    expect(stripFurigana('{会|あ}う')).toBe('会う')
  })

  it('builds a meaning question whose answer is one of the choices', () => {
    const words = [
      { id: 'a', word: '会う', meanings: ['to meet'] },
      { id: 'b', word: '行く', meanings: ['to go'] },
      { id: 'c', word: '見る', meanings: ['to see'] },
      { id: 'd', word: '来る', meanings: ['to come'] },
    ]
    const quiz = meaningQuiz(words, () => 0.2)
    expect(quiz).not.toBeNull()
    expect(quiz?.choices).toContain(quiz?.answer)
  })
})
