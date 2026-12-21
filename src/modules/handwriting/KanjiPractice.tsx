import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader, Panel, SecondaryButton } from '../../components/ui'
import { fileLevel, loadData, type JlptLevel } from '../../sources/load'

export function KanjiPractice() {
  const [params] = useSearchParams()
  const level = (params.get('level') ?? 'N5').toUpperCase() as JlptLevel
  const requested = params.get('kanji') ?? ''
  const [paths, setPaths] = useState<Record<string, string[]>>({})
  const [character, setCharacter] = useState(requested)
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setError('')
    void loadData<Record<string, string[]>>(`kanjivg/${fileLevel(level)}.json`)
      .then((table) => {
        if (!alive) return
        setPaths(table)
        setCharacter((current) => (table[current] ? current : requested && table[requested] ? requested : Object.keys(table)[0] ?? ''))
      })
      .catch(() => {
        if (alive) setError('笔顺数据没有载入。')
      })
    return () => {
      alive = false
    }
  }, [level, requested])

  const strokes = paths[character] ?? []
  useEffect(() => {
    setStep(Math.max(1, strokes.length))
  }, [character, strokes.length])

  const chars = Object.keys(paths)

  return (
    <div>
      <PageHeader
        title="汉字笔顺"
        lede="灰线是还没写到的笔，深色是已经显示的笔。这是 KanjiVG 的笔顺，不是对你笔迹的评分。"
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(['N5', 'N4', 'N3', 'N2', 'N1'] as const).map((item) => (
          <Link key={item} to={`/handwriting?kanji=${encodeURIComponent(character)}&level=${item}`} className={`min-h-10 rounded-md px-3 py-2 text-sm ${item === level ? 'bg-ink text-paper' : 'border border-line bg-card'}`}>
            {item}
          </Link>
        ))}
        <Link to="/library" className="min-h-10 rounded-md px-3 py-2 text-sm text-teal">
          返回词表
        </Link>
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {chars.slice(0, 40).map((item) => (
          <button key={item} type="button" onClick={() => setCharacter(item)} className={`grid h-12 w-12 shrink-0 place-items-center rounded-md border font-jp text-2xl ${item === character ? 'border-teal bg-teal text-white' : 'border-line bg-card'}`}>
            {item}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-warn">{error}</p> : null}
      <Panel className="p-4">
        <div className="mx-auto grid h-72 w-72 place-items-center rounded-md border border-line bg-card">
          <svg viewBox="0 0 109 109" className="h-64 w-64">
            {strokes.map((d, index) => (
              <path key={`${character}-${index}`} d={d} fill="none" stroke={index < step ? '#1a2332' : '#ddd4c8'} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </svg>
        </div>
        <p className="mt-3 text-sm text-muted">第 {Math.min(step, strokes.length) || 0} / {strokes.length} 笔</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <SecondaryButton type="button" onClick={() => setStep(1)}>
            第一笔
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setStep((value) => Math.max(1, value - 1))}>
            上一笔
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setStep((value) => Math.min(strokes.length, value + 1))}>
            下一笔
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setStep(strokes.length)}>
            全部
          </SecondaryButton>
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">
          笔顺来自 KanjiVG，© Ulrich Apel，CC BY-SA 3.0。只收录了 OpenJLPT 词表里的汉字。
        </p>
      </Panel>
    </div>
  )
}
