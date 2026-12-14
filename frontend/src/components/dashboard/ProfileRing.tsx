"use client";

interface ProfileRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  avatarUrl?: string | null;
  alt?: string;
}

export function ProfileRing({
  percentage,
  size = 36,
  strokeWidth = 3.5,
  avatarUrl,
  alt = "Profile",
}: ProfileRingProps) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${clamped}% profile complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`transition-all duration-500 ${
            clamped === 100 ? "text-emerald-600" : "text-emerald-500"
          }`}
        />
      </svg>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={alt}
          className="absolute rounded-full object-cover"
          style={{
            width: Math.max(16, size - strokeWidth * 2 - 4),
            height: Math.max(16, size - strokeWidth * 2 - 4),
          }}
        />
      ) : (
        <span className="absolute text-[9px] font-bold tracking-tight text-slate-700">
          {clamped}%
        </span>
      )}
    </div>
  );
}
