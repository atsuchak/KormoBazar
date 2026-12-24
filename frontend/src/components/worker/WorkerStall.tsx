const STRIPES = 8;
const CLOTH = "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const FADE = "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/** The market stall. Online: the awning is open with a worker under it. Offline: rolled up, only the tools. */
export function WorkerStall({ open, label }: { open: boolean; label: string }) {
  return (
    <div className={`h-full transition-colors duration-500 ${open ? "bg-[#006045]" : "bg-[#24483a]"}`}>
      <svg viewBox="0 0 360 224" role="img" aria-label={label} className="mx-auto block max-h-72 w-full">
        <path d="M48 30V224M312 30V224" stroke="#8a6a3f" strokeWidth="8" />

        {/* Stool, tool bag and trowel left at the empty stall */}
        <g className={FADE} style={{ opacity: open ? 0 : 1 }}>
          <path d="M136 180H224V190H136ZM146 190L138 224M214 190L222 224" fill="#b98d54" stroke="#b98d54" strokeWidth="6" strokeLinejoin="round" />
          <path d="M186 146L200 122" stroke="#9fb0a8" strokeWidth="5" />
          <path d="M196 128L204 112" stroke="#fbbf24" strokeWidth="9" strokeLinecap="round" />
          <path d="M150 146H210L204 177H156Z" fill="#d7c39a" />
          <path d="M164 146A16 14 0 0 1 196 146" fill="none" stroke="#a88f5f" strokeWidth="4" />
        </g>

        <g className={FADE} style={{ opacity: open ? 1 : 0, transform: open ? "none" : "translateY(24px)" }}>
          <path d="M108 224C108 196 134 182 180 182S252 196 252 224Z" fill="#ffffff" />
          <path d="M170 164H190V186H170Z" fill="#a9714a" />
          <path d="M154 138H206V148A26 26 0 0 1 154 148Z" fill="#c08558" />
          <circle cx="170" cy="149" r="2.5" fill="#15261c" />
          <circle cx="190" cy="149" r="2.5" fill="#15261c" />
          <path d="M173 160Q180 165 187 160" fill="none" stroke="#15261c" strokeWidth="2.5" strokeLinecap="round" />
          {/* Gamcha */}
          <path d="M146 184Q180 208 214 184L220 193Q180 222 140 193Z" fill="#c2573f" />
          <path d="M196 199L212 194L217 224H200Z" fill="#a84732" />
          {/* Helmet */}
          <path d="M147 130A33 33 0 0 1 213 130H221A5 5 0 0 1 221 140H139A5 5 0 0 1 139 130Z" fill="#fbbf24" />
        </g>

        <g className={CLOTH} style={{ transformOrigin: "0 30px", transform: open ? "none" : "scaleY(0.16)" }}>
          {Array.from({ length: STRIPES }, (_, i) => {
            const x = 36 + i * 36;
            return (
              <path
                key={x}
                d={`M${x} 28H${x + 36}V66A18 18 0 0 1 ${x} 66Z`}
                fill={i % 2 ? "#ffffff" : "#fbbf24"}
              />
            );
          })}
        </g>
        <rect x="30" y="20" width="300" height="10" rx="5" fill="#8a6a3f" />
      </svg>
    </div>
  );
}
