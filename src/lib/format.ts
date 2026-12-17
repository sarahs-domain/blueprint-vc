export const fmtM = (m: number) => `${m.toFixed(2)} m`;
export const fmtArea = (m2: number) => `${m2.toFixed(2)} m²`;
export const fmtDims = (w: number, l: number) => `${w.toFixed(2)} × ${l.toFixed(2)} m`;
export const fmtCmDims = (w: number, l: number) => `${Math.round(w * 100)} × ${Math.round(l * 100)} cm`;
export const fmtPercent = (p: number) => `${p.toFixed(1).replace(/\.0$/, "")}%`;

export function relativeTime(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  const days = Math.floor(diff / 86400);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}
