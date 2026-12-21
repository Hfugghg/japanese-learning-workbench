import Dexie, { type Table } from 'dexie'
import type { ReviewState } from '../learning-engine/scheduler'
import {
  parseBackup,
  serializeBackup,
  type ActivityInput,
  type AttemptInput,
  type BackupData,
  type StrokeInput,
} from './backup'
import type { PaperLevel } from '../ai/paper'
import type { ProviderId } from '../ai/providers'

export interface SettingsRecord {
  id: 'app'
  provider: ProviderId
  baseUrl: string
  model: string
  apiKey: string
}

export interface AttemptRecord extends AttemptInput {
  id?: number
}

export interface ActivityRecord extends ActivityInput {
  id?: number
}

export interface StrokeRecord extends StrokeInput {
  id?: number
}

export interface ProgressRecord {
  id: 'learner'
  level: PaperLevel
  updatedAt: number
}

class JLDB extends Dexie {
  settings!: Table<SettingsRecord, string>
  reviews!: Table<ReviewState, string>
  attempts!: Table<AttemptRecord, number>
  activities!: Table<ActivityRecord, number>
  strokes!: Table<StrokeRecord, number>
  progress!: Table<ProgressRecord, string>

  constructor() {
    super('jlwb')
    this.version(1).stores({
      settings: 'id',
      reviews: 'itemId, dueAt, status',
      attempts: '++id, itemId, createdAt',
      activities: '++id, createdAt',
      strokes: '++id, char, createdAt',
    })
    this.version(2).stores({
      progress: 'id',
    })
  }
}

export const db = new JLDB()

export const defaultSettings: SettingsRecord = {
  id: 'app',
  provider: 'ollama',
  baseUrl: 'http://127.0.0.1:11434',
  model: '',
  apiKey: '',
}

export async function getSettings(): Promise<SettingsRecord> {
  return (await db.settings.get('app')) ?? defaultSettings
}

export async function saveSettings(settings: SettingsRecord): Promise<void> {
  await db.settings.put({ ...settings, id: 'app' })
}

export async function getProgress(): Promise<ProgressRecord> {
  return (await db.progress.get('learner')) ?? { id: 'learner', level: 'N5', updatedAt: Date.now() }
}

export async function saveProgress(level: PaperLevel): Promise<void> {
  await db.progress.put({ id: 'learner', level, updatedAt: Date.now() })
}

export async function logActivity(type: string, title: string, itemId?: string): Promise<void> {
  await db.activities.add({ type, title, itemId, createdAt: Date.now() })
}

export async function exportBackup(): Promise<BackupData> {
  const [reviews, attempts, activities, strokes] = await Promise.all([
    db.reviews.toArray(),
    db.attempts.toArray(),
    db.activities.toArray(),
    db.strokes.toArray(),
  ])
  return serializeBackup({
    reviews,
    attempts: attempts.map(({ itemId, kind, correct, prompt, answer, createdAt }) => ({
      itemId,
      kind,
      correct,
      prompt,
      answer,
      createdAt,
    })),
    activities: activities.map(({ type, title, itemId, createdAt }) => ({ type, title, itemId, createdAt })),
    strokes: strokes.map(({ char, itemId, mode, strokes: points, createdAt }) => ({
      char,
      itemId,
      mode,
      strokes: points,
      createdAt,
    })),
  })
}

export async function importBackup(raw: unknown): Promise<BackupData> {
  const data = parseBackup(raw)
  await db.transaction('rw', db.reviews, db.attempts, db.activities, db.strokes, async () => {
    await Promise.all([db.reviews.clear(), db.attempts.clear(), db.activities.clear(), db.strokes.clear()])
    await db.reviews.bulkAdd(data.reviews)
    await db.attempts.bulkAdd(data.attempts)
    await db.activities.bulkAdd(data.activities)
    await db.strokes.bulkAdd(data.strokes)
  })
  return data
}
