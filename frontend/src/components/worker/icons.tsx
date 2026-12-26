const PATHS = {
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z",
  jobs: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20.5 20.5l-5-5",
  work: "M4 8h16v11H4ZM9 8V5h6v3M4 13h16",
  messages: "M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7l-4.5 3.5V17H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 9.5h8M8 13h5",
  map: "M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  power: "M12 3.5v8M7 6.5a7.5 7.5 0 1 0 10 0",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16ZM13 7l4 4",
  pause: "M9 5v14M15 5v14",
  play: "M8 5l11 7-11 7Z",
  sent: "M4 11.5 20 4l-5 16-4-6.5ZM11 13.5 20 4",
  history: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
  sound: "M4 9.5v5h3.5L12 18V6L7.5 9.5ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  lock: "M6 11h12v9H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.6v.1",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c0-3.6 3.2-5.5 7.5-5.5s7.5 1.9 7.5 5.5",
  more: "M5 7h14M5 12h14M5 17h14",
  next: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5h4",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  phone: "M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4 5.5a2 2 0 0 1 2-2Z",
  camera: "M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  flag: "M6 21V4.5h12l-2.5 4 2.5 4H6",
  eye: "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  grid: "M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z",
  trash: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5",
  taka: "M3 6.5h18v11H3ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 10.5v3M18 10.5v3",
  machine: "M8 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 18h4M5 12.5V5h6.5l1.5 6h7v5.5M17 11V7",
};

export type IconName = keyof typeof PATHS;

/** Keyed by the English category name from the database. */
const TRADE_PATHS: Record<string, string> = {
  "Day labourer": "M12 3v11M9 3h6M7 13h10v3.5a5 5 0 0 1-10 0Z",
  Mason: "M3 5h18v14H3ZM3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19",
  "Mason helper": "M4.5 9h15L18 20.5H6ZM4.5 9a7.5 5.5 0 0 1 15 0",
  Electrician: "M13 3 5.5 13.5H11L10 21l8-10.5h-5.5Z",
  Plumber:
    "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94Z",
  Painter: "M4 4h13v6H4ZM17 7h3.5v5.5H11V15M9.5 15h3v6h-3Z",
  Carpenter: "M4 5h10.5c2.5 0 4.5 1.5 5.5 4.5h-5V11H4ZM8.5 11h4v10h-4Z",
  "Farm worker": "M12 21V10.5M12 11c0-4.2 3-6.5 8-6.5 0 5-3 7.5-8 6.5ZM12 15c0-3.2-2.5-5-8-5 0 4 3 6 8 5Z",
};
/** Dark enough for a white picture on top. No blue, that is the user's own place on maps. */
const TRADE_COLORS: Record<string, string> = {
  "Day labourer": "#b45309",
  Mason: "#b91c1c",
  "Mason helper": "#be185d",
  Electrician: "#7c3aed",
  Plumber: "#0e7490",
  Painter: "#a21caf",
  Carpenter: "#7c2d12",
  "Farm worker": "#4d7c0f",
};
const OTHER_TRADE = "M4 8h16v11H4ZM9 8V5h6v3M4 13h16";

export const tradePath = (trade: string) => TRADE_PATHS[trade] ?? OTHER_TRADE;
export const tradeColor = (trade: string) => TRADE_COLORS[trade] ?? "#44403c";

function LineIcon({ path, className }: { path: string; className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={path} />
    </svg>
  );
}

export function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  return <LineIcon path={PATHS[name]} className={className} />;
}

/** Picture of a trade, so the choice does not depend on reading. */
export function TradeIcon({ trade, className = "h-7 w-7" }: { trade: string; className?: string }) {
  return <LineIcon path={tradePath(trade)} className={className} />;
}
