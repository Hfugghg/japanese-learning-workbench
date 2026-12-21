import { describe, expect, it } from 'vitest'
import { parseBackup, serializeBackup } from './backup'

describe('backup', () => {
  it('round-trips learning records and rejects unknown versions', () => {
    const data = serializeBackup({
      reviews: [],
      attempts: [],
      activities: [],
      strokes: [],
      exportedAt: 10,
    })
    expect(parseBackup(data)).toEqual(data)
    expect(() => parseBackup({ ...data, version: 2 })).toThrow()
  })
})
