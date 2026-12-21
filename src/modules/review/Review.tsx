import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PageHeader, Panel, SecondaryButton } from '../../components/ui'
import { findItem } from '../../curriculum/catalog'
import type { KnowledgeItem } from '../../curriculum/schema'
import { db, logActivity } from '../../database/db'
import { formatDue, schedule, type Grade, type ReviewState } from '../../learning-engine/scheduler'

const GRADES: { id: Grade; label: string }[] = [
  { id: 'again', label: '没想起来' },
  { id: 'hard', label: '很勉强' },
  { id: 'good', label: '想起来了' },
  { id: 'easy', label: '很熟' },
]

export function Review() {
  const [queue, setQueue] = useState<ReviewState[]>([])
  const [show, setShow] = useState(false)
  const [note, setNote] = useState('')

  async function reload() {
    const now = Date.now()
    const due = (await db.reviews.toArray()).filter((review) => review.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt)
    setQueue(due)
    setShow(false)
  }

  useEffect(() => {
    void reload()
  }, [])

  const current = queue[0]
  const item = current ? findItem(current.itemId) : undefined

  async function submit(value: Grade) {
    if (!current || !item) return
    const next = schedule(current, current.itemId, value)
    await db.reviews.put(next)
    await db.attempts.add({
      itemId: current.itemId,
      kind: 'review',
      correct: value !== 'again',
      prompt: cueFor(item),
      answer: value,
      createdAt: Date.now(),
    })
    await logActivity('复习', `${item.title} · ${labelOf(value)}`, item.id)
    setNote(`下次复习：${formatDue(next.dueAt)}`)
    await reload()
  }

  return (
    <div>
      <PageHeader title="复习" lede="这里只出现已经练过、并且到了复习时间的知识点。先回忆，再看答案，最后由你判断记得怎样。" />
      {!current || !item ? (
        <Panel className="p-4">
          <p className="text-sm leading-6">现在没有到期的复习。先去做练习，答过的内容会按时间回到这里。</p>
          <Link to="/practice" className="mt-3 inline-block text-sm text-teal">
            去做练习
          </Link>
          {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}
        </Panel>
      ) : (
        <Panel className="p-4 sm:p-6">
          <p className="text-xs tracking-[0.14em] text-muted">还剩 {queue.length} 项</p>
          <p className="mt-4 text-lg leading-8">{cueFor(item)}</p>
          {show ? (
            <div className="mt-4 border-t border-line pt-4">
              <div className="font-jp text-5xl leading-none">{item.title}</div>
              <p className="mt-3 text-sm text-muted">{item.content.reading ?? item.content.romaji}</p>
              <p className="mt-3 text-sm leading-6">{item.content.explanation ?? item.content.summary}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-4">
                {GRADES.map((entry) => (
                  <SecondaryButton key={entry.id} type="button" onClick={() => void submit(entry.id)}>
                    {entry.label}
                  </SecondaryButton>
                ))}
              </div>
            </div>
          ) : (
            <SecondaryButton type="button" className="mt-5" onClick={() => setShow(true)}>
              显示答案
            </SecondaryButton>
          )}
          {note ? <p className="mt-4 text-sm text-muted">{note}</p> : null}
        </Panel>
      )}
    </div>
  )
}

function cueFor(item: KnowledgeItem): string {
  if (item.type === 'kana') {
    const script = item.content.script === 'katakana' ? '片假名' : '平假名'
    return `写出读作「${item.content.romaji}」的${script}。`
  }
  if (item.type === 'vocab') return `「${item.content.meaning ?? ''}」用日语怎么说？`
  return `回忆语法「${item.title}」的接续和作用。`
}

function labelOf(grade: Grade): string {
  return GRADES.find((item) => item.id === grade)?.label ?? grade
}
