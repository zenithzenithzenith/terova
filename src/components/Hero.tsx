import { useEffect, useRef } from 'react'
import { Linkedin, Mail, Phone } from 'lucide-react'
import Reveal from './Reveal'

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO_URL ?? '/videos/hero.mp4'

const SOCIALS = [
  { Icon: Linkedin, label: 'LinkedIn', href: '#' },
  { Icon: Phone, label: 'Phone', href: '#' },
  { Icon: Mail, label: 'Email', href: '#' },
]

export default function Hero() {
  const heroRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const apply = () => {
      frame = 0
      const node = heroRef.current
      if (!node) return
      const fadeDistance = window.innerHeight * 0.6
      const opacity = Math.max(0, 1 - window.scrollY / fadeDistance)
      node.style.opacity = opacity.toFixed(4)
      node.style.pointerEvents = opacity < 0.05 ? 'none' : 'auto'
      node.style.visibility = opacity < 0.01 ? 'hidden' : 'visible'
    }
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(apply)
    }
    apply()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      ref={heroRef}
      id="top"
      className="fixed inset-0 z-0 flex flex-col bg-[#464340] px-3 py-3 sm:px-4 sm:py-4 md:px-5 md:py-5"
    >
      <div className="relative flex-1 overflow-hidden rounded-2xl">
        <video
          className="absolute inset-0 h-full w-full rounded-2xl object-cover"
          src={HERO_VIDEO}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />

        <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-8 md:p-10">
          <Reveal delay={200}>
            <h1 className="text-[2.5rem] font-normal leading-[1.05] tracking-tighter text-[#E2DBC8]/80 sm:text-6xl md:text-7xl lg:text-8xl">
              Circular systems
              <br />
              for a cleaner
              <br />
              planet
            </h1>
          </Reveal>

          <div className="flex flex-col items-center gap-5 pb-12 text-center sm:pb-14 md:pb-16">
            <Reveal delay={400}>
              <p className="max-w-xs text-sm text-[#E2DBC8]/80 sm:text-base">
                Next-Generation Portable Waste
                <br />
                Reclamation Technology
              </p>
            </Reveal>
            <Reveal delay={500}>
              <a
                href="#about"
                className="text-xs uppercase tracking-[0.2em] text-[#E2DBC8]/50 transition-colors duration-300 hover:text-[#E2DBC8]"
              >
                Start Here
              </a>
            </Reveal>
          </div>
        </div>

        {/* Bottom-left notch holding the social links */}
        <div className="absolute bottom-0 left-0">
          <div className="pointer-events-none absolute bottom-full left-0 h-5 w-5 bg-[radial-gradient(circle_at_100%_0%,transparent_20px,#464340_20px)]" />
          <div className="pointer-events-none absolute bottom-0 left-full h-5 w-5 bg-[radial-gradient(circle_at_100%_0%,transparent_20px,#464340_20px)]" />
          <div className="flex items-center gap-4 rounded-tr-[20px] bg-[#464340] px-5 py-3">
            {SOCIALS.map(({ Icon, label, href }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="text-[#E2DBC8]/60 transition-colors duration-300 hover:text-[#E2DBC8]"
              >
                <Icon size={18} strokeWidth={1.5} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
