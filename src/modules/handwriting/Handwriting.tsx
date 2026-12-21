import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader, Panel, SecondaryButton } from '../../components/ui'
import { getCatalog } from '../../curriculum/catalog'
import { db, logActivity } from '../../database/db'
import { drawInk, sliceByTime, type InkMode, type InkPoint } from '../../handwriting-engine/draw'
import { CopySheet } from './CopySheet'

interface SavedStroke {
  id?: number
  createdAt: number
  strokes: InkPoint[][]
  mode: InkMode | 'sheet'
}

export function Handwriting() {
  const catalog = getCatalog().filter((item) => item.type === 'kana')
  const [params] = useSearchParams()
  const requested = params.get('item')
  const initial = catalog.find((item) => item.id === requested) ?? catalog[0]
  const [itemId, setItemId] = useState(initial?.id ?? '')
  const [mode, setMode] = useState<InkMode>('trace')
  const [sheet, setSheet] = useState(false)
  const [reveal, setReveal] = useState(false)
  const [saved, setSaved] = useState<SavedStroke[]>([])
  const [message, setMessage] = useState('')
  const [playing, setPlaying] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<InkPoint[][]>([])
  const redoRef = useRef<InkPoint[][]>([])
  const drawingRef = useRef(false)
  const playRef = useRef(0)
  const [tick, setTick] = useState(0)

  const item = catalog.find((entry) => entry.id === itemId) ?? catalog[0]
  const row = item?.tags.find((tag) => tag.endsWith('行') || tag.includes('行')) ?? 'あ行'
  const script = item?.content.script ?? 'hiragana'
  const rowItems = catalog.filter((entry) => entry.content.script === script && entry.tags.includes(row))

  function redraw(strokes = strokesRef.current) {
    const canvas = canvasRef.current
    if (!canvas) return
    drawInk(canvas, strokes, item?.title ?? '', mode, reveal)
  }

  useEffect(() => {
    strokesRef.current = []
    redoRef.current = []
    drawingRef.current = false
    setReveal(false)
    setTick((value) => value + 1)
  }, [itemId])

  useEffect(() => {
    if (!canvasRef.current || playing || sheet) return
    redraw()
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || sheet) return
    const observer = new ResizeObserver(() => {
      if (!playing) redraw()
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  })

  useEffect(() => {
    let alive = true
    void db.strokes
      .where('char')
      .equals(item?.title ?? '')
      .toArray()
      .then((rows) => {
        if (!alive) return
        setSaved(
          [...rows]
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 8)
            .map((entry) => ({
              ...entry,
              strokes: entry.strokes.map((stroke) => stroke.map((point) => ({ ...point, pressure: point.pressure ?? 0.5 }))),
            })),
        )
      })
    return () => {
      alive = false
    }
  }, [item?.title, tick])

  useEffect(() => () => cancelAnimationFrame(playRef.current), [])

  function bump() {
    setTick((value) => value + 1)
  }

  function undo() {
    const stroke = strokesRef.current.pop()
    if (!stroke) return
    redoRef.current.push(stroke)
    bump()
  }

  function redo() {
    const stroke = redoRef.current.pop()
    if (!stroke) return
    strokesRef.current.push(stroke)
    bump()
  }

  function clear() {
    strokesRef.current = []
    redoRef.current = []
    setMessage('')
    bump()
  }

  function play() {
    const source = strokesRef.current.map((stroke) => stroke.map((point) => ({ ...point })))
    const flat = source.flat()
    if (flat.length < 2) {
      setMessage('先写一笔，再回放。')
      return
    }
    const duration = Math.max(400, flat[flat.length - 1].t - flat[0].t)
    const started = performance.now()
    setPlaying(true)
    const frame = (now: number) => {
      const elapsed = now - started
      const canvas = canvasRef.current
      if (!canvas) return
      drawInk(canvas, sliceByTime(source, elapsed), item?.title ?? '', mode, reveal)
      if (elapsed < duration) playRef.current = requestAnimationFrame(frame)
      else {
        strokesRef.current = source
        setPlaying(false)
        bump()
      }
    }
    playRef.current = requestAnimationFrame(frame)
  }

  async function save() {
    if (!item || strokesRef.current.length === 0) {
      setMessage('还没有笔迹。')
      return
    }
    await db.strokes.add({
      char: item.title,
      itemId: item.id,
      mode,
      strokes: strokesRef.current.map((stroke) => stroke.map((point) => ({ ...point }))),
      createdAt: Date.now(),
    })
    await logActivity('保存笔迹', item.title, item.id)
    setMessage('已保存在这台浏览器里。回放的是你自己的笔迹，不是标准笔顺。')
    bump()
  }

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (playing) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = true
    redoRef.current = []
    strokesRef.current = [...strokesRef.current, [locate(event)]]
    redraw()
  }

  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || playing) return
    const stroke = strokesRef.current[strokesRef.current.length - 1]
    if (!stroke) return
    stroke.push(locate(event))
    redraw()
  }

  function pointerUp() {
    drawingRef.current = false
  }

  function setScript(next: 'hiragana' | 'katakana') {
    const same = catalog.find((entry) => entry.content.script === next && entry.content.romaji === item?.content.romaji)
    if (same) setItemId(same.id)
  }

  return (
    <div>
      <PageHeader
        title="手写"
        lede={sheet ? '左边描，右边抄。一页可以排多行，空格向右一直加。' : '描红、临摹和默写都只记录你的笔迹。笔的压力会改变粗细。这里还不能判断笔顺对不对。'}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {sheet ? null : (
          <>
            <button type="button" onClick={() => setScript('hiragana')} className={chip(script === 'hiragana')}>
              平假名
            </button>
            <button type="button" onClick={() => setScript('katakana')} className={chip(script === 'katakana')}>
              片假名
            </button>
          </>
        )}
        <button type="button" onClick={() => { setSheet(false); setMode('trace') }} className={chip(!sheet && mode === 'trace')}>
          描红
        </button>
        <button type="button" onClick={() => { setSheet(false); setMode('copy') }} className={chip(!sheet && mode === 'copy')}>
          临摹
        </button>
        <button type="button" onClick={() => { setSheet(false); setMode('recall') }} className={chip(!sheet && mode === 'recall')}>
          默写
        </button>
        <button type="button" onClick={() => setSheet(true)} className={chip(sheet)}>
          抄写
        </button>
      </div>
      {sheet ? (
        <CopySheet />
      ) : (
        <>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {rowItems.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setItemId(entry.id)}
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-md border font-jp text-2xl ${
                  entry.id === item?.id ? 'border-teal bg-teal text-white' : 'border-line bg-card'
                }`}
              >
                {entry.title}
              </button>
            ))}
          </div>
          <Panel className="p-3">
            <canvas
              ref={canvasRef}
              className="h-[420px] w-full touch-none rounded-md bg-card"
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={pointerUp}
              onPointerCancel={pointerUp}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton type="button" onClick={undo}>
                撤销
              </SecondaryButton>
              <SecondaryButton type="button" onClick={redo}>
                重做
              </SecondaryButton>
              <SecondaryButton type="button" onClick={clear}>
                清空
              </SecondaryButton>
              <SecondaryButton type="button" onClick={play}>
                回放
              </SecondaryButton>
              {mode === 'recall' ? (
                <SecondaryButton type="button" onClick={() => setReveal((value) => !value)}>
                  {reveal ? '隐藏对照' : '对照'}
                </SecondaryButton>
              ) : null}
              <SecondaryButton type="button" onClick={() => void save()}>
                保存笔迹
              </SecondaryButton>
            </div>
            {message ? <p className="mt-3 text-sm leading-6 text-muted">{message}</p> : null}
          </Panel>
          {saved.length > 0 ? (
            <section className="mt-4">
              <h2 className="mb-2 text-sm font-semibold">这个字最近保存的笔迹</h2>
              <ul className="space-y-2">
                {saved.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-muted">
                      {new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', month: 'numeric', day: 'numeric' }).format(entry.createdAt)}
                      {' · '}
                      {entry.mode === 'trace' ? '描红' : entry.mode === 'copy' ? '临摹' : entry.mode === 'sheet' ? '抄写' : '默写'}
                    </span>
                    <button
                      type="button"
                      className="text-teal"
                      onClick={() => {
                        if (entry.mode === 'sheet') return
                        strokesRef.current = entry.strokes.map((stroke) => stroke.map((point) => ({ ...point, pressure: point.pressure ?? 0.5 })))
                        setMode(entry.mode)
                        bump()
                      }}
                    >
                      {entry.mode === 'sheet' ? '抄写页的笔迹' : '放回画布'}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}

function chip(active: boolean): string {
  return `min-h-10 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}

function locate(event: PointerEvent<HTMLCanvasElement>): InkPoint {
  const rect = event.currentTarget.getBoundingClientRect()
  const pressure = event.pointerType === 'pen' ? event.pressure || 0.5 : event.pressure || 0.45
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, t: event.timeStamp, pressure }
}
