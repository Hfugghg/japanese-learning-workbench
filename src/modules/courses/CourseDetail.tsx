import { Link, useParams } from 'react-router'
import { PageHeader, Panel } from '../../components/ui'
import { findItem, getCatalog } from '../../curriculum/catalog'

export function CourseDetail() {
  const { id = '' } = useParams()
  const item = findItem(decodeURIComponent(id))
  const catalog = getCatalog()

  if (!item) {
    return (
      <div>
        <PageHeader title="没有这个知识点" />
        <Link to="/courses" className="text-sm text-teal">
          返回课程
        </Link>
      </div>
    )
  }

  const linked = (ids: string[]) => ids.map((ref) => catalog.find((entry) => entry.id === ref)).filter((entry) => entry != null)

  return (
    <div>
      <Link to="/courses" className="mb-4 inline-block text-sm text-teal">
        返回课程
      </Link>
      <p className="text-xs tracking-[0.14em] text-muted">{item.level === 'intro' ? '入门' : item.level}</p>
      <h1 className="mt-2 font-jp text-6xl leading-none">{item.title}</h1>
      <p className="mt-3 text-sm text-muted">
        {item.content.reading ?? item.content.romaji}
        {item.content.pos ? ` · ${item.content.pos}` : ''}
        {item.content.meaning ? ` · ${item.content.meaning}` : ''}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to={`/practice?item=${item.id}`} className="inline-flex min-h-11 items-center rounded-md bg-teal px-4 text-sm font-medium text-white">
          做一道练习
        </Link>
        {item.type === 'kana' ? (
          <Link to={`/handwriting?item=${item.id}`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-card px-4 text-sm font-medium">
            手写这个字
          </Link>
        ) : null}
        <Link to={`/ai?item=${item.id}`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-card px-4 text-sm font-medium">
          问 AI
        </Link>
      </div>
      <Panel className="mt-6 p-4">
        <p className="text-sm leading-7">{item.content.explanation ?? item.content.summary}</p>
        {item.content.pattern ? <p className="mt-3 font-jp text-lg">接续：{item.content.pattern}</p> : null}
        {item.content.notes ? <p className="mt-3 text-sm leading-6 text-muted">{item.content.notes}</p> : null}
      </Panel>
      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">例句</h2>
        <ul className="space-y-3">
          {item.examples.map((example) => (
            <li key={example.jp} className="rounded-lg border border-line bg-card px-4 py-3">
              <div className="font-jp text-xl">{example.jp}</div>
              {example.reading ? <div className="mt-1 text-sm text-muted">{example.reading}</div> : null}
              <div className="mt-1 text-sm">{example.zh}</div>
            </li>
          ))}
        </ul>
      </section>
      <Related title="先修" items={linked(item.prerequisites)} />
      <Related title="相关" items={linked(item.related)} />
      <p className="mt-6 text-xs text-muted">
        来源：{item.source.name} · {item.source.license} · 修订 {item.revision}
      </p>
    </div>
  )
}

function Related({ title, items }: { title: string; items: { id: string; title: string }[] }) {
  if (items.length === 0) return null
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Link key={item.id} to={`/courses/${item.id}`} className="rounded-md border border-line bg-card px-3 py-2 font-jp text-lg">
            {item.title}
          </Link>
        ))}
      </div>
    </section>
  )
}
