import { z } from 'zod'
import { extractJsonObject } from './quiz'

export const PAPER_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type PaperLevel = (typeof PAPER_LEVELS)[number]
export const PAPER_KINDS = ['audio', 'kana', 'zh', 'listen', 'grammar', 'cloze', 'reading', 'kanji'] as const
export type PaperKind = (typeof PAPER_KINDS)[number]
export type PaperMode = 'quiz' | 'exam'

const choiceSchema = z.object({
  text: z.string().min(1),
  speak: z.string().optional(),
  explain: z.string().min(1),
})

const questionSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(PAPER_KINDS),
    level: z.enum(PAPER_LEVELS),
    focus: z.string().min(1),
    prompt: z.string().min(1),
    speak: z.string().optional(),
    choices: z.array(choiceSchema).length(4),
    answer: z.coerce.number().int().min(0).max(3),
  })
  .superRefine((question, ctx) => {
    if (question.kind === 'audio' && question.choices.some((choice) => !choice.speak?.trim())) {
      ctx.addIssue({ code: 'custom', message: `${question.id} 的音频选项缺少 speak` })
    }
    if (question.kind === 'listen' && !question.speak?.trim()) {
      ctx.addIssue({ code: 'custom', message: `${question.id} 的听力题缺少 speak` })
    }
  })

export const paperSchema = z.object({
  mode: z.enum(['quiz', 'exam']),
  level: z.enum(PAPER_LEVELS),
  questions: z.array(questionSchema).min(1),
})

export type PaperQuestion = z.infer<typeof questionSchema>
export type Paper = z.infer<typeof paperSchema>

export function kindLabel(kind: PaperKind): string {
  const labels: Record<PaperKind, string> = {
    audio: '四音频选择',
    kana: '假名选择',
    zh: '汉语选择',
    listen: '听音选择',
    grammar: '语法选择',
    cloze: '完形填空',
    reading: '短句理解',
    kanji: '汉字读音',
  }
  return labels[kind]
}

export function coverageIssues(questions: PaperQuestion[], mode: PaperMode): string[] {
  const counts = new Map<PaperKind, number>()
  for (const question of questions) counts.set(question.kind, (counts.get(question.kind) ?? 0) + 1)
  const issues: string[] = []
  if ((counts.get('zh') ?? 0) > 1) issues.push('汉语选择题最多 1 道')
  if (mode === 'quiz') {
    if (questions.length !== 5) issues.push('小测必须是 5 题')
    if (!counts.get('audio')) issues.push('小测缺少四音频选择')
    if (!counts.get('kana')) issues.push('小测缺少假名选择')
    return issues
  }
  if (questions.length !== 10) issues.push('考试必须是 10 题')
  for (const kind of ['audio', 'kana', 'listen', 'grammar', 'cloze', 'reading', 'kanji'] as const) {
    if (!counts.get(kind)) issues.push(`考试缺少${kindLabel(kind)}`)
  }
  return issues
}

export function parsePaper(raw: string, expected: { mode: PaperMode; level: PaperLevel }): { ok: true; paper: Paper } | { ok: false; error: string } {
  try {
    const parsed = paperSchema.safeParse(extractJsonObject(raw))
    if (!parsed.success) return { ok: false, error: parsed.error.issues.map((issue) => issue.message).join('；') }
    const paper = parsed.data
    if (paper.mode !== expected.mode || paper.level !== expected.level) {
      return { ok: false, error: `需要 ${expected.level} 的${expected.mode === 'quiz' ? '小测' : '考试'}，模型交回了 ${paper.level} 的 ${paper.mode}` }
    }
    const issues = coverageIssues(paper.questions, expected.mode)
    if (issues.length) return { ok: false, error: issues.join('；') }
    return { ok: true, paper }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '无法解析题目' }
  }
}

export function nextLevel(level: PaperLevel): PaperLevel | null {
  const index = PAPER_LEVELS.indexOf(level)
  return PAPER_LEVELS[index + 1] ?? null
}

export function mistakeLines(attempts: { correct: boolean; prompt: string; answer: string; createdAt: number }[]): string[] {
  return [...attempts]
    .filter((attempt) => !attempt.correct)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 8)
    .map((attempt) => `${attempt.prompt}（用户选了 ${attempt.answer}）`)
}
