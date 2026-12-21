import type { KnowledgeItem } from '../curriculum/schema'

export interface Question {
  itemId: string
  prompt: string
  choices: string[]
  answer: string
  explain: string
  emphasis: 'jp' | 'text'
}

export type MixedKind = 'audio' | 'kana' | 'zh'

export interface MixedChoice {
  key: string
  text: string
  speak: string
  explain: string
}

export interface MixedQuestion {
  itemId: string
  prompt: string
  kind: MixedKind
  choices: MixedChoice[]
  answerKey: string
}

export function mixedKind(roll: number): MixedKind {
  if (roll < 0.45) return 'audio'
  if (roll < 0.85) return 'kana'
  return 'zh'
}

export function buildMixedQuestion(
  pool: readonly KnowledgeItem[],
  rng: () => number = Math.random,
  focus?: KnowledgeItem,
): MixedQuestion | null {
  const vocab = pool.filter((item) => item.type === 'vocab' && item.content.reading && item.content.meaning)
  if (vocab.length < 4) return null
  const kind = mixedKind(rng())
  const preferred = focus && vocab.some((item) => item.id === focus.id) ? focus : undefined
  const answer = preferred ?? vocab[Math.floor(rng() * vocab.length)]
  if (!answer) return null
  const asked = answer.content.meaning ?? answer.title
  const answerLabel = kind === 'zh' ? asked : (answer.content.reading ?? answer.title)
  const used = new Set<string>([answerLabel])
  const distractors: KnowledgeItem[] = []
  for (const item of shuffle(
    vocab.filter((item) => item.id !== answer.id),
    rng,
  )) {
    const label = kind === 'zh' ? (item.content.meaning ?? item.title) : (item.content.reading ?? item.title)
    if (used.has(label)) continue
    used.add(label)
    distractors.push(item)
    if (distractors.length === 3) break
  }
  if (distractors.length < 3) return null
  const choices = shuffle([answer, ...distractors], rng).map((item) => ({
    key: item.id,
    text: kind === 'zh' ? (item.content.meaning ?? item.title) : (item.content.reading ?? item.title),
    speak: item.content.reading ?? item.title,
    explain: optionExplain(item, item.id === answer.id, asked),
  }))
  return {
    itemId: answer.id,
    prompt: promptFor(kind, answer, asked),
    kind,
    choices,
    answerKey: answer.id,
  }
}

function promptFor(kind: MixedKind, item: KnowledgeItem, asked: string): string {
  if (kind === 'audio') return `「${asked}」是哪一个读音？点播放听四个选项，再选择。`
  if (kind === 'kana') return `「${asked}」的假名是哪一个？`
  return `「${item.title}」是什么意思？`
}

function optionExplain(item: KnowledgeItem, correct: boolean, asked: string): string {
  const reading = item.content.reading ?? item.title
  const meaning = item.content.meaning ?? item.content.summary
  const verdict = correct ? `这就是要找的「${asked}」。` : `这不是要找的「${asked}」。`
  const example = item.examples[0]
  const sample = example ? `例：${example.jp} ${example.zh}` : ''
  return [`「${item.title}」读 ${reading}，意思是「${meaning}」。`, verdict, item.content.summary, sample].filter(Boolean).join('')
}

export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const current = arr[i]
    arr[i] = arr[j]
    arr[j] = current
  }
  return arr
}

function pickDistractors(candidates: string[], answer: string, rng: () => number, count = 3): string[] {
  const unique = [...new Set(candidates.filter((item) => item && item !== answer))]
  return shuffle(unique, rng).slice(0, count)
}

function explain(item: KnowledgeItem): string {
  const parts = [item.content.explanation ?? item.content.summary]
  if (item.content.reading && item.type !== 'kana') parts.push(`读音：${item.content.reading}`)
  const example = item.examples[0]
  if (example) parts.push(`例：${example.jp}　${example.zh}`)
  if (item.content.notes) parts.push(item.content.notes)
  return parts.join('\n')
}

export function buildQuestion(
  item: KnowledgeItem,
  pool: readonly KnowledgeItem[],
  rng: () => number = Math.random,
): Question {
  if (item.type === 'kana') {
    const script = item.content.script === 'katakana' ? 'katakana' : 'hiragana'
    const scriptLabel = script === 'katakana' ? '片假名' : '平假名'
    const answer = item.title
    const distractors = pickDistractors(
      pool.filter((entry) => entry.type === 'kana' && entry.content.script === script).map((entry) => entry.title),
      answer,
      rng,
    )
    return {
      itemId: item.id,
      prompt: `罗马音「${item.content.romaji ?? ''}」对应的${scriptLabel}是哪一个？`,
      choices: shuffle([answer, ...distractors], rng),
      answer,
      explain: explain(item),
      emphasis: 'jp',
    }
  }

  if (item.type === 'vocab') {
    const answer = item.title
    const distractors = pickDistractors(
      pool.filter((entry) => entry.type === 'vocab').map((entry) => entry.title),
      answer,
      rng,
    )
    return {
      itemId: item.id,
      prompt: `「${item.content.meaning ?? item.content.summary}」对应的日语词是？`,
      choices: shuffle([answer, ...distractors], rng),
      answer,
      explain: explain(item),
      emphasis: 'jp',
    }
  }

  const answer = item.content.meaning ?? item.title
  const distractors = pickDistractors(
    pool.filter((entry) => entry.type === 'grammar').map((entry) => entry.content.meaning ?? entry.title),
    answer,
    rng,
  )
  return {
    itemId: item.id,
    prompt: `语法「${item.title}」最核心的作用是？`,
    choices: shuffle([answer, ...distractors], rng),
    answer,
    explain: explain(item),
    emphasis: 'text',
  }
}
