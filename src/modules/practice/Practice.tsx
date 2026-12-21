import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader, Panel, PrimaryButton } from '../../components/ui'
import { findItem, getCatalog } from '../../curriculum/catalog'
import type { KnowledgeItem } from '../../curriculum/schema'
import { db, logActivity } from '../../database/db'
import { buildQuestion, type Question } from '../../learning-engine/questions'
import { schedule } from '../../learning-engine/scheduler'

const SCOPES = [
  { id: 'kana', label: '假名' },
  { id: 'vocab', label: '词汇' },
  { id: 'grammar', label: '语法' },
  { id: 'all', label: '混合' },
] as const

type Scope = (typeof SCOPES)[number]['id']

export function Practice() {
  const catalog = getCatalog()
  const [params] = useSearchParams()
  const focus = findItem(params.get('item') ?? '')
  const [scope, setScope] = useState<Scope>(focus?.type === 'vocab' ? 'vocab' : focus?.type === 'grammar' ? 'grammar' : 'kana')
  const [question, setQuestion] = useState<Question | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [usedFocus, setUsedFocus] = useState(false)

  const pool = useMemo(
    () => catalog.filter((item) => scope === 'all' || item.type === scope || (scope === 'kana' && item.type === 'kana')),
    [catalog, scope],
  )

  useEffect(() => {
    setPicked(null)
    setUsedFocus(false)
    setQuestion(draw(pool, focus && (scope === 'all' || focus.type === scope || (scope === 'kana' && focus.type === 'kana')) ? focus : undefined))
  }, [pool, focus, scope])

  async function choose(choice: string) {
    if (!question || picked) return
    setPicked(choice)
    const item = findItem(question.itemId)
    if (!item) return
    const correct = choice === question.answer
    const prev = await db.reviews.get(item.id)
    await db.reviews.put(schedule(prev, item.id, correct ? 'good' : 'again'))
    await db.attempts.add({
      itemId: item.id,
      kind: 'practice',
      correct,
      prompt: question.prompt,
      answer: choice,
      createdAt: Date.now(),
    })
    await logActivity(correct ? '练习答对' : '练习答错', item.title, item.id)
  }

  function next() {
    const stick = focus && !usedFocus
    setUsedFocus(true)
    setPicked(null)
    setQuestion(draw(pool, stick ? focus : undefined))
  }

  return (
    <div>
      <PageHeader title="练习" lede="每题四个选项。答完会写入学习记录，并决定下一次复习时间。" />
      <div className="mb-4 flex flex-wrap gap-2">
        {SCOPES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScope(item.id)}
            className={`min-h-10 rounded-md px-3 text-sm ${scope === item.id ? 'bg-ink text-paper' : 'border border-line bg-card'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {question ? (
        <Panel className="p-4 sm:p-6">
          <p className="text-lg leading-8">{question.prompt}</p>
          <div className="mt-4 grid gap-2">
            {question.choices.map((choice) => {
              const state = !picked ? '' : choice === question.answer ? 'border-teal bg-teal/10' : choice === picked ? 'border-warn' : ''
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => void choose(choice)}
                  className={`min-h-14 rounded-md border border-line bg-paper px-4 text-left ${question.emphasis === 'jp' ? 'font-jp text-2xl' : 'text-base'} ${state}`}
                >
                  {choice}
                </button>
              )
            })}
          </div>
          {picked ? (
            <div className="mt-4">
              <p className={`text-sm font-medium ${picked === question.answer ? 'text-teal' : 'text-warn'}`}>
                {picked === question.answer ? '答对了。' : `答案是「${question.answer}」。`}
              </p>
              <p className="mt-2 text-sm leading-6 whitespace-pre-wrap text-muted">{question.explain}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <PrimaryButton type="button" onClick={next}>
                  下一题
                </PrimaryButton>
                <Link to={`/courses/${question.itemId}`} className="inline-flex min-h-11 items-center text-sm text-teal">
                  看知识点
                </Link>
              </div>
            </div>
          ) : null}
        </Panel>
      ) : (
        <p className="text-sm text-muted">这个范围里还没有题目。</p>
      )}
    </div>
  )
}

function draw(pool: KnowledgeItem[], focus?: KnowledgeItem): Question | null {
  const item = focus && pool.some((entry) => entry.id === focus.id) ? focus : pool[Math.floor(Math.random() * pool.length)]
  if (!item) return null
  return buildQuestion(item, pool)
}
