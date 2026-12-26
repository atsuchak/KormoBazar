/** Faint Bangla lettering behind the text of a teal banner. The banner needs `relative isolate`. */
export function Calligraphy({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      lang="bn"
      className={`pointer-events-none absolute inset-0 -z-10 select-none overflow-hidden whitespace-nowrap font-(family-name:--font-lettering) leading-none text-white ${className}`}
    >
      <span className="absolute -right-6 -top-4 -rotate-6 text-[11rem] opacity-[0.09] lg:right-[16%] lg:text-[17rem]">কর্ম</span>
      <span className="absolute -bottom-6 right-28 -rotate-6 text-[7rem] opacity-[0.07] lg:-bottom-10 lg:right-[42%] lg:text-[11rem]">কাজ</span>
      <span className="absolute -left-4 top-1/3 -rotate-6 text-[6rem] opacity-[0.05] lg:left-[4%] lg:text-[10rem]">মানুষ</span>
    </div>
  );
}
