import { useEffect, useRef, useState } from 'react'

const VIDEO_URL = import.meta.env.VITE_SCROLL_VIDEO_URL ?? '/videos/scroll.mp4'

const MAX_FRAMES = 120
const MAX_FRAME_WIDTH = 1280
/** Frames grabbed by the first coarse pass, so scrubbing works within ~1s. */
const COARSE_STRIDE = 10

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** 0 before `a`, ramps to 1 at `b`, holds until `c`, ramps back to 0 at `d`. */
function fadeWindow(progress: number, a: number, b: number, c: number, d: number) {
  if (progress <= a) return 0
  if (progress < b) return (progress - a) / (b - a)
  if (progress <= c) return 1
  if (progress < d) return 1 - (progress - c) / (d - c)
  return 0
}

type Mode = 'extracting' | 'canvas' | 'scrub' | 'play'

export default function ScrollVideo() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const statOneRef = useRef<HTMLDivElement>(null)
  const statTwoRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('extracting')
  const modeRef = useRef<Mode>('extracting')

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let cancelled = false
    const frames: (ImageBitmap | null)[] = new Array(MAX_FRAMES).fill(null)
    let filled = 0
    let smoothed = 0
    let rafId = 0
    let lastDrawn = -1
    let lastFillAtDraw = -1
    let videoDuration = 0

    const setModeSafe = (next: Mode) => {
      modeRef.current = next
      setMode(next)
    }

    const resize = () => {
      canvas.width = Math.round(window.innerWidth * dpr)
      canvas.height = Math.round(window.innerHeight * dpr)
      lastDrawn = -1
    }

    /* ---------- frame extraction from an offscreen video ---------- */

    let capture: HTMLVideoElement | null = null

    const createCapture = () => {
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.preload = 'auto'
      // `crossOrigin` is only meaningful for real HTTP(S) sources; it makes local `file://`
      // media refuse to load, so leave it off for same-origin local files.
      if (/^https?:/i.test(VIDEO_URL)) video.crossOrigin = 'anonymous'
      video.src = VIDEO_URL
      capture = video
      return video
    }

    const waitForData = (video: HTMLVideoElement) =>
      new Promise<boolean>((resolve) => {
        let settled = false
        const finish = (ok: boolean) => {
          if (settled) return
          settled = true
          video.removeEventListener('loadeddata', onLoaded)
          video.removeEventListener('error', onError)
          resolve(ok)
        }
        const onLoaded = () => finish(true)
        const onError = () => finish(false)
        video.addEventListener('loadeddata', onLoaded)
        video.addEventListener('error', onError)

        // Very slow sources can take a while: poll instead of giving up on one timeout.
        const deadline = performance.now() + 45000
        const poll = () => {
          if (settled) return
          if (video.readyState >= 2 && video.videoWidth > 0) {
            finish(true)
          } else if (performance.now() > deadline) {
            finish(false)
          } else {
            window.setTimeout(poll, 300)
          }
        }
        video.load()
        poll()
      })

    const seekTo = (video: HTMLVideoElement, time: number) =>
      new Promise<void>((resolve) => {
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          video.removeEventListener('seeked', finish)
          resolve()
        }
        video.addEventListener('seeked', finish)
        try {
          video.currentTime = time
        } catch {
          finish()
        }
        window.setTimeout(finish, 1600)
      })

    const grabFrame = async (index: number, width: number, height: number) => {
      const video = capture
      if (!video || cancelled || frames[index]) return
      await seekTo(video, (index / (MAX_FRAMES - 1)) * Math.max(0, videoDuration - 0.08))
      if (cancelled) return
      try {
        const bitmap = await createImageBitmap(video, {
          resizeWidth: width,
          resizeHeight: height,
          resizeQuality: 'low',
        })
        if (cancelled) {
          bitmap.close()
          return
        }
        frames[index] = bitmap
        filled += 1
      } catch {
        throw new Error('bitmap-failed')
      }
    }

    const extractFrames = async () => {
      // Opened straight from disk: every file:// document is its own opaque origin, so the video
      // canvas would be tainted and `createImageBitmap` throws. Seek-scrubbing works fine there.
      if (location.protocol === 'file:') {
        setModeSafe('scrub')
        return
      }
      const video = createCapture()
      const loaded = await waitForData(video)
      if (cancelled) return
      videoDuration = video.duration
      if (!loaded || !Number.isFinite(videoDuration) || videoDuration <= 0 || video.videoWidth === 0) {
        setModeSafe(Number.isFinite(videoDuration) && videoDuration > 0 ? 'scrub' : 'play')
        return
      }

      const ratio = Math.min(1, MAX_FRAME_WIDTH / video.videoWidth)
      const width = Math.max(1, Math.round(video.videoWidth * ratio))
      const height = Math.max(1, Math.round(video.videoHeight * ratio))

      try {
        // Pass 1: a coarse ladder across the whole clip — scrubbing becomes usable almost at once.
        for (let index = 0; index < MAX_FRAMES; index += COARSE_STRIDE) {
          await grabFrame(index, width, height)
          if (filled >= 8 && modeRef.current === 'extracting') {
            lastDrawn = -1
            setModeSafe('canvas')
          }
        }
        // Pass 2: fill the gaps so the scrub is frame-accurate.
        for (let index = 0; index < MAX_FRAMES; index += 1) {
          if (!frames[index]) await grabFrame(index, width, height)
        }
      } catch {
        if (!cancelled && filled < 8) {
          setModeSafe('scrub')
        }
      }

      if (cancelled) return
      if (filled < 8) {
        setModeSafe('scrub')
        return
      }
      lastDrawn = -1
      setModeSafe('canvas')
    }

    /* ---------- rendering ---------- */

    const paint = (bitmap: ImageBitmap) => {
      const canvasWidth = canvas.width
      const canvasHeight = canvas.height
      const scale = Math.max(canvasWidth / bitmap.width, canvasHeight / bitmap.height)
      const width = bitmap.width * scale
      const height = bitmap.height * scale
      ctx.clearRect(0, 0, canvasWidth, canvasHeight)
      ctx.drawImage(bitmap, (canvasWidth - width) / 2, (canvasHeight - height) / 2, width, height)
    }

    /** Nearest already-extracted frame — during the coarse pass that may be a few percent off. */
    const drawForProgress = (progress: number) => {
      const ideal = Math.min(MAX_FRAMES - 1, Math.round(progress * (MAX_FRAMES - 1)))
      let chosen = -1
      for (let offset = 0; offset < MAX_FRAMES; offset += 1) {
        if (ideal + offset < MAX_FRAMES && frames[ideal + offset]) {
          chosen = ideal + offset
          break
        }
        if (ideal - offset >= 0 && frames[ideal - offset]) {
          chosen = ideal - offset
          break
        }
      }
      const bitmap = chosen >= 0 ? frames[chosen] : null
      if (!bitmap) return
      if (chosen === lastDrawn && lastFillAtDraw === filled) return
      paint(bitmap)
      lastDrawn = chosen
      lastFillAtDraw = filled
    }

    const getProgress = () => {
      const rect = section.getBoundingClientRect()
      const scrollable = rect.height - window.innerHeight
      if (scrollable <= 0) return 0
      return clamp01(-rect.top / scrollable)
    }

    const applyStats = (progress: number) => {
      const one = fadeWindow(progress, 0, 0.2, 0.45, 0.55)
      const two = fadeWindow(progress, 0.55, 0.63, 0.85, 1)

      if (statOneRef.current) {
        const lift = 1 - clamp01(one / 0.6)
        statOneRef.current.style.opacity = one.toFixed(3)
        statOneRef.current.style.transform = `translateY(${(lift * 2).toFixed(3)}rem)`
      }
      if (statTwoRef.current) {
        const lift = 1 - clamp01(two / 0.6)
        statTwoRef.current.style.opacity = two.toFixed(3)
        statTwoRef.current.style.transform = `translateY(${(lift * 2).toFixed(3)}rem)`
      }
    }

    const tick = () => {
      const target = getProgress()
      smoothed += (target - smoothed) * 0.1
      if (Math.abs(target - smoothed) < 0.0004) smoothed = target

      if (modeRef.current === 'canvas') {
        drawForProgress(smoothed)
      } else if (modeRef.current === 'scrub' && videoRef.current) {
        const video = videoRef.current
        if (!video.paused) video.pause()
        const total = Number.isFinite(video.duration) ? video.duration : videoDuration
        if (total > 0 && video.readyState >= 2) {
          const time = smoothed * Math.max(0, total - 0.05)
          if (Math.abs(video.currentTime - time) > 0.04) {
            video.currentTime = time
          }
        }
      }

      applyStats(smoothed)
      rafId = window.requestAnimationFrame(tick)
    }

    const onResize = () => {
      resize()
      if (modeRef.current === 'canvas') drawForProgress(smoothed)
    }

    resize()
    smoothed = getProgress()
    applyStats(smoothed)
    rafId = window.requestAnimationFrame(tick)
    window.addEventListener('resize', onResize)

    void extractFrames()

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
      capture?.pause()
      capture?.removeAttribute('src')
      capture?.load()
      for (const bitmap of frames) bitmap?.close()
      frames.fill(null)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (mode === 'canvas') video.pause()
    if (mode === 'extracting' || mode === 'play') {
      void video.play().catch(() => {})
    }
    if (mode === 'scrub') {
      // Pause regardless of readyState — otherwise autoplay can start after metadata arrives
      // and fight the scroll-driven seeks.
      video.pause()
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = 0
      }
    }
  }, [mode])

  return (
    <section ref={sectionRef} id="impact" className="pointer-events-auto relative isolate h-[400vh]">
      <div className="sticky top-0 -z-10 h-screen w-full overflow-hidden bg-[#0a0a0a]">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full transition-opacity duration-300"
          style={{ opacity: mode === 'canvas' ? 1 : 0 }}
        />

        <video
          ref={videoRef}
          src={VIDEO_URL}
          muted
          playsInline
          autoPlay
          loop={mode === 'extracting' || mode === 'play'}
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
          style={{ opacity: mode === 'canvas' ? 0 : 1 }}
        />

        <div className="absolute inset-0 bg-black/20" />

        <div
          className="absolute inset-x-0 top-0 h-40 sm:h-56 md:h-72"
          style={{ background: 'linear-gradient(to bottom, #1C261E, transparent)' }}
        />
      </div>

      <div className="pointer-events-none sticky top-0 z-10 -mt-[100vh] h-screen">
        <div
          ref={statOneRef}
          className="absolute inset-0 flex flex-col justify-end px-5 pb-16 opacity-0 will-change-transform sm:px-8 sm:pb-20 md:px-12 md:pb-24"
        >
          <h2 className="text-4xl font-normal tracking-tighter text-[#E2DBC8] sm:text-5xl md:text-7xl lg:text-8xl">
            2.01 billion
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#E2DBC8]/70 sm:mt-6 sm:text-base">
            Tons of household and commercial refuse produced every single year. Lined up in hauling
            vehicles, this debris would circle the globe{' '}
            <span className="inline-flex items-center rounded bg-[#4caf50] px-2 py-0.5 text-xs font-semibold text-[#E2DBC8] sm:text-sm">
              24 times
            </span>
          </p>
        </div>

        <div
          ref={statTwoRef}
          className="absolute inset-0 flex flex-col justify-end px-5 pb-16 opacity-0 will-change-transform sm:px-8 sm:pb-20 md:px-12 md:pb-24"
        >
          <h2 className="text-4xl font-normal tracking-tighter text-[#E2DBC8] sm:text-5xl md:text-7xl lg:text-8xl">
            under a fifth
          </h2>
          <p
            className="mt-4 max-w-lg text-sm leading-relaxed text-[#E2DBC8]/70 sm:mt-6 sm:text-base"
            style={{ transitionDelay: '100ms' }}
          >
            Of all refuse is reclaimed each year
          </p>
        </div>
      </div>
    </section>
  )
}
