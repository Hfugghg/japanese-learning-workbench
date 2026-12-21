import { describe, expect, it } from 'vitest'
import { sliceByTime, type InkPoint } from './draw'

describe('sliceByTime', () => {
  it('reveals points in the order they were written', () => {
    const strokes: InkPoint[][] = [
      [
        { x: 0, y: 0, t: 100, pressure: 0.4 },
        { x: 10, y: 0, t: 180, pressure: 0.6 },
      ],
      [{ x: 4, y: 8, t: 260, pressure: 0.5 }],
    ]
    expect(sliceByTime(strokes, 0)).toHaveLength(1)
    expect(sliceByTime(strokes, 90)[0]).toHaveLength(2)
    expect(sliceByTime(strokes, 200)).toHaveLength(2)
  })
})
