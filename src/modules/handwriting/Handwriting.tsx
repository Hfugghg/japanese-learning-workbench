import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader, Panel, SecondaryButton } from '../../components/ui'
import { getCatalog } from '../../curriculum/catalog'
import { db, logActivity } from '../../database/db'

interface Point {
  x: number
  y: number
  t: number
}

type Mode = 'trace' | 'copy'

interface SavedStroke {
  id?: number
  createdAt: number
  strokes: Point[][]
  mode: Mode
}

export function Handwriting() {
  const catalog = getCatalog().filter((item) => item.type === 'kana')
  const [params] = useSearchParams()
  const requested = params.get('item')
  const initial = catalog.find((item) => item.id === requested) ?? catalog[0]
  const [itemId, setItemId] = useState(initial?.id ?? '')
  const [mode, setMode] = useState<Mode>('trace')
  const [saved, setSaved] = useState<SavedStroke[]>([])
  const [message, setMessage] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<Point[][]>([])
  const drawingRef = useRef(false)
  const [tick, setTick] = useState(0)

  const item = catalog.find((entry) => entry.id === itemId) ?? catalog[0]
  const row = item?.tags.find((tag) => tag.endsWith('行')) ?? 'あ行'
  const script = item?.content.script ?? 'hiragana'
  const rowItems = catalog.filter((entry) => entry.content.script === script && entry.tags.includes(row))

  useEffect(() => {
    strokesRef.current = []
    drawingRef.current = false
    setTick((value) => value + 1)
  }, [itemId])

  useEffect(() => {
    draw(canvasRef.current, strokesRef.current, item?.title ?? '', mode)
  }, [tick, item?.title, mode])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => draw(canvas, strokesRef.current, item?.title ?? '', mode))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [item?.title, mode])

  useEffect(() => {
    let alive = true
    void db.strokes
      .where('char')
      .equals(item?.title ?? '')
      .toArray()
      .then((rows) => {
        if (!alive) return
        const newest = [...rows].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8)
        setSaved(newest)
      })
    return () => {
      alive = false
    }
  }, [item?.title, tick])

  function undo() {
    strokesRef.current = strokesRef.current.slice(0, -1)
    setTick((value) => value + 1)
  }

  function clear() {
    strokesRef.current = []
    setMessage('')
    setTick((value) => value + 1)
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
    setMessage('已保存在这台浏览器里。')
    setTick((value) => value + 1)
  }

  function replay(entry: SavedStroke) {
    strokesRef.current = entry.strokes.map((stroke) => stroke.map((point) => ({ ...point })))
    setMode(entry.mode)
    setTick((value) => value + 1)
  }

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = true
    strokesRef.current = [...strokesRef.current, [locate(event)]]
    draw(canvasRef.current, strokesRef.current, item?.title ?? '', mode)
  }

  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return
    const stroke = strokesRef.current[strokesRef.current.length - 1]
    if (!stroke) return
    stroke.push(locate(event))
    draw(canvasRef.current, strokesRef.current, item?.title ?? '', mode)
  }

  function pointerUp() {
    drawingRef.current = false
  }

  return (
    <div>
      <PageHeader title="手写" lede="描红对照浅色字形，临摹只在角落留一个参考。这里不判断写得对不对，只把笔迹留下来。" />
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setScript('hiragana')} className={chip(script === 'hiragana')}>
          平假名
        </button>
        <button type="button" onClick={() => setScript('katakana')} className={chip(script === 'katakana')}>
          片假名
        </button>
        <button type="button" onClick={() => setMode('trace')} className={chip(mode === 'trace')}>
          描红
        </button>
        <button type="button" onClick={() => setMode('copy')} className={chip(mode === 'copy')}>
          临摹
        </button>
      </div>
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
          <SecondaryButton type="button" onClick={clear}>
            清空
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => void save()}>
            保存笔迹
          </SecondaryButton>
        </div>
        {message ? <p className="mt-3 text-sm text-muted">{message}</p> : null}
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
                  {entry.mode === 'trace' ? '描红' : '临摹'}
                </span>
                <button type="button" className="text-teal" onClick={() => replay(entry)}>
                  放回画布
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )

  function setScript(next: 'hiragana' | 'katakana') {
    const same = catalog.find((entry) => entry.content.script === next && entry.content.romaji === item?.content.romaji)
    if (same) setItemId(same.id)
  }
}

function chip(active: boolean): string {
  return `min-h-10 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}

function locate(event: PointerEvent<HTMLCanvasElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, t: event.timeStamp }
}

function draw(canvas: HTMLCanvasElement | null, strokes: Point[][], char: string, mode: Mode) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const rect = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  const width = Math.max(1, rect.width)
  const height = Math.max(1, rect.height)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#f7f4ee'
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = '#e3dcd0'
  ctx.lineWidth = 1
  ctx.strokeRect(12, 12, width - 24, height - 24)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (mode === 'trace') {
    ctx.globalAlpha = 0.28
    ctx.fillStyle = '#8a8175'
    ctx.font = `700 ${Math.min(width, height) * 0.58}px "Hiragino Sans", "Yu Gothic", sans-serif`
    ctx.fillText(char, width / 2, height / 2)
    ctx.globalAlpha = 1
  } else {
    ctx.globalAlpha = 1
    ctx.fillStyle = '#1a2332'
    ctx.font = '600 64px "Hiragino Sans", "Yu Gothic", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(char, 24, 24)
    ctx.fillStyle = '#6d645b'
    ctx.font = '14px sans-serif'
    ctx.fillText('临摹参考', 24, 96)
  }
  ctx.strokeStyle = '#1a2332'
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of strokes) {
    if (stroke.length === 0) continue
    ctx.beginPath()
    ctx.moveTo(stroke[0].x, stroke[0].y)
    for (const point of stroke.slice(1)) ctx.lineTo(point.x, point.y)
    ctx.stroke()
  }
}
