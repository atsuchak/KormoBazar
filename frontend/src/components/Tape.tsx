/** Marks of a measuring tape, every fifth one is longer. Takes the text color. */
export function Ticks({ count, className = "" }: { count: number; className?: string }) {
  return (
    <svg aria-hidden="true" stroke="currentColor" strokeWidth={1.5} className={`overflow-visible ${className}`}>
      {Array.from({ length: count + 1 }, (_, i) => {
        const at = `${(i / count) * 100}%`;
        return <line key={i} x1={at} x2={at} y1="0" y2={i % 5 === 0 ? "100%" : "55%"} />;
      })}
    </svg>
  );
}

/** What is left of something, as a tape that gets shorter. For a teal surface, with the value in text next to it. */
export function TapeBar({ share }: { share: number }) {
  return (
    <div aria-hidden="true" className="relative mt-2 overflow-hidden rounded-lg bg-white/25 text-lagoon-deep">
      <div
        className="absolute inset-0 origin-left bg-white transition-transform duration-500 ease-linear motion-reduce:transition-none"
        style={{ transform: `scaleX(${Math.min(1, share)})` }}
      />
      <div className="relative px-3 pb-4">
        <Ticks count={20} className="block h-4 w-full" />
      </div>
    </div>
  );
}
