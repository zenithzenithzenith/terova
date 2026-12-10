const DICE_FACE = [true, false, true, false, true, false, true, false, true]

/**
 * Fixed "five" dice mark sitting in the bottom-right corner of the viewport.
 */
export default function DiceIcon() {
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-md bg-[#E2DBC8] p-[6px] sm:bottom-6 sm:right-6 sm:h-11 sm:w-11 md:h-12 md:w-12 md:p-2"
      aria-hidden
    >
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 items-center justify-items-center">
        {DICE_FACE.map((filled, index) => (
          <span
            key={index}
            className={`block h-[7px] w-[7px] rounded-full ${filled ? 'bg-[#1C261E]' : 'bg-transparent'}`}
          />
        ))}
      </div>
    </div>
  )
}
