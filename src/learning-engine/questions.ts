import type { KnowledgeItem } from '../curriculum/schema'

export interface Question {
  itemId: string
  prompt: string
  choices: string[]
  answer: string
  explain: string
  emphasis: 'jp' | 'text'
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
