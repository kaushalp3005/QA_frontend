const COLORS = ['#FFD700', '#FFC107', '#F5B301', '#FFE57F', '#D4A017']
const COUNT = 140
const DURATION = 2600 // ms

/**
 * A burst of golden sparkles over the whole page, once. Drawn on its own canvas
 * on <body>, not in a component, so it keeps playing across a page change. It
 * never blocks clicks, and is skipped for people who ask for reduced motion.
 */
export function goldenSparkles(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const width = window.innerWidth
  const height = window.innerHeight
  const ratio = window.devicePixelRatio || 1
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.sparkles = ''
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
  ctx.scale(ratio, ratio)
  document.body.appendChild(canvas)

  const reach = Math.min(Math.max(width, height), 1100)
  const sparkles = Array.from({ length: COUNT }, () => {
    const angle = Math.random() * Math.PI * 2
    const distance = reach * (0.1 + Math.random() * 0.5)
    return {
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance,
      size: 4 + Math.random() * 11,
      spin: (Math.random() - 0.5) * 4,
      twinkle: Math.random() * Math.PI * 2,
      delay: Math.random() * 0.2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }
  })

  const start = performance.now()
  const draw = (now: number) => {
    const elapsed = Math.max(0, now - start) / DURATION
    if (elapsed >= 1) {
      canvas.remove()
      return
    }
    ctx.clearRect(0, 0, width, height)
    for (const s of sparkles) {
      const t = (elapsed - s.delay) / (1 - s.delay)
      if (t <= 0) continue
      const out = 1 - Math.pow(1 - t, 3) // fast at first, then drifting
      const r = s.size * (0.65 + 0.35 * Math.sin(s.twinkle + t * 18))
      ctx.save()
      ctx.translate(width / 2 + s.dx * out, height * 0.45 + s.dy * out + 130 * t * t)
      ctx.rotate(s.spin * t)
      ctx.globalAlpha = Math.min(1, (1 - t) * 2)
      ctx.fillStyle = s.color
      ctx.shadowColor = '#FFC107'
      ctx.shadowBlur = 8
      // Four-pointed star
      ctx.beginPath()
      ctx.moveTo(0, -r)
      ctx.quadraticCurveTo(0, 0, r, 0)
      ctx.quadraticCurveTo(0, 0, 0, r)
      ctx.quadraticCurveTo(0, 0, -r, 0)
      ctx.quadraticCurveTo(0, 0, 0, -r)
      ctx.fill()
      ctx.restore()
    }
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}
