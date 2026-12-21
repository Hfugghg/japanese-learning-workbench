export type Grade = 'again' | 'hard' | 'good' | 'easy'
export type Mastery = 'new' | 'learning' | 'review' | 'mastered'

export interface ReviewState {
  itemId: string
  ease: number
  intervalDays: number
  reps: number
  lapses: number
  dueAt: number
  status: Mastery
  lastGrade?: Grade
  updatedAt: number
}

const MINUTE = 60_000
const DAY = 86_400_000

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function initialState(itemId: string, now = Date.now()): ReviewState {
  return {
    itemId,
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    dueAt: now,
    status: 'new',
    updatedAt: now,
  }
}

export function schedule(
  prev: ReviewState | undefined,
  itemId: string,
  grade: Grade,
  now = Date.now(),
): ReviewState {
  const base = prev ?? initialState(itemId, now)
  let ease = base.ease
  let intervalDays = base.intervalDays
  let reps = base.reps
  let lapses = base.lapses
  let dueAt = now
  let status: Mastery = 'learning'

  if (grade === 'again') {
    lapses += 1
    reps = 0
    ease = Math.max(1.3, ease - 0.2)
    intervalDays = 0
    dueAt = now + 10 * MINUTE
    status = 'learning'
  } else if (grade === 'hard') {
    reps += 1
    ease = Math.max(1.3, ease - 0.15)
    intervalDays = Math.max(1, intervalDays * 1.2)
    dueAt = now + intervalDays * DAY
    status = reps >= 2 ? 'review' : 'learning'
  } else if (grade === 'good') {
    reps += 1
    intervalDays = intervalDays === 0 ? 1 : intervalDays * ease
    dueAt = now + intervalDays * DAY
    status = reps >= 2 ? 'review' : 'learning'
  } else {
    reps += 1
    ease += 0.15
    intervalDays = intervalDays === 0 ? 3 : intervalDays * ease * 1.3
    dueAt = now + intervalDays * DAY
    status = 'review'
  }

  if (grade !== 'again' && reps >= 4 && intervalDays >= 21) status = 'mastered'

  return {
    itemId,
    ease: round2(ease),
    intervalDays: round2(intervalDays),
    reps,
    lapses,
    dueAt,
    status,
    lastGrade: grade,
    updatedAt: now,
  }
}

export function formatDue(ts: number, now = Date.now()): string {
  const diff = ts - now
  if (diff <= 60_000) return '马上'
  if (diff < 3_600_000) return `${Math.round(diff / MINUTE)} 分钟后`
  if (diff < DAY) return `${Math.max(1, Math.round(diff / 3_600_000))} 小时后`
  return `${Math.max(1, Math.round(diff / DAY))} 天后`
}
