import { useEffect, useRef } from 'react'

// A distant flock above the shore. Paths and wings are drawn in the sky only.
export function Flight({ light }: { light: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = ref.current!
    const pen = surface.getContext('2d')
    if (!pen) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      last = 0,
      width = 1,
      height = 1
    let timer: number | undefined
    const birds = [
      [0, 0.58, 0.86, 0],
      [-0.06, 0.43, 0.77, 0.14],
      [-0.108, 0.72, 1, 0.26],
      [-0.164, 0.355, 0.67, 0.85],
      [-0.22, 0.48, 0.63, 0.78],
      [-0.276, 0.225, 0.76, 0.37],
    ]
    const observer = new ResizeObserver(() => {
      const ratio = Math.min(2, devicePixelRatio)
      width = surface.clientWidth
      height = surface.clientHeight
      surface.width = width * ratio
      surface.height = height * ratio
      pen.scale(ratio, ratio)
    })
    observer.observe(surface)
    const epoch = performance.now()
    const draw = (now: number) => {
      if (motion.matches || document.hidden) return
      const seconds = (now - epoch) * 0.001
      const t = (seconds % 32) / 15
      if (t > 1) {
        pen.clearRect(0, 0, width, height)
        timer = window.setTimeout(
          () => {
            frame = requestAnimationFrame(draw)
          },
          Math.max(40, (32 - (seconds % 32)) * 1000),
        )
        return
      }
      frame = requestAnimationFrame(draw)
      if (now - last < 40) return
      last = now
      pen.clearRect(0, 0, width, height)
      pen.strokeStyle = light ? '#493d31' : '#171612'
      pen.lineCap = 'round'
      for (const [phase, altitude, scale, lag] of birds) {
        const p = t * 1.19 + phase
        if (p <= 0 || p >= 1) continue
        const size = Math.min(7, Math.max(2, width * 0.012)) * scale
        const clock = seconds + lag
        const x = width * (1 - p)
        const y =
          height * (altitude + 0.088 * Math.cos(p * 6.2 + lag) + 0.06 * Math.sin(clock * 1.06)) -
          0.106 * height * p
        const glide = (Math.sin(clock * 1.51) + 1) * 0.5
        const wing = -size * (0.31 + 0.78 * Math.sin(clock * 13.5 + Math.sin(clock)) * glide)
        pen.globalAlpha = 0.65 * Math.min(1, p * 6, (1 - p) * 4) * scale
        pen.lineWidth = Math.max(0.68, size * 0.222)
        pen.beginPath()
        pen.moveTo(x - size, y + wing)
        pen.quadraticCurveTo(x - size * 0.48, y + wing * 0.92 - size * 0.26, x, y)
        pen.quadraticCurveTo(
          x + size * 0.52,
          y + wing * 0.64 - size * 0.28,
          x + size * 0.91,
          y + wing * 0.68,
        )
        pen.stroke()
      }
    }
    const resume = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      pen.clearRect(0, 0, width, height)
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(draw)
    }
    motion.addEventListener('change', resume)
    document.addEventListener('visibilitychange', resume)
    resume()
    return () => {
      document.removeEventListener('visibilitychange', resume)
      motion.removeEventListener('change', resume)
      observer.disconnect()
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [light])
  return <canvas className="flight" ref={ref} aria-hidden="true" />
}
