import { z } from 'zod'
import type { Grade, Mastery, ReviewState } from '../learning-engine/scheduler'

const gradeSchema = z.enum(['again', 'hard', 'good', 'easy'])
const masterySchema = z.enum(['new', 'learning', 'review', 'mastered'])

export const reviewStateSchema = z.object({
  itemId: z.string(),
  ease: z.number(),
  intervalDays: z.number(),
  reps: z.number().int(),
  lapses: z.number().int(),
  dueAt: z.number(),
  status: masterySchema,
  lastGrade: gradeSchema.optional(),
  updatedAt: z.number(),
})

const attemptSchema = z.object({
  itemId: z.string(),
  kind: z.enum(['practice', 'review', 'quiz', 'exam']),
  correct: z.boolean(),
  prompt: z.string(),
  answer: z.string(),
  createdAt: z.number(),
})

const activitySchema = z.object({
  type: z.string(),
  title: z.string(),
  itemId: z.string().optional(),
  createdAt: z.number(),
})

const strokeSchema = z.object({
  char: z.string(),
  itemId: z.string().optional(),
  mode: z.enum(['trace', 'copy', 'recall', 'sheet']),
  strokes: z.array(z.array(z.object({ x: z.number(), y: z.number(), t: z.number(), pressure: z.number().optional() }))),
  createdAt: z.number(),
})

export const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.number(),
  reviews: z.array(reviewStateSchema),
  attempts: z.array(attemptSchema),
  activities: z.array(activitySchema),
  strokes: z.array(strokeSchema),
})

export interface AttemptInput {
  itemId: string
  kind: 'practice' | 'review' | 'quiz' | 'exam'
  correct: boolean
  prompt: string
  answer: string
  createdAt: number
}

export interface ActivityInput {
  type: string
  title: string
  itemId?: string
  createdAt: number
}

export interface StrokeInput {
  char: string
  itemId?: string
  mode: 'trace' | 'copy' | 'recall' | 'sheet'
  strokes: { x: number; y: number; t: number; pressure?: number }[][]
  createdAt: number
}

export interface BackupData {
  version: 1
  exportedAt: number
  reviews: ReviewState[]
  attempts: AttemptInput[]
  activities: ActivityInput[]
  strokes: StrokeInput[]
}

export function serializeBackup(input: Omit<BackupData, 'version' | 'exportedAt'> & { exportedAt?: number }): BackupData {
  return backupSchema.parse({
    version: 1,
    exportedAt: input.exportedAt ?? Date.now(),
    reviews: input.reviews,
    attempts: input.attempts,
    activities: input.activities,
    strokes: input.strokes,
  })
}

export function parseBackup(input: unknown): BackupData {
  return backupSchema.parse(input)
}

export function gradeIsCorrect(grade: Grade): boolean {
  return grade === 'good' || grade === 'easy'
}

export function statusLabel(status: Mastery): string {
  switch (status) {
    case 'new':
      return '未学'
    case 'learning':
      return '学习中'
    case 'review':
      return '复习中'
    case 'mastered':
      return '已掌握'
  }
}
