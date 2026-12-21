import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PageHeader, Panel, SecondaryButton } from '../../components/ui'
import { db, logActivity } from '../../database/db'
import { fileLevel, LEVELS, loadData, type JlptLevel } from '../../sources/load'
import { meaningQuiz, speakJapanese, stripFurigana, type QuizItem } from '../../sources/text'

type Kind = 'vocab' | 'kanji' | 'grammar'
type GrammarSource = 'openjlpt' | 'hanabira'

interface Vocab {
  id: string
  word: string
  reading: string
  meanings: string[]
  pos?: string[]
  examples?: { ja: string; furigana?: string; en: string; tatoeba_id?: number }[]
}
interface Kanji {
  character: string
  strokes: number
  onyomi: string[]
  kunyomi: string[]
  meanings: string[]
  radical?: string
  words?: string[]
}
interface OjGrammar {
  id: string
  pattern: string
  meaning: string
  formation: string
  notes?: string
  examples: { ja: string; furigana?: string; en: string }[]
}
interface HanaGrammar {
  title: string
  short_explanation: string
  long_explanation: string
  formation: string
  examples: { jp: string; en: string; romaji?: string }[]
}

export function Library() {
  const [level, setLevel] = useState<JlptLevel>('N5')
  const [kind, setKind] = useState<Kind>('vocab')
  const [grammarSource, setGrammarSource] = useState<GrammarSource>('openjlpt')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(40)
  const [rows, setRows] = useState<unknown[]>([])
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(0)
  const [quiz, setQuiz] = useState<QuizItem | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setError('')
    setRows([])
    const path =
      kind === 'grammar' && grammarSource === 'hanabira'
        ? `hanabira/grammar-${fileLevel(level)}.json`
        : `openjlpt/${kind}-${fileLevel(level)}.json`
    void loadData<unknown[]>(path)
      .then((data) => {
        if (!alive) return
        setRows(data)
        setSelected(0)
        setLimit(40)
      })
      .catch(() => {
        if (alive) setError('这一份资料没有载入。')
      })
    return () => {
      alive = false
    }
  }, [level, kind, grammarSource])

  const filtered = useMemo(() => rows.filter((row) => matches(row, kind, grammarSource, query)), [rows, kind, grammarSource, query])
  const current = filtered[selected]

  function nextQuiz() {
    if (kind !== 'vocab') return
    const words = (filtered as Vocab[]).map((item) => ({ id: item.id, word: item.word, meanings: item.meanings }))
    setQuiz(meaningQuiz(words))
    setPicked(null)
  }

  async function answer(choice: string) {
    if (!quiz || picked) return
    setPicked(choice)
    const correct = choice === quiz.answer
    await db.attempts.add({
      itemId: `oj-vocab-${quiz.id}`,
      kind: 'practice',
      correct,
      prompt: quiz.prompt,
      answer: choice,
      createdAt: Date.now(),
    })
    await logActivity(correct ? '词表答对' : '词表答错', quiz.answer, `oj-vocab-${quiz.id}`)
  }

  return (
    <div>
      <PageHeader
        title="N5–N1 词表"
        lede="词汇、汉字和 OpenJLPT 语法来自 OpenJLPT。另一套语法讲解来自 Hanabira。释义保持原文英语，没有改写成中文。"
      />
      <div className="mb-3 flex flex-wrap gap-2">
        {LEVELS.map((item) => (
          <button key={item} type="button" className={chip(level === item)} onClick={() => setLevel(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={chip(kind === 'vocab')} onClick={() => setKind('vocab')}>词汇</button>
        <button type="button" className={chip(kind === 'kanji')} onClick={() => setKind('kanji')}>汉字</button>
        <button type="button" className={chip(kind === 'grammar')} onClick={() => setKind('grammar')}>语法</button>
        <input value={query} onChange={(event) => { setQuery(event.target.value); setSelected(0); setLimit(40) }} placeholder="搜索词、读音或英语释义" className="min-h-10 flex-1 rounded-md border border-line bg-card px-3 text-sm" />
      </div>
      {kind === 'grammar' ? (
        <div className="mb-3 flex gap-2">
          <button type="button" className={chip(grammarSource === 'openjlpt')} onClick={() => setGrammarSource('openjlpt')}>OpenJLPT</button>
          <button type="button" className={chip(grammarSource === 'hanabira')} onClick={() => setGrammarSource('hanabira')}>Hanabira</button>
        </div>
      ) : null}
      <p className="mb-3 text-sm text-muted">这一级 {filtered.length} 条{query ? `，全文 ${rows.length} 条` : ''}</p>
      {error ? <p className="text-sm text-warn">{error}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <ul className="max-h-[70dvh] overflow-auto rounded-lg border border-line bg-card">
          {filtered.slice(0, limit).map((row, index) => (
            <li key={rowKey(row, kind, index)}>
              <button type="button" onClick={() => setSelected(index)} className={`block w-full px-3 py-2 text-left text-sm ${index === selected ? 'bg-paper' : ''}`}>
                <span className="font-jp text-lg">{rowTitle(row, kind, grammarSource)}</span>
              </button>
            </li>
          ))}
        </ul>
        <Panel className="p-4">
          {current ? <Detail row={current} kind={kind} source={grammarSource} level={level} /> : <p className="text-sm text-muted">没有符合的条目。</p>}
        </Panel>
      </div>
      {filtered.length > limit ? (
        <button type="button" className="mt-3 text-sm text-teal" onClick={() => setLimit((value) => value + 40)}>
          再显示 40 条
        </button>
      ) : null}
      {kind === 'vocab' ? (
        <Panel className="mt-4 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">用英语释义抽查</h2>
            <SecondaryButton type="button" onClick={nextQuiz}>出一道题</SecondaryButton>
          </div>
          {quiz ? (
            <div className="mt-3">
              <p className="text-sm">{quiz.prompt}</p>
              <div className="mt-2 grid gap-2">
                {quiz.choices.map((choice) => (
                  <button key={choice} type="button" disabled={picked !== null} onClick={() => void answer(choice)} className="min-h-11 rounded-md border border-line px-3 text-left font-jp text-xl">
                    {choice}
                    {picked && choice === quiz.answer ? ' · 答案' : ''}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </Panel>
      ) : null}
      <p className="mt-4 text-xs leading-5 text-muted">
        OpenJLPT 数据集为 CC BY-SA 4.0，并包含 JMdict、KANJIDIC2、Jonathan Waller 的 JLPT 分级和 Tatoeba 例句。Hanabira 语法为 CC BY 4.0。汉字笔顺为 KanjiVG，CC BY-SA 3.0。自编讲解仍单独放在「课程」里。
      </p>
    </div>
  )
}

function Detail({ row, kind, source, level }: { row: unknown; kind: Kind; source: GrammarSource; level: JlptLevel }) {
  if (kind === 'vocab') {
    const item = row as Vocab
    return (
      <article>
        <h2 className="font-jp text-4xl">{item.word}</h2>
        <p className="mt-1 text-sm text-muted">{item.reading} · {item.pos?.join('、')}</p>
        <ul className="mt-3 list-disc pl-5 text-sm">{item.meanings.map((meaning) => <li key={meaning}>{meaning}</li>)}</ul>
        <button type="button" className="mt-3 text-sm text-teal" onClick={() => speakJapanese(item.word)}>朗读词条</button>
        <ul className="mt-4 space-y-3">
          {item.examples?.slice(0, 2).map((example) => (
            <li key={example.ja}>
              <p className="font-jp text-lg">{stripFurigana(example.furigana || example.ja)}</p>
              <p className="text-sm">{example.en}</p>
              {example.tatoeba_id ? <a className="text-xs text-teal" href={`https://tatoeba.org/en/sentences/show/${example.tatoeba_id}`}>Tatoeba #{example.tatoeba_id}</a> : null}
              <button type="button" className="ml-3 text-xs text-teal" onClick={() => speakJapanese(example.ja)}>朗读</button>
            </li>
          ))}
        </ul>
      </article>
    )
  }
  if (kind === 'kanji') {
    const item = row as Kanji
    return (
      <article>
        <h2 className="font-jp text-6xl">{item.character}</h2>
        <p className="mt-2 text-sm text-muted">{item.strokes} 画 · 部首 {item.radical}</p>
        <p className="mt-2 text-sm">音读 {item.onyomi?.join('、') || '—'} · 训读 {item.kunyomi?.join('、') || '—'}</p>
        <p className="mt-2 text-sm">{item.meanings.join('; ')}</p>
        {item.words?.length ? <p className="mt-2 font-jp text-sm">例词 {item.words.join('、')}</p> : null}
        <Link to={`/handwriting?kanji=${encodeURIComponent(item.character)}&level=${level}`} className="mt-4 inline-block text-sm text-teal">看笔顺</Link>
      </article>
    )
  }
  if (source === 'hanabira') {
    const item = row as HanaGrammar
    return (
      <article>
        <h2 className="font-jp text-3xl">{item.title}</h2>
        <p className="mt-2 text-sm">{item.short_explanation}</p>
        <p className="mt-2 text-sm leading-6">{item.long_explanation}</p>
        <p className="mt-2 text-sm text-muted">{item.formation}</p>
        <ul className="mt-3 space-y-2">{(item.examples ?? []).slice(0, 3).map((example) => <li key={example.jp}><p className="font-jp">{example.jp}</p><p className="text-sm">{example.en}</p></li>)}</ul>
      </article>
    )
  }
  const item = row as OjGrammar
  return (
    <article>
      <h2 className="font-jp text-3xl">{item.pattern}</h2>
      <p className="mt-2 text-sm">{item.meaning}</p>
      <p className="mt-2 text-sm text-muted">{item.formation}</p>
      {item.notes ? <p className="mt-2 text-sm leading-6">{item.notes}</p> : null}
      <ul className="mt-3 space-y-2">
        {(item.examples ?? []).slice(0, 3).map((example) => (
          <li key={example.ja}>
            <p className="font-jp">{stripFurigana(example.furigana || example.ja)}</p>
            <p className="text-sm">{example.en}</p>
          </li>
        ))}
      </ul>
    </article>
  )
}

function matches(row: unknown, kind: Kind, source: GrammarSource, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const blob = JSON.stringify(rowTitle(row, kind, source) + ' ' + JSON.stringify(row)).toLowerCase()
  return blob.includes(q)
}

function rowTitle(row: unknown, kind: Kind, source: GrammarSource): string {
  if (kind === 'vocab') return (row as Vocab).word
  if (kind === 'kanji') return (row as Kanji).character
  if (source === 'hanabira') return (row as HanaGrammar).title
  return (row as OjGrammar).pattern
}

function rowKey(row: unknown, kind: Kind, index: number): string {
  if (kind === 'vocab') return (row as Vocab).id
  if (kind === 'kanji') return (row as Kanji).character
  return `${index}-${rowTitle(row, kind, 'openjlpt')}`
}

function chip(active: boolean): string {
  return `min-h-10 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}
