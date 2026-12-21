export interface InkPoint {
  x: number
  y: number
  t: number
  pressure: number
}

export type InkMode = 'trace' | 'copy' | 'recall'

export function drawInk(
  canvas: HTMLCanvasElement,
  strokes: InkPoint[][],
  guide: string,
  mode: InkMode,
  reveal: boolean,
  options?: { transparent?: boolean },
) {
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
  if (!options?.transparent) {
    ctx.fillStyle = '#f7f4ee'
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = '#e3dcd0'
    ctx.lineWidth = 1
    ctx.strokeRect(12, 12, width - 24, height - 24)
    const showGuide = mode === 'trace' || mode === 'copy' || (mode === 'recall' && reveal)
    if (showGuide && guide) {
      ctx.fillStyle = mode === 'trace' ? '#8a8175' : '#1a2332'
      ctx.globalAlpha = mode === 'trace' ? 0.28 : 1
      if (mode === 'copy' || mode === 'recall') {
        ctx.font = '600 64px "Hiragino Sans", "Yu Gothic", sans-serif'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(guide, 24, 24)
        ctx.globalAlpha = 1
        ctx.fillStyle = '#6d645b'
        ctx.font = '14px sans-serif'
        ctx.fillText(mode === 'recall' ? '对照' : '临摹参考', 24, 96)
      } else {
        ctx.font = `700 ${Math.min(width, height) * 0.58}px "Hiragino Sans", "Yu Gothic", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(guide, width / 2, height / 2)
        ctx.globalAlpha = 1
      }
    } else if (mode === 'recall') {
      ctx.fillStyle = '#6d645b'
      ctx.font = '16px sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText('默写：先自己写，写完再对照。', 24, 24)
    }
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#1a2332'
  ctx.globalAlpha = 1
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i += 1) {
      const prev = stroke[i - 1]
      const point = stroke[i]
      ctx.beginPath()
      ctx.lineWidth = 1.6 + ((prev.pressure + point.pressure) / 2) * 4.2
      ctx.moveTo(prev.x, prev.y)
      ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
  }
}

export function sliceByTime(strokes: InkPoint[][], until: number): InkPoint[][] {
  const flat = strokes.flatMap((stroke, index) => stroke.map((point) => ({ ...point, index })))
  if (flat.length === 0) return []
  const start = flat[0].t
  const visible = new Map<number, InkPoint[]>()
  for (const point of flat) {
    if (point.t - start > until) break
    const list = visible.get(point.index) ?? []
    list.push({ x: point.x, y: point.y, t: point.t, pressure: point.pressure })
    visible.set(point.index, list)
  }
  return [...visible.values()]
}
