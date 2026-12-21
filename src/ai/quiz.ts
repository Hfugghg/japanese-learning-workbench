import { z } from 'zod'

export const generatedQuizSchema = z
  .object({
    prompt: z.string().min(1),
    choices: z.array(z.string().min(1)).min(2).max(4),
    answer: z.string().min(1),
    explanation: z.string().min(1),
  })
  .refine((quiz) => quiz.choices.includes(quiz.answer), { message: '答案不在选项中' })

export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>

export function extractJsonObject(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const text = fenced?.[1] ?? raw
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('没有找到 JSON')
  return JSON.parse(text.slice(start, end + 1)) as unknown
}

export function parseGeneratedQuiz(raw: string): { ok: true; quiz: GeneratedQuiz } | { ok: false; error: string } {
  try {
    const parsed = generatedQuizSchema.safeParse(extractJsonObject(raw))
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues.map((issue) => issue.message).join('；') }
    }
    return { ok: true, quiz: parsed.data }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '无法解析模型输出' }
  }
}
