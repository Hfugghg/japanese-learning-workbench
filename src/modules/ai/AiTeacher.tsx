import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PROMPT_VERSION, buildQuizPrompt, buildSystemPrompt } from '../../ai/prompts'
import { completeChat, streamChat, type ChatMessage } from '../../ai/providers'
import { parseGeneratedQuiz, type GeneratedQuiz } from '../../ai/quiz'
import { PageHeader, Panel, PrimaryButton, SecondaryButton } from '../../components/ui'
import { findItem, getCatalog } from '../../curriculum/catalog'
import { getSettings, logActivity } from '../../database/db'

interface Turn {
  role: 'user' | 'assistant'
  content: string
}

export function AiTeacher() {
  const catalog = getCatalog()
  const [params] = useSearchParams()
  const [itemId, setItemId] = useState(params.get('item') ?? '')
  const [filter, setFilter] = useState('')
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null)
  const [quizError, setQuizError] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  const options = useMemo(() => {
    const q = filter.trim()
    const matched = catalog.filter((item) => {
      if (!q) return item.type !== 'kana' || item.content.script === 'hiragana'
      return `${item.title}${item.content.reading ?? ''}${item.content.meaning ?? ''}${item.content.romaji ?? ''}`.includes(q)
    })
    return matched.slice(0, 40)
  }, [catalog, filter])

  const item = findItem(itemId)

  async function send() {
    const text = input.trim()
    if (!text || busy) return
    setError('')
    setInput('')
    const history: Turn[] = [...turns, { role: 'user', content: text }]
    setTurns([...history, { role: 'assistant', content: '' }])
    setBusy(true)
    const settings = await getSettings()
    const controller = new AbortController()
    abortRef.current = controller
    const messages = toMessages(item, history)
    try {
      await streamChat(settings, messages, (delta) => {
        setTurns((current) => {
          const next = [...current]
          const last = next[next.length - 1]
          if (!last || last.role !== 'assistant') return current
          next[next.length - 1] = { role: 'assistant', content: last.content + delta }
          return next
        })
      }, controller.signal)
      if (item) await logActivity('AI 讲解', item.title, item.id)
    } catch (caught) {
      if (!(caught instanceof DOMException && caught.name === 'AbortError')) {
        setError(caught instanceof Error ? caught.message : '请求失败')
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  async function generate() {
    if (!item || busy) return
    setQuiz(null)
    setQuizError('')
    setBusy(true)
    try {
      const settings = await getSettings()
      const raw = await completeChat(settings, [
        { role: 'system', content: buildSystemPrompt(promptItem(item)) },
        { role: 'user', content: buildQuizPrompt({ title: item.title, summary: item.content.summary }) },
      ])
      const parsed = parseGeneratedQuiz(raw)
      if (!parsed.ok) {
        setQuizError(`没有通过结构校验，未写入课程。${parsed.error}`)
        return
      }
      setQuiz(parsed.quiz)
      await logActivity('AI 出题', item.title, item.id)
    } catch (caught) {
      setQuizError(caught instanceof Error ? caught.message : '出题失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="AI 教师"
        lede="讲解和单题出题走你配置的模型。成套的小测和考试在「测验」里，会先写 JSON 再核对。生成的题目不会改课程内容。"
      />
      <Panel className="mb-4 p-4">
        <label className="block text-sm">
          围绕哪个知识点
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="筛选，例如 水、は、あ"
            className="mt-2 min-h-11 w-full rounded-md border border-line bg-paper px-3"
          />
        </label>
        <select
          value={itemId}
          onChange={(event) => setItemId(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-md border border-line bg-paper px-3 text-sm"
        >
          <option value="">不绑定知识点</option>
          {options.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.title} {entry.content.reading ?? entry.content.romaji ?? ''}
            </option>
          ))}
        </select>
        {item ? <p className="mt-3 text-sm leading-6 text-muted">{item.content.summary}</p> : null}
      </Panel>
      <div className="space-y-3">
        {turns.map((turn, index) => (
          <Panel key={`${turn.role}-${index}`} className="px-4 py-3">
            <div className="text-xs tracking-wide text-muted">{turn.role === 'user' ? '你' : '教师'}</div>
            <p className="mt-1 text-sm leading-6 whitespace-pre-wrap">{turn.content || (busy ? '…' : '')}</p>
          </Panel>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-warn">{error}</p> : null}
      <div className="mt-4 flex flex-col gap-2">
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          rows={3}
          placeholder="例如：这个助词和を怎么区分？"
          className="w-full rounded-md border border-line bg-card px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <PrimaryButton type="button" disabled={busy || input.trim() === ''} onClick={() => void send()}>
            发送
          </PrimaryButton>
          <SecondaryButton type="button" disabled={busy || !item} onClick={() => void generate()}>
            就这个知识点出一道题
          </SecondaryButton>
          {busy ? (
            <SecondaryButton
              type="button"
              onClick={() => abortRef.current?.abort()}
            >
              停止
            </SecondaryButton>
          ) : null}
        </div>
      </div>
      {quiz ? (
        <Panel className="mt-4 p-4">
          <h2 className="text-sm font-semibold">临时练习 · 未写入课程</h2>
          <p className="mt-2 text-sm leading-6">{quiz.prompt}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {quiz.choices.map((choice) => (
              <li key={choice}>{choice}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm">参考答案：{quiz.answer}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{quiz.explanation}</p>
        </Panel>
      ) : null}
      {quizError ? <p className="mt-3 text-sm text-warn">{quizError}</p> : null}
      <p className="mt-4 text-xs text-muted">提示词 {PROMPT_VERSION}。模型、地址和密钥在设置页，密钥不会进入仓库。</p>
    </div>
  )
}

function promptItem(item: NonNullable<ReturnType<typeof findItem>>) {
  return {
    title: item.title,
    summary: item.content.summary,
    examples: item.examples.map((example) => `${example.jp}（${example.zh}）`).join(' / '),
  }
}

function toMessages(item: ReturnType<typeof findItem>, turns: Turn[]): ChatMessage[] {
  return [
    { role: 'system', content: buildSystemPrompt(item ? promptItem(item) : undefined) },
    ...turns.filter((turn) => turn.content || turn.role === 'user').map((turn) => ({ role: turn.role, content: turn.content })),
  ]
}
