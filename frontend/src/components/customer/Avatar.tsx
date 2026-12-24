/** Photo of a person, or the first letter of the name. The name is always written next to it. */
export function Avatar({ name, src, className = "h-10 w-10" }: { name: string; src?: string | null; className?: string }) {
  const shape = `shrink-0 rounded-full ${className}`;
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- profile photos are data URLs
    <img src={src} alt="" className={`${shape} object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${shape} flex items-center justify-center bg-ink/8 font-medium text-ink-soft`}>
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  );
}
