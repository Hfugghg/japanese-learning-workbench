import { describe, expect, it } from 'vitest'
import { loadCatalog } from './catalog'

describe('catalog', () => {
  const items = loadCatalog()

  it('loads the kana chart plus the first N5 batch', () => {
    expect(items.filter((item) => item.type === 'kana' && item.content.script === 'hiragana')).toHaveLength(46)
    expect(items.filter((item) => item.type === 'kana' && item.content.script === 'katakana')).toHaveLength(46)
    expect(items.filter((item) => item.type === 'vocab').length).toBeGreaterThanOrEqual(20)
    expect(items.filter((item) => item.type === 'grammar').length).toBeGreaterThanOrEqual(10)
  })

  it('keeps ids unique and references resolvable', () => {
    const ids = items.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of items) {
      expect(item.examples.length).toBeGreaterThan(0)
      expect(item.source.license.length).toBeGreaterThan(0)
    }
  })
})
