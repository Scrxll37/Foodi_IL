export function safeStr(val: unknown, fallback = ""): string {
  if (val === null || val === undefined) return fallback;
  return String(val);
}

export function formatInscriptionDate(raw?: string | null): string {
  if (!raw || !String(raw).trim()) return "Date non renseignée";
  const str = String(raw).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function parseHoursRange(raw?: string): {
  openTime: string;
  closeTime: string;
  is24h: boolean;
} {
  if (!raw || raw.trim().toLowerCase() === "24h/24") {
    return {
      openTime: "08:00",
      closeTime: "23:30",
      is24h: raw?.trim().toLowerCase() === "24h/24",
    };
  }
  const match = raw.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
  if (match) {
    return {
      openTime: match[1].padStart(5, "0"),
      closeTime: match[2].padStart(5, "0"),
      is24h: false,
    };
  }
  return { openTime: "11:00", closeTime: "23:30", is24h: false };
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
