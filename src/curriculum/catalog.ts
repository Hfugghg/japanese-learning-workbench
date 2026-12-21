import { z } from 'zod'
import gojuonJson from '../../curriculum/gojuon.json'
import vocabJson from '../../curriculum/n5-vocab.json'
import grammarJson from '../../curriculum/n5-grammar.json'
import { gojuonSchema, knowledgeSchema, type GojuonDoc, type KnowledgeItem } from './schema'

const SOURCE = {
  name: '日语学习工作台自编五十音表',
  license: 'CC0-1.0',
} as const

export function buildKanaItems(doc: GojuonDoc): KnowledgeItem[] {
  const items: KnowledgeItem[] = []
  for (const row of doc.rows) {
    const pair = [
      { script: 'hiragana' as const, glyph: row.hira, label: '平假名' },
      { script: 'katakana' as const, glyph: row.kata, label: '片假名' },
    ]
    for (const entry of pair) {
      const id = `kana-${entry.script}-${row.romaji}`
      const other = entry.script === 'hiragana' ? `kana-katakana-${row.romaji}` : `kana-hiragana-${row.romaji}`
      items.push({
        id,
        type: 'kana',
        title: entry.glyph,
        level: 'intro',
        tags: [entry.label, row.row],
        prerequisites: entry.script === 'katakana' ? [`kana-hiragana-${row.romaji}`] : [],
        related: [other],
        content: {
          summary: `${entry.label}「${entry.glyph}」读作 ${row.romaji}。它属于${row.row}，先记住字形和读音，再放到单词里认。`,
          romaji: row.romaji,
          reading: entry.glyph,
          script: entry.script,
          notes: [row.note, '描红对照字形。笔顺对错这一版不判断。'].filter(Boolean).join(''),
        },
        examples: [
          {
            jp: `${entry.glyph}（${row.romaji}）`,
            reading: entry.glyph,
            zh: `单独书写时读 ${row.romaji}。`,
          },
        ],
        source: doc.source.name ? doc.source : SOURCE,
        revision: doc.revision,
      })
    }
  }
  return items
}

export function loadCatalog(): KnowledgeItem[] {
  const gojuon = gojuonSchema.parse(gojuonJson)
  const vocab = z.array(knowledgeSchema).parse(vocabJson)
  const grammar = z.array(knowledgeSchema).parse(grammarJson)
  const all = [...buildKanaItems(gojuon), ...vocab, ...grammar]
  const ids = new Set<string>()
  for (const item of all) {
    if (ids.has(item.id)) throw new Error(`重复的知识点 ID：${item.id}`)
    ids.add(item.id)
  }
  for (const item of all) {
    for (const ref of [...item.prerequisites, ...item.related]) {
      if (!ids.has(ref)) throw new Error(`${item.id} 引用了不存在的知识点 ${ref}`)
    }
  }
  return all
}

let cached: KnowledgeItem[] | null = null

export function getCatalog(): KnowledgeItem[] {
  if (!cached) cached = loadCatalog()
  return cached
}

export function findItem(id: string): KnowledgeItem | undefined {
  return getCatalog().find((item) => item.id === id)
}
