import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'

const TEXT =
  "Our planet's ecological balance is shifting at an unprecedented pace. Resource recovery obstacles and contamination crises have surpassed critical limits, and the pursuit of transformative green solutions has never carried more weight."

type CharProps = {
  char: string
  progress: MotionValue<number>
  start: number
  end: number
}

function Char({ char, progress, start, end }: CharProps) {
  const opacity = useTransform(progress, [start, end], [0.3, 1])
  const display = char === ' ' ? '\u00A0' : char

  return (
    <span className="relative inline-block">
      <span className="opacity-0">{display}</span>
      <motion.span className="absolute left-0 top-0" style={{ opacity }}>
        {display}
      </motion.span>
    </span>
  )
}

export default function AboutSection() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.8', 'end 0.2'],
  })

  const total = TEXT.length
  let cursor = 0

  const words = TEXT.split(' ').map((word, wordIndex) => {
    const chars = Array.from(word)
    const wordStart = cursor
    cursor += chars.length + 1 // +1 for the space that follows each word

    return (
      <span key={`${word}-${wordIndex}`} className="inline-block whitespace-nowrap">
        {chars.map((char, charIndex) => {
          const index = wordStart + charIndex
          const start = index / total
          return (
            <Char
              key={`${char}-${charIndex}`}
              char={char}
              progress={scrollYProgress}
              start={start}
              end={start + 0.005}
            />
          )
        })}
      </span>
    )
  })

  return (
    <section
      id="about"
      ref={containerRef}
      className="pointer-events-auto relative z-10 flex min-h-screen items-end bg-[#1C261E] px-5 pb-10 sm:px-8 sm:pb-14 md:px-12 md:pb-16"
    >
      <p
        aria-label={TEXT}
        className="text-2xl font-normal leading-snug tracking-tight text-[#E2DBC8] sm:text-3xl md:text-5xl md:leading-snug lg:text-6xl lg:leading-[1.15]"
      >
        <span aria-hidden>
          {words.map((word, index) => (
            <span key={index}>
              {word}
              {index < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      </p>
    </section>
  )
}
