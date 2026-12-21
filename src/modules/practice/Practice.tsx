import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader, Panel, PrimaryButton, SecondaryButton } from '../../components/ui'
import { findItem, getCatalog } from '../../curriculum/catalog'
import type { KnowledgeItem } from '../../curriculum/schema'
import { db, logActivity } from '../../database/db'
import { buildMixedQuestion, buildQuestion, type MixedQuestion, type Question } from '../../learning-engine/questions'
import { schedule } from '../../learning-engine/scheduler'
import { speakJapanese } from '../../sources/text'

const SCOPES = [
  { id: 'kana', label: '假名' },
  { id: 'vocab', label: '词汇' },
  { id: 'grammar', label: '语法' },
  { id: 'all', label: '混合' },
  { id: 'listen', label: '听辨' },
] as const

type Scope = (typeof SCOPES)[number]['id']
const LETTERS = ['A', 'B', 'C', 'D']

export function Practice() {
  const catalog = getCatalog()
  const [params] = useSearchParams()
  const focus = findItem(params.get('item') ?? '')
  const [scope, setScope] = useState<Scope>(focus?.type === 'vocab' ? 'vocab' : focus?.type === 'grammar' ? 'grammar' : 'kana')
  const [question, setQuestion] = useState<Question | null>(null)
  const [mixed, setMixed] = useState<MixedQuestion | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [usedFocus, setUsedFocus] = useState(false)

  const pool = useMemo(
    () => catalog.filter((item) => scope === 'all' || scope === 'listen' || item.type === scope || (scope === 'kana' && item.type === 'kana')),
    [catalog, scope],
  )

  useEffect(() => {
    setPicked(null)
    setUsedFocus(false)
    const focused = focus && pool.some((item) => item.id === focus.id) ? focus : undefined
    if (scope === 'listen') {
      setQuestion(null)
      setMixed(buildMixedQuestion(pool, Math.random, focused))
      return
    }
    setMixed(null)
    setQuestion(draw(pool, focused))
  }, [pool, focus, scope])

  async function record(itemId: string, correct: boolean, prompt: string, answer: string) {
    const item = findItem(itemId)
    if (!item) return
    const prev = await db.reviews.get(item.id)
    await db.reviews.put(schedule(prev, item.id, correct ? 'good' : 'again'))
    await db.attempts.add({
      itemId: item.id,
      kind: 'practice',
      correct,
      prompt,
      answer,
      createdAt: Date.now(),
    })
    await logActivity(correct ? '练习答对' : '练习答错', item.title, item.id)
  }

  function next() {
    const stick = focus && !usedFocus && pool.some((item) => item.id === focus.id)
    setUsedFocus(true)
    setPicked(null)
    if (scope === 'listen') {
      setMixed(buildMixedQuestion(pool, Math.random, stick ? focus : undefined))
      return
    }
    setQuestion(draw(pool, stick ? focus : undefined))
  }

  return (
    <div>
      <PageHeader
        title="练习"
        lede={scope === 'listen' ? '听辨题的选项多半是读音或假名，汉语选项较少。选完先看每个选项的解析，不会自动进入下一题。读音用的是这台设备的日语语音。' : '每题四个选项。答完会写入学习记录，并决定下一次复习时间。'}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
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
        <Link to="/exam" className="min-h-10 px-1 py-2 text-sm text-teal">
          小测和考试
        </Link>
      </div>
      {scope === 'listen' ? (
        mixed ? (
          <ListenCard
            question={mixed}
            picked={picked}
            onPick={async (key) => {
              if (picked) return
              setPicked(key)
              const choice = mixed.choices.find((item) => item.key === key)
              await record(mixed.itemId, key === mixed.answerKey, mixed.prompt, choice?.text || choice?.speak || key)
            }}
            onNext={next}
          />
        ) : (
          <p className="text-sm text-muted">词汇还不够四题选项，听辨先做不了。</p>
        )
      ) : question ? (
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
                  onClick={() => {
                    if (!question || picked) return
                    setPicked(choice)
                    void record(question.itemId, choice === question.answer, question.prompt, choice)
                  }}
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

function ListenCard({
  question,
  picked,
  onPick,
  onNext,
}: {
  question: MixedQuestion
  picked: string | null
  onPick: (key: string) => void
  onNext: () => void
}) {
  const correct = picked === question.answerKey
  return (
    <Panel className="p-4 sm:p-6">
      <p className="text-xs tracking-wide text-muted">{question.kind === 'audio' ? '四个音频' : question.kind === 'kana' ? '四个假名' : '四个汉语'}</p>
      <p className="mt-2 text-lg leading-8">{question.prompt}</p>
      <div className="mt-4 grid gap-3">
        {question.choices.map((choice, index) => {
          const letter = LETTERS[index] ?? String(index + 1)
          const state = !picked ? '' : choice.key === question.answerKey ? 'border-teal bg-teal/10' : choice.key === picked ? 'border-warn' : ''
          const hidden = question.kind === 'audio' && !picked
          return (
            <div key={choice.key} className={`rounded-md border border-line bg-paper p-3 ${state}`}>
              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton type="button" onClick={() => speakJapanese(choice.speak)}>
                  播放 {letter}
                </SecondaryButton>
                <button
                  type="button"
                  disabled={picked !== null}
                  onClick={() => onPick(choice.key)}
                  className={`min-h-11 flex-1 rounded-md px-3 text-left ${hidden ? 'text-base' : 'font-jp text-2xl'}`}
                >
                  {hidden ? `选项 ${letter}` : choice.text}
                </button>
              </div>
              {picked ? <p className="mt-2 text-sm leading-6 text-muted">{choice.explain}</p> : null}
            </div>
          )
        })}
      </div>
      {picked ? (
        <div className="mt-4">
          <p className={`text-sm font-medium ${correct ? 'text-teal' : 'text-warn'}`}>{correct ? '答对了。上面是每个选项的解析。' : '答错了。先看每个选项的解析，再进入下一题。'}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <PrimaryButton type="button" onClick={onNext}>
              下一题
            </PrimaryButton>
            <Link to={`/courses/${question.itemId}`} className="inline-flex min-h-11 items-center text-sm text-teal">
              看知识点
            </Link>
          </div>
        </div>
      ) : null}
    </Panel>
  )
}

function draw(pool: KnowledgeItem[], focus?: KnowledgeItem): Question | null {
  const item = focus ?? pool[Math.floor(Math.random() * pool.length)]
  if (!item) return null
  return buildQuestion(item, pool)
}
