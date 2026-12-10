import AboutSection from './components/AboutSection'
import DiceIcon from './components/DiceIcon'
import Hero from './components/Hero'
import Navbar from './components/Navbar'
import ScrollVideo from './components/ScrollVideo'

export default function App() {
  return (
    <div className="relative min-h-screen bg-[#19261D]">
      <Hero />
      <Navbar />
      <DiceIcon />

      <main className="pointer-events-none relative z-10">
        {/* Scroll room that lets the fixed hero fade out before the story begins */}
        <div className="h-[170vh]" aria-hidden />

        <AboutSection />
        <ScrollVideo />
      </main>
    </div>
  )
}
