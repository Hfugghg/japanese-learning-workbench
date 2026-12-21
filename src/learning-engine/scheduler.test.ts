import { describe, expect, it } from 'vitest'
import { initialState, schedule } from './scheduler'

const NOW = 1_700_000_000_000

describe('scheduler', () => {
  it('brings a missed item back in ten minutes', () => {
    const next = schedule(undefined, 'kana-hiragana-a', 'again', NOW)
    expect(next.status).toBe('learning')
    expect(next.lapses).toBe(1)
    expect(next.reps).toBe(0)
    expect(next.dueAt - NOW).toBe(10 * 60_000)
  })

  it('gives a longer gap to easy than to good', () => {
    const good = schedule(initialState('vocab-mizu', NOW), 'vocab-mizu', 'good', NOW)
    const easy = schedule(initialState('vocab-mizu', NOW), 'vocab-mizu', 'easy', NOW)
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays)
    expect(good.dueAt).toBeGreaterThan(NOW)
  })

  it('marks a stable item mastered only after enough successful reviews', () => {
    const base = {
      ...initialState('grammar-wa', NOW),
      ease: 2.5,
      intervalDays: 20,
      reps: 3,
      status: 'review' as const,
    }
    const next = schedule(base, 'grammar-wa', 'easy', NOW)
    expect(next.reps).toBe(4)
    expect(next.intervalDays).toBeGreaterThanOrEqual(21)
    expect(next.status).toBe('mastered')
  })

  it('does not keep mastered status after a lapse', () => {
    const known = schedule(
      { ...initialState('vocab-hon', NOW), reps: 4, intervalDays: 21, status: 'mastered' },
      'vocab-hon',
      'again',
      NOW,
    )
    expect(known.status).toBe('learning')
    expect(known.lapses).toBe(1)
  })
})
