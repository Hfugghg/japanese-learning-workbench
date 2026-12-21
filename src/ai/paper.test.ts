import { describe, expect, it } from 'vitest'
import { coverageIssues, mistakeLines, parsePaper, parseWritingGrade, type PaperQuestion } from './paper'

function question(kind: PaperQuestion['kind'], index: number): PaperQuestion {
  const open = kind === 'writing' || kind === 'translate'
  return {
    id: `${kind}-${index}`,
    kind,
    level: 'N5',
    focus: `${kind}点`,
    prompt: `${kind} 的题干`,
    passage: kind === 'passage' ? 'わたしはがくせいです。まいにちにほんごをべんきょうします。しゅくだいもあります。ともだちとえきであいます。' : kind === 'dialogue' ? 'A: おはよう。B: おはよう。' : undefined,
    speak: kind === 'listen' || kind === 'dialogue' ? 'おはよう' : undefined,
    choices: open
      ? []
      : [0, 1, 2, 3].map((choice) => ({
          text: `${kind}-${choice}`,
          speak: kind === 'audio' ? `よみ${choice}` : undefined,
          explain: `${kind} 选项 ${choice} 的解析`,
        })),
    answer: open ? undefined : 0,
  }
}

function examRaw(): string {
  const kinds = ['audio', 'kana', 'listen', 'dialogue', 'grammar', 'cloze', 'passage', 'passage', 'writing', 'translate', 'kanji', 'order'] as const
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
    const raw = JSON.stringify({
      mode: 'quiz',
      level: 'N5',
      questions: [broken, question('kana', 2), question('passage', 3), question('writing', 4), question('listen', 5), question('grammar', 6)],
    })
    expect(parsePaper(raw, { mode: 'quiz', level: 'N5' }).ok).toBe(false)
  })

  it('rejects a quiz without reading or writing', () => {
    const raw = JSON.stringify({ mode: 'quiz', level: 'N5', questions: [0, 1, 2, 3, 4, 5].map((index) => question('zh', index)) })
    const parsed = parsePaper(raw, { mode: 'quiz', level: 'N5' })
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.error).toContain('阅读理解')
  })

  it('lists missing exam kinds', () => {
    expect(coverageIssues([question('kana', 1)], 'exam').join(' ')).toContain('阅读理解')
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

  it('parses a writing grade', () => {
    const parsed = parseWritingGrade('{"score":72,"comment":"能看懂。","corrections":[{"original":"は","suggestion":"が","reason":"这里是主语"}],"revised":"わたしはがくせいです。"}')
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.grade.score).toBe(72)
  })
})
