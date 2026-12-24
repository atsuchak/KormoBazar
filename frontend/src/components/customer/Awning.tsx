/** Striped market awning. The same cloth hangs over the trade stalls and the request slip. */
export function Awning({ stripes, color, className = "" }: { stripes: number; color: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${stripes * 20} 36`} aria-hidden="true" className={`block w-full ${className}`}>
      {Array.from({ length: stripes }, (_, i) => (
        <path
          key={i}
          d={`M${i * 20} 0H${i * 20 + 20}V26A10 10 0 0 1 ${i * 20} 26Z`}
          fill={i % 2 ? "#ffffff" : color}
        />
      ))}
    </svg>
  );
}
