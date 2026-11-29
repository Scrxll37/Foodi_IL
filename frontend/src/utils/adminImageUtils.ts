export const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <rect width="200" height="200" fill="#F1F5F9"/>
      <circle cx="100" cy="76" r="34" fill="#CBD5E1"/>
      <path d="M40 176c0-33 27-56 60-56s60 23 60 56" fill="#CBD5E1"/>
    </svg>`
  );

export const DEFAULT_RESTAURANT_LOGO = "/images/restaurants/crusti.jpg";
export const DEFAULT_RESTAURANT_COVER = "/images/restaurants/crusti.jpg";

export const DEFAULT_DOCUMENT_FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
      <rect width="600" height="400" fill="#F8FAFC"/>
      <rect x="210" y="95" width="180" height="210" rx="16" fill="#E2E8F0"/>
      <line x1="240" y1="145" x2="360" y2="145" stroke="#94A3B8" stroke-width="10" stroke-linecap="round"/>
      <line x1="240" y1="180" x2="340" y2="180" stroke="#94A3B8" stroke-width="10" stroke-linecap="round"/>
      <line x1="240" y1="215" x2="310" y2="215" stroke="#94A3B8" stroke-width="10" stroke-linecap="round"/>
    </svg>`
  );

export function getBackendOrigin(): string {
  const envApiUrl = (import.meta as any).env?.VITE_API_URL as string | undefined;
  if (envApiUrl && envApiUrl.startsWith("http")) {
    return envApiUrl.replace(/\/api\/?$/, "");
  }
  if (typeof window !== "undefined") {
    if (window.location.port === "3000" || window.location.port === "5173") {
      return "http://127.0.0.1:8000";
    }
    return window.location.origin;
  }
  return "";
}

export function resolveAdminImageUrl(
  path?: string | null,
  fallback: string = DEFAULT_RESTAURANT_LOGO
): string {
  if (!path || typeof path !== "string" || path.trim() === "") {
    return fallback;
  }

  const clean = path.trim().replace(/\\/g, "/");

  if (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:")
  ) {
    return clean;
  }

  if (clean.startsWith("/images/") || clean.startsWith("images/")) {
    return clean.startsWith("/") ? clean : `/${clean}`;
  }

  const origin = getBackendOrigin();

  if (
    clean.startsWith("/storage/") ||
    clean.startsWith("/uploads/") ||
    clean.startsWith("/api/")
  ) {
    return `${origin}${clean}`;
  }

  if (
    clean.startsWith("storage/") ||
    clean.startsWith("uploads/") ||
    clean.startsWith("api/")
  ) {
    return `${origin}/${clean}`;
  }

  const stripped = clean.replace(/^\/+/, "");
  if (
    /^(drivers|couriers|kyc|avatars|documents|restaurants|menus|dishes|applications|licenses|cin)\//i.test(
      stripped
    )
  ) {
    return `${origin}/storage/${stripped}`;
  }

  return clean.startsWith("/") ? `${origin}${clean}` : `${origin}/${clean}`;
}

export async function fetchProtectedAdminImage(
  rawUrl?: string | null
): Promise<string | null> {
  if (!rawUrl || typeof rawUrl !== "string" || !rawUrl.trim()) {
    return null;
  }

  let targetUrl = rawUrl.trim().replace(/\\/g, "/");

  if (
    targetUrl.startsWith("data:") ||
    targetUrl.startsWith("blob:") ||
    targetUrl.includes("/images/")
  ) {
    return resolveAdminImageUrl(targetUrl, "");
  }

  // Keep relative /api/... paths on the same origin so Vite proxy forwards cookies/headers cleanly
  if (targetUrl.startsWith("api/")) {
    targetUrl = `/${targetUrl}`;
  }

  const fullUrl = targetUrl.startsWith("/api/")
    ? targetUrl
    : resolveAdminImageUrl(targetUrl, "");

  if (!fullUrl) return null;

  const token =
    localStorage.getItem("token") ||
    localStorage.getItem("auth_token") ||
    localStorage.getItem("admin_token") ||
    localStorage.getItem("foodi_token") ||
    "";

  let userId = "";
  try {
    const rawUser =
      localStorage.getItem("user") ||
      localStorage.getItem("auth_user") ||
      localStorage.getItem("foodi_user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) userId = String(parsed.id);
    }
  } catch {}

  if (!userId && typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)foodi_session=([^;]+)/);
    if (match) {
      try {
        const parsed = JSON.parse(decodeURIComponent(match[1]));
        if (parsed?.id) userId = String(parsed.id);
      } catch {}
    }
  }

  const headers: Record<string, string> = {
    Accept: "image/*,*/*;q=0.8",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (userId) {
    headers["X-User-Id"] = userId;
  }

  const res = await fetch(fullUrl, {
    method: "GET",
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    throw new Error(`Image fetch failed (${res.status}) for ${fullUrl}`);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function revokeAdminBlobUrls(urls: (string | null | undefined)[]): void {
  for (const url of urls) {
    if (typeof url === "string" && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  }
}

export function handleAdminImageError(
  event: React.SyntheticEvent<HTMLImageElement, Event>,
  fallback: string = DEFAULT_RESTAURANT_LOGO
): void {
  const target = event.currentTarget;
  const failedSrc = target.getAttribute("src") || "";
  if (target.dataset.failedSrc === failedSrc) return;
  target.dataset.failedSrc = failedSrc;
  target.src = fallback;
}