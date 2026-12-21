import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { SecondaryButton } from '../../components/ui'
import { getCatalog } from '../../curriculum/catalog'
import { db, logActivity } from '../../database/db'
import type { InkPoint } from '../../handwriting-engine/draw'

const CELL = 112

interface CellApi {
  read: () => InkPoint[][]
  clear: () => void
}

export function CopySheet() {
  const catalog = getCatalog().filter((item) => item.type === 'kana')
  const [script, setScript] = useState<'hiragana' | 'katakana'>('hiragana')
  const groups = useMemo(() => groupRows(catalog, script), [catalog, script])
  const [rowNames, setRowNames] = useState<string[]>(['あ行'])
  const [custom, setCustom] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [cols, setCols] = useState(() => initialCols())
  const [fingerWrite, setFingerWrite] = useState(false)
  const [away, setAway] = useState(false)
  const [message, setMessage] = useState('')
  const [epoch, setEpoch] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const cells = useRef(new Map<string, CellApi>())

  const selected = groups.filter((group) => rowNames.includes(group.name))
  const lines = [
    ...selected.flatMap((group) => group.chars.map((char) => ({ key: `${script}-${group.name}-${char}`, char }))),
    ...custom.map((char, index) => ({ key: `custom-${index}-${char}`, char })),
  ]

  function toggleRow(name: string) {
    setRowNames((current) => {
      const has = current.includes(name)
      if (has && current.length === 1 && custom.length === 0) return current
      return has ? current.filter((item) => item !== name) : [...current, name]
    })
  }

  function addCustom() {
    const chars = [...draft].filter((char) => char.trim())
    if (chars.length === 0) return
    setCustom((current) => [...current, ...chars])
    setDraft('')
  }

  useEffect(() => {
    const el = scroller.current
    if (!el || cols >= 48 || el.clientWidth < 40) return
    if (el.scrollWidth <= el.clientWidth + 8) setCols((count) => count + 4)
  }, [cols, lines.length])

  function onScroll() {
    const el = scroller.current
    if (!el) return
    setAway(el.scrollLeft > 24)
    if (el.scrollLeft + el.clientWidth > el.scrollWidth - CELL) {
      setCols((count) => count + 4)
    }
  }

  function backToStart() {
    scroller.current?.scrollTo({ left: 0, behavior: 'smooth' })
  }

  function pageRight() {
    const el = scroller.current
    if (!el) return
    el.scrollBy({ left: Math.max(CELL * 2, el.clientWidth - CELL), behavior: 'smooth' })
  }

  async function save() {
    const filled = [...cells.current.entries()].filter(([, cell]) => cell.read().length > 0)
    if (filled.length === 0) {
      setMessage('这些格子还是空的。')
      return
    }
    const now = Date.now()
    await db.strokes.bulkAdd(
      filled.map(([key, cell], index) => ({
        char: key.split('-').pop() ?? '',
        mode: 'sheet' as const,
        strokes: cell.read().map((stroke) => stroke.map((point) => ({ ...point }))),
        createdAt: now + index,
      })),
    )
    await logActivity('保存抄写', `${filled.length} 格`)
    setMessage(`已保存 ${filled.length} 个写过的格子。`)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={chip(script === 'hiragana')} onClick={() => setScript('hiragana')}>
          平假名
        </button>
        <button type="button" className={chip(script === 'katakana')} onClick={() => setScript('katakana')}>
          片假名
        </button>
        <button type="button" className={chip(fingerWrite)} onClick={() => setFingerWrite((value) => !value)}>
          {fingerWrite ? '手指正在书写' : '手指用来滑动'}
        </button>
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {groups.map((group) => (
          <button key={group.name} type="button" className={chip(rowNames.includes(group.name))} onClick={() => toggleRow(group.name)}>
            {group.name}
          </button>
        ))}
      </div>
      <form
        className="mb-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          addCustom()
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="再加一行，可输入汉字"
          className="min-h-11 flex-1 rounded-md border border-line bg-card px-3 text-sm"
        />
        <SecondaryButton type="submit">加入</SecondaryButton>
        {custom.length > 0 ? (
          <SecondaryButton type="button" onClick={() => setCustom([])}>
            去掉加行
          </SecondaryButton>
        ) : null}
      </form>
      <p className="mb-3 text-sm leading-6 text-muted">
        左边一列是描红。右边的空格用来抄，滑到头会继续加格子。{fingerWrite ? '现在手指会写字，换页用下面的按钮。' : '现在手指滑动，笔或鼠标写字。'}本页 {lines.length} 行。
      </p>
      <div className="relative">
        <div ref={scroller} onScroll={onScroll} className="overflow-x-auto overscroll-x-contain rounded-lg border border-line bg-paper">
          {lines.map((line) => (
            <div key={line.key} className="flex w-max border-b border-line last:border-b-0">
              <div className="sticky left-0 z-10 border-r border-line bg-[#f3efe6] shadow-[6px_0_10px_rgba(26,35,50,0.05)]">
                <WriteCell
                  key={`${line.key}-guide-${epoch}`}
                  guide={line.char}
                  fingerWrite={fingerWrite}
                  onReady={(api) => cells.current.set(`${line.key}-guide`, api)}
                  onGone={() => cells.current.delete(`${line.key}-guide`)}
                />
              </div>
              {Array.from({ length: cols }, (_, index) => (
                <div key={`${line.key}-${index}`} className="border-r border-line last:border-r-0">
                  <WriteCell
                    key={`${line.key}-${index}-${epoch}`}
                    fingerWrite={fingerWrite}
                    onReady={(api) => cells.current.set(`${line.key}-${index}`, api)}
                    onGone={() => cells.current.delete(`${line.key}-${index}`)}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
        {away ? (
          <button
            type="button"
            onClick={backToStart}
            className="fixed bottom-4 left-1/2 z-30 min-h-11 -translate-x-1/2 rounded-full bg-ink px-4 text-sm text-paper shadow-lg"
          >
            回到最左
          </button>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <SecondaryButton type="button" onClick={backToStart}>
          回到最左
        </SecondaryButton>
        <SecondaryButton type="button" onClick={pageRight}>
          向右一屏
        </SecondaryButton>
        <SecondaryButton
          type="button"
          onClick={() => {
            setEpoch((value) => value + 1)
            setMessage('')
          }}
        >
          清空本页
        </SecondaryButton>
        <SecondaryButton type="button" onClick={() => void save()}>
          保存笔迹
        </SecondaryButton>
      </div>
      {message ? <p className="mt-3 text-sm leading-6 text-muted">{message}</p> : null}
    </div>
  )
}

function WriteCell({
  guide,
  fingerWrite,
  onReady,
  onGone,
}: {
  guide?: string
  fingerWrite: boolean
  onReady: (api: CellApi) => void
  onGone: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<InkPoint[][]>([])
  const drawingRef = useRef(false)
  const [dirty, setDirty] = useState(false)
  const readyRef = useRef(onReady)
  const goneRef = useRef(onGone)
  readyRef.current = onReady
  goneRef.current = onGone

  function paint() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(CELL * dpr)
    canvas.height = Math.round(CELL * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, CELL, CELL)
    ctx.strokeStyle = '#e4dbcf'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(CELL / 2, 8)
    ctx.lineTo(CELL / 2, CELL - 8)
    ctx.moveTo(8, CELL / 2)
    ctx.lineTo(CELL - 8, CELL / 2)
    ctx.stroke()
    if (guide) {
      ctx.fillStyle = 'rgba(26, 35, 50, 0.2)'
      ctx.font = `600 ${CELL * 0.62}px "Hiragino Sans", "Yu Gothic", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(guide, CELL / 2, CELL / 2 + 2)
      ctx.fillStyle = '#8a8175'
      ctx.font = '11px sans-serif'
      ctx.textBaseline = 'top'
      ctx.fillText('描红', 8, 6)
    }
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#1a2332'
    for (const stroke of strokesRef.current) {
      for (let i = 1; i < stroke.length; i += 1) {
        const prev = stroke[i - 1]
        const point = stroke[i]
        ctx.beginPath()
        ctx.lineWidth = 1.4 + ((prev.pressure + point.pressure) / 2) * 3.2
        ctx.moveTo(prev.x, prev.y)
        ctx.lineTo(point.x, point.y)
        ctx.stroke()
      }
    }
  }

  useEffect(() => {
    paint()
    readyRef.current({
      read: () => strokesRef.current.map((stroke) => stroke.map((point) => ({ ...point }))),
      clear: () => {
        strokesRef.current = []
        setDirty(false)
        paint()
      },
    })
    return () => goneRef.current()
  }, [guide])

  function down(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.pointerType === 'touch' && !fingerWrite) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = true
    strokesRef.current = [...strokesRef.current, [pointOf(event)]]
    paint()
  }

  function move(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return
    if (event.pointerType === 'touch' && !fingerWrite) return
    const stroke = strokesRef.current[strokesRef.current.length - 1]
    if (!stroke) return
    stroke.push(pointOf(event))
    paint()
  }

  function up() {
    if (!drawingRef.current) return
    drawingRef.current = false
    setDirty(strokesRef.current.length > 0)
  }

  return (
    <div className="relative" style={{ width: CELL, height: CELL }}>
      <canvas
        ref={canvasRef}
        style={{ width: CELL, height: CELL, touchAction: fingerWrite ? 'none' : 'pan-x pan-y' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {dirty ? (
        <button
          type="button"
          aria-label="清空此格"
          className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-paper/90 text-xs text-muted"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            strokesRef.current = []
            setDirty(false)
            paint()
          }}
        >
          ×
        </button>
      ) : null}
    </div>
  )
}

function pointOf(event: ReactPointerEvent<HTMLCanvasElement>): InkPoint {
  const rect = event.currentTarget.getBoundingClientRect()
  const scale = CELL / rect.width
  const pressure = event.pointerType === 'pen' ? event.pressure || 0.5 : event.pressure || 0.45
  return {
    x: (event.clientX - rect.left) * scale,
    y: (event.clientY - rect.top) * scale,
    t: event.timeStamp,
    pressure,
  }
}

function groupRows(catalog: ReturnType<typeof getCatalog>, script: 'hiragana' | 'katakana') {
  const items = catalog.filter((item) => item.content.script === script)
  const names: string[] = []
  for (const item of items) {
    const name = item.tags.find((tag) => tag.includes('行'))
    if (name && !names.includes(name)) names.push(name)
  }
  return names.map((name) => ({
    name,
    chars: items.filter((item) => item.tags.includes(name)).map((item) => item.title),
  }))
}

function initialCols(): number {
  if (typeof window === 'undefined') return 8
  return Math.max(8, Math.ceil(window.innerWidth / CELL))
}

function chip(active: boolean): string {
  return `min-h-10 shrink-0 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}
