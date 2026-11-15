export const fmt = (n: number | null | undefined, digits = 0) =>
  n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const compact = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const pctf = (n: number | null | undefined, digits = 1) => (n == null || !Number.isFinite(n) ? "—" : `${n.toFixed(digits)}%`);

export function duration(sec: number | null | undefined) {
  if (!sec) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export const hours = (sec: number | null | undefined) => (sec ? `${fmt(sec / 3600)}h` : "—");

export function ago(ts: string | number | Date | null | undefined) {
  if (!ts) return "—";
  const d = typeof ts === "object" ? ts : new Date(ts);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const flagUrl = (cc: string | null | undefined) =>
  cc ? `https://cdn.battlelog.com/bl-cdn/cdnprefix/develop-20260605/public/common/flags/${cc.toLowerCase()}.gif` : null;

export const expansionTag = (mask: number) => `/bl/${mask}.gif`;

let browserClientId: string | undefined;

/** Browser query identity only. Account cookies determine favourite ownership. */
export function clientId() {
  if (browserClientId) return browserClientId;
  try {
    const saved = localStorage.getItem("bl.client");
    if (saved && /^[a-f0-9]{32}$/i.test(saved)) return browserClientId = saved;
  } catch { /* Storage may be unavailable in a private or embedded browser. */ }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  browserClientId = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  try { localStorage.setItem("bl.client", browserClientId); } catch { /* Keep the ID for this tab. */ }
  return browserClientId;
}
