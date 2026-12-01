import type { LatLng } from "../types";

export const AGADIR_BOUNDS = {
  minLat: 30.33,
  maxLat: 30.50,
  minLng: -9.66,
  maxLng: -9.47,
  centerLat: 30.4225,
  centerLng: -9.5960,
} as const;

export const AGADIR_MAP_BOUNDS: [LatLng, LatLng] = [
  [30.28, -9.72],
  [30.52, -9.42],
];

export const AGADIR_CENTER: LatLng = [30.4278, -9.5981];
export const AGADIR_DRIVER_CENTER: LatLng = [30.4215, -9.5982];

export const AGADIR_ZONES = [
  { name: "Marina Agadir", lat: 30.4285, lng: -9.6125 },
  { name: "Founty / Sonaba", lat: 30.4085, lng: -9.5965 },
  { name: "Centre-Ville", lat: 30.4225, lng: -9.5960 },
  { name: "Talborjt", lat: 30.4335, lng: -9.5940 },
  { name: "Hay Mohammadi", lat: 30.4170, lng: -9.5750 },
  { name: "Dakhla", lat: 30.3950, lng: -9.5630 },
  { name: "Charaf", lat: 30.4155, lng: -9.5855 },
  { name: "Salam", lat: 30.4030, lng: -9.5780 },
  { name: "Anza", lat: 30.4535, lng: -9.6345 },
  { name: "Bensergao", lat: 30.3820, lng: -9.5340 },
  { name: "Tikiouine", lat: 30.3680, lng: -9.5080 },
] as const;

export function isInsideAgadir(lat: number, lng: number): boolean {
  return (
    lat >= AGADIR_BOUNDS.minLat &&
    lat <= AGADIR_BOUNDS.maxLat &&
    lng >= AGADIR_BOUNDS.minLng &&
    lng <= AGADIR_BOUNDS.maxLng
  );
}

export function clampToAgadir(lat: number, lng: number): { lat: number; lng: number } {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { lat: AGADIR_BOUNDS.centerLat, lng: AGADIR_BOUNDS.centerLng };
  }
  return {
    lat: Math.min(AGADIR_BOUNDS.maxLat, Math.max(AGADIR_BOUNDS.minLat, lat)),
    lng: Math.min(AGADIR_BOUNDS.maxLng, Math.max(AGADIR_BOUNDS.minLng, lng)),
  };
}

export function clampLatLngToAgadir(coords: LatLng): LatLng {
  const [lat, lng] = coords;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < AGADIR_MAP_BOUNDS[0][0] ||
    lat > AGADIR_MAP_BOUNDS[1][0] ||
    lng < AGADIR_MAP_BOUNDS[0][1] ||
    lng > AGADIR_MAP_BOUNDS[1][1]
  ) {
    return AGADIR_DRIVER_CENTER;
  }
  return coords;
}

export function detectNeighborhoodFromCoords(lat: number, lng: number): string {
  let closest: (typeof AGADIR_ZONES)[number] = AGADIR_ZONES[2];
  let bestDist = Infinity;
  for (const zone of AGADIR_ZONES) {
    const dLat = zone.lat - lat;
    const dLng = zone.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      closest = zone;
    }
  }
  return closest.name;
}
