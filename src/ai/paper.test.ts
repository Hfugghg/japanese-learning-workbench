import { describe, expect, it } from 'vitest'
import { coverageIssues, mistakeLines, parsePaper, type PaperQuestion } from './paper'

function question(kind: PaperQuestion['kind'], index: number): PaperQuestion {
  return {
    id: `${kind}-${index}`,
    kind,
    level: 'N5',
    focus: `${kind}点`,
    prompt: `${kind} 的题干`,
    speak: kind === 'listen' ? 'みず' : undefined,
    choices: [0, 1, 2, 3].map((choice) => ({
      text: `${kind}-${choice}`,
      speak: kind === 'audio' ? `よみ${choice}` : undefined,
      explain: `${kind} 选项 ${choice} 的解析`,
    })),
    answer: 0,
  }
}

function examRaw(): string {
  const kinds = ['audio', 'kana', 'zh', 'listen', 'grammar', 'cloze', 'reading', 'kanji', 'kana', 'audio'] as const
  return JSON.stringify({ mode: 'exam', level: 'N5', questions: kinds.map((kind, index) => question(kind, index)) })
}

describe('paper', () => {
  it('accepts an exam that covers the required kinds', () => {
    const parsed = parsePaper(examRaw(), { mode: 'exam', level: 'N5' })
    expect(parsed.ok).toBe(true)
  })

  it('rejects an audio question without something to play', () => {
    const broken = question('audio', 1)
    broken.choices[0].speak = ' '
    const raw = JSON.stringify({ mode: 'quiz', level: 'N5', questions: [broken, question('kana', 2), question('audio', 3), question('grammar', 4), question('listen', 5)] })
    expect(parsePaper(raw, { mode: 'quiz', level: 'N5' }).ok).toBe(false)
  })

  it('rejects a quiz that is only Chinese choices', () => {
    const raw = JSON.stringify({ mode: 'quiz', level: 'N5', questions: [0, 1, 2, 3, 4].map((index) => question('zh', index)) })
    const parsed = parsePaper(raw, { mode: 'quiz', level: 'N5' })
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.error).toContain('汉语')
  })

  it('lists missing exam kinds', () => {
    expect(coverageIssues([question('kana', 1)], 'exam').join(' ')).toContain('短句理解')
  })

  it('keeps the newest mistakes first', () => {
    const lines = mistakeLines([
      { correct: false, prompt: '旧题', answer: 'あ', createdAt: 1 },
      { correct: true, prompt: '对题', answer: 'い', createdAt: 3 },
      { correct: false, prompt: '新题', answer: 'う', createdAt: 2 },
    ])
    expect(lines[0]).toContain('新题')
    expect(lines).toHaveLength(2)
  })
})
