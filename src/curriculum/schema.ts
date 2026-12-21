import { z } from 'zod'

export const exampleSchema = z.object({
  jp: z.string().min(1),
  reading: z.string().optional(),
  zh: z.string().min(1),
})

export const knowledgeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['kana', 'vocab', 'grammar']),
  title: z.string().min(1),
  level: z.enum(['intro', 'N5', 'N4', 'N3', 'N2', 'N1']),
  tags: z.array(z.string()),
  prerequisites: z.array(z.string()),
  related: z.array(z.string()),
  content: z.object({
    summary: z.string().min(1),
    reading: z.string().optional(),
    romaji: z.string().optional(),
    meaning: z.string().optional(),
    pos: z.string().optional(),
    pattern: z.string().optional(),
    explanation: z.string().optional(),
    notes: z.string().optional(),
    script: z.enum(['hiragana', 'katakana']).optional(),
  }),
  examples: z.array(exampleSchema).min(1),
  source: z.object({
    name: z.string().min(1),
    license: z.string().min(1),
  }),
  revision: z.number().int().positive(),
})

export const gojuonSchema = z.object({
  source: z.object({
    name: z.string().min(1),
    license: z.string().min(1),
  }),
  revision: z.number().int().positive(),
  rows: z
    .array(
      z.object({
        romaji: z.string().min(1),
        hira: z.string().min(1),
        kata: z.string().min(1),
        row: z.string().min(1),
        note: z.string().optional(),
      }),
    )
    .min(46),
})

export type KnowledgeItem = z.infer<typeof knowledgeSchema>
export type GojuonDoc = z.infer<typeof gojuonSchema>
