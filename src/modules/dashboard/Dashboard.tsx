import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PageHeader, Panel } from '../../components/ui'
import { getCatalog } from '../../curriculum/catalog'
import type { KnowledgeItem } from '../../curriculum/schema'
import { db } from '../../database/db'
import { statusLabel } from '../../database/backup'
import type { ReviewState } from '../../learning-engine/scheduler'
import { formatDue } from '../../learning-engine/scheduler'

interface ActivityView {
  id?: number
  title: string
  type: string
  createdAt: number
}

export function Dashboard() {
  const catalog = getCatalog()
  const [reviews, setReviews] = useState<ReviewState[]>([])
  const [activities, setActivities] = useState<ActivityView[]>([])

  useEffect(() => {
    let alive = true
    void (async () => {
      const [nextReviews, nextActivities] = await Promise.all([
        db.reviews.toArray(),
        db.activities.orderBy('createdAt').reverse().limit(8).toArray(),
      ])
      if (!alive) return
      setReviews(nextReviews)
      setActivities(nextActivities)
    })()
    return () => {
      alive = false
    }
  }, [])

  const now = Date.now()
  const due = reviews.filter((review) => review.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt)
  const learning = reviews.filter((review) => review.status === 'learning' || review.status === 'review').length
  const mastered = reviews.filter((review) => review.status === 'mastered').length
  const seen = new Set(reviews.map((review) => review.itemId))
  const suggestions = suggestNew(catalog, seen)

  return (
    <div>
      <PageHeader
        title="今天学什么"
        lede="先认一个自编知识点，或者打开 N5–N1 词表。记录只保存在这台浏览器里。"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="待复习" value={due.length} />
        <Stat label="学习中" value={learning} />
        <Stat label="已掌握" value={mastered} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel className="p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">建议新学</h2>
            <div className="flex gap-3">
              <Link to="/courses" className="text-sm text-teal">
                自编课程
              </Link>
              <Link to="/library" className="text-sm text-teal">
                词表
              </Link>
              <Link to="/exam" className="text-sm text-teal">
                测验
              </Link>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {suggestions.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-jp text-2xl leading-none">{item.title}</div>
                  <div className="mt-1 text-sm text-muted">
                    {item.content.reading ?? item.content.romaji} · {item.content.meaning ?? item.tags[0]}
                  </div>
                </div>
                <Link to={`/courses/${item.id}`} className="text-sm text-teal">
                  打开
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="space-y-4">
          <Panel className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">待复习</h2>
              <Link to="/review" className="text-sm text-teal">
                去复习
              </Link>
            </div>
            {due.length === 0 ? (
              <p className="text-sm leading-6 text-muted">还没有到期的项目。做完练习后，记得回来看这里。</p>
            ) : (
              <ul className="space-y-2">
                {due.slice(0, 5).map((review) => {
                  const item = catalog.find((entry) => entry.id === review.itemId)
                  return (
                    <li key={review.itemId} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-jp text-lg">{item?.title ?? review.itemId}</span>
                      <span className="text-muted">
                        {statusLabel(review.status)} · {formatDue(review.dueAt, now)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
          <Panel className="p-4">
            <h2 className="mb-3 text-sm font-semibold">最近记录</h2>
            {activities.length === 0 ? (
              <p className="text-sm leading-6 text-muted">还没有记录。从平假名「あ」开始即可。</p>
            ) : (
              <ul className="space-y-2">
                {activities.map((activity) => (
                  <li key={activity.id} className="text-sm">
                    <span className="text-muted">{activity.type}</span>
                    <span className="mx-2 text-line">/</span>
                    <span>{activity.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Panel className="px-4 py-3">
      <div className="text-xs tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums">{value}</div>
    </Panel>
  )
}

function suggestNew(catalog: KnowledgeItem[], seen: Set<string>): KnowledgeItem[] {
  const fresh = catalog.filter((item) => !seen.has(item.id))
  const hiragana = fresh.filter((item) => item.content.script === 'hiragana')
  const rest = fresh.filter((item) => item.content.script !== 'hiragana')
  return [...hiragana, ...rest].slice(0, 4)
}
