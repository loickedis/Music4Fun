export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function formatTime(seconds: number | null): string {
  if (seconds == null || !isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function pluralize(count: number, one: string, many: string): string {
  return count <= 1 ? one : many;
}

export function initialOf(name: string): string {
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed[0].toUpperCase() : "?";
}

// Retire les préfixes de sites de téléchargement : "[MP3DOWNLOAD.TO] Titre" -> "Titre"
export function stripSiteTag(title: string): string {
  return title.replace(/^\s*\[[^\]]*\.[a-z]{2,}[^\]]*\]\s*/i, "").trim() || title.trim();
}
