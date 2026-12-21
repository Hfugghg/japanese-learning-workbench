import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PageHeader } from '../../components/ui'
import { getCatalog } from '../../curriculum/catalog'
import type { KnowledgeItem } from '../../curriculum/schema'

const FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'hiragana', label: '平假名' },
  { id: 'katakana', label: '片假名' },
  { id: 'vocab', label: '词汇' },
  { id: 'grammar', label: '语法' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

export function Courses() {
  const catalog = getCatalog()
  const [filter, setFilter] = useState<FilterId>('hiragana')
  const [query, setQuery] = useState('')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((item) => {
      if (!matchesFilter(item, filter)) return false
      if (!q) return true
      const haystack = [
        item.title,
        item.content.reading,
        item.content.romaji,
        item.content.meaning,
        item.content.summary,
        item.tags.join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [catalog, filter, query])

  const groups = new Map<string, KnowledgeItem[]>()
  for (const item of visible) {
    const key = groupName(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }

  return (
    <div>
      <PageHeader title="课程" lede="五十音是完整的清音表。词汇和语法是原创的 N5 第一批，用来把假名放进句子。" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-10 rounded-md px-3 text-sm ${
                filter === item.id ? 'bg-ink text-paper' : 'border border-line bg-card text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索读音、汉字或释义"
          className="min-h-11 w-full rounded-md border border-line bg-card px-3 text-sm sm:w-64"
        />
      </div>
      <p className="mb-4 text-sm text-muted">
        显示 {visible.length} / {catalog.length}
      </p>
      {[...groups.entries()].map(([name, items]) => (
        <section key={name} className="mb-6">
          <h2 className="mb-2 text-xs tracking-[0.14em] text-muted">{name}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
            {items.map((item) => (
              <li key={item.id}>
                <Link to={`/courses/${item.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-paper">
                  <span className="font-jp text-2xl leading-none">{item.title}</span>
                  <span className="text-right text-sm text-muted">
                    {item.content.reading ?? item.content.romaji}
                    <span className="mx-2 text-line">/</span>
                    {item.content.meaning ?? item.tags[0]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {visible.length === 0 ? <p className="text-sm text-muted">没有符合的知识点。</p> : null}
    </div>
  )
}

function matchesFilter(item: KnowledgeItem, filter: FilterId): boolean {
  if (filter === 'all') return true
  if (filter === 'hiragana') return item.content.script === 'hiragana'
  if (filter === 'katakana') return item.content.script === 'katakana'
  return item.type === filter
}

function groupName(item: KnowledgeItem): string {
  if (item.type === 'kana') return item.tags.find((tag) => tag.endsWith('行')) ?? '假名'
  if (item.type === 'vocab') return 'N5 词汇'
  return 'N5 语法'
}
