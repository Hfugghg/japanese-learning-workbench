export function stripFurigana(text: string): string {
  return text.replace(/\{([^{}|]+)\|([^{}]+)\}/g, '$1')
}

export function speakJapanese(text: string) {
  if (typeof speechSynthesis === 'undefined') return
  const utterance = new SpeechSynthesisUtterance(stripFurigana(text))
  utterance.lang = 'ja-JP'
  speechSynthesis.cancel()
  speechSynthesis.speak(utterance)
}

export interface QuizItem {
  id: string
  prompt: string
  choices: string[]
  answer: string
}

export function meaningQuiz(
  words: { id: string; word: string; meanings: string[] }[],
  rng: () => number = Math.random,
): QuizItem | null {
  const usable = words.filter((word) => word.word && word.meanings[0])
  if (usable.length < 4) return null
  const index = Math.floor(rng() * usable.length)
  const answer = usable[index]
  const distractors = new Set<string>()
  let guard = 0
  while (distractors.size < 3 && guard < 40) {
    const pick = usable[Math.floor(rng() * usable.length)]
    if (pick.word !== answer.word) distractors.add(pick.word)
    guard += 1
  }
  const choices = [answer.word, ...distractors]
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const current = choices[i]
    choices[i] = choices[j]
    choices[j] = current
  }
  return {
    id: answer.id,
    prompt: answer.meanings[0],
    choices,
    answer: answer.word,
  }
}
