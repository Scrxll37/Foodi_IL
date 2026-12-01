import React, { useEffect, useRef, useState } from "react";
import { Check, MapPin, Minus, Navigation, Plus } from "lucide-react";
import {
  AGADIR_BOUNDS,
  clampToAgadir,
  detectNeighborhoodFromCoords,
  isInsideAgadir,
} from "../utils/agadir";

interface AgadirMapPickerProps {
  lat: number;
  lng: number;
  neighborhood: string;
  pinPlaced: boolean;
  onChangeCoordinates: (lat: number, lng: number, neighborhood: string) => void;
  onError?: (msg: string | null) => void;
  title?: string;
  heightClassName?: string;
}

export const AgadirMapPicker: React.FC<AgadirMapPickerProps> = ({
  lat,
  lng,
  neighborhood,
  pinPlaced,
  onChangeCoordinates,
  onError,
  title = "Localisation Agadir",
  heightClassName = "h-80 sm:h-96",
}) => {
  const [mapZoomSpan, setMapZoomSpan] = useState<number>(0.022);
  const [isDraggingPin, setIsDraggingPin] = useState<boolean>(false);
  const [dragPercent, setDragPercent] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const dragMovedRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const latestPercentRef = useRef<{ x: number; y: number }>({ x: 50, y: 50 });

  const commitCoordinates = (rawLat: number, rawLng: number) => {
    const clamped = clampToAgadir(rawLat, rawLng);
    const roundedLat = Number(clamped.lat.toFixed(6));
    const roundedLng = Number(clamped.lng.toFixed(6));
    const detectedNeighborhood = detectNeighborhoodFromCoords(roundedLat, roundedLng);
    onChangeCoordinates(roundedLat, roundedLng, detectedNeighborhood);
    onError?.(null);
  };

  const getRelativePercent = (clientX: number, clientY: number) => {
    const container = mapContainerRef.current;
    if (!container) return { x: 50, y: 50 };
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 50, y: 50 };
    const x = Math.min(94, Math.max(6, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(94, Math.max(6, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  useEffect(() => {
    if (!isDraggingPin) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      const point =
        "touches" in e && e.touches.length > 0
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : "clientX" in e
          ? { x: e.clientX, y: e.clientY }
          : null;
      if (!point) return;

      const dx = Math.abs(point.x - dragStartRef.current.x);
      const dy = Math.abs(point.y - dragStartRef.current.y);
      if (dx > 3 || dy > 3) {
        dragMovedRef.current = true;
      }

      const nextPct = getRelativePercent(point.x, point.y);
      latestPercentRef.current = nextPct;
      setDragPercent(nextPct);
    };

    const handleUp = () => {
      setIsDraggingPin(false);
      if (dragMovedRef.current) {
        const pct = latestPercentRef.current;
        const offsetX = (pct.x - 50) / 100;
        const offsetY = (pct.y - 50) / 100;
        const fullLatSpan = mapZoomSpan * 2 * 0.75;
        const fullLngSpan = mapZoomSpan * 2;
        commitCoordinates(lat + -offsetY * fullLatSpan, lng + offsetX * fullLngSpan);
      } else {
        commitCoordinates(lat, lng);
      }
      setDragPercent({ x: 50, y: 50 });
      latestPercentRef.current = { x: 50, y: 50 };
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("touchmove", handleMove, { passive: true });
    window.addEventListener("touchend", handleUp);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleUp);
    };
  }, [isDraggingPin, lat, lng, mapZoomSpan]);

  const latSpan = mapZoomSpan * 0.75;
  const minLng = Math.max(AGADIR_BOUNDS.minLng, lng - mapZoomSpan);
  const maxLng = Math.min(AGADIR_BOUNDS.maxLng, lng + mapZoomSpan);
  const minLat = Math.max(AGADIR_BOUNDS.minLat, lat - latSpan);
  const maxLat = Math.min(AGADIR_BOUNDS.maxLat, lat + latSpan);
  const bbox = `${minLng},${minLat},${maxLng},${maxLat}`;

  const handleMapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 0.78 : 1.28;
    setMapZoomSpan((prev) =>
      Math.min(0.06, Math.max(0.004, Number((prev * factor).toFixed(5))))
    );
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDraggingPin) return;
    const pct = getRelativePercent(e.clientX, e.clientY);
    const offsetX = (pct.x - 50) / 100;
    const offsetY = (pct.y - 50) / 100;
    const fullLatSpan = mapZoomSpan * 2 * 0.75;
    const fullLngSpan = mapZoomSpan * 2;
    commitCoordinates(lat + -offsetY * fullLatSpan, lng + offsetX * fullLngSpan);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      onError?.("La géolocalisation n'est pas supportée par ce navigateur.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (!isInsideAgadir(latitude, longitude)) {
          commitCoordinates(AGADIR_BOUNDS.centerLat, AGADIR_BOUNDS.centerLng);
          onError?.("Position hors d'Agadir : carte centrée sur Agadir.");
          return;
        }
        commitCoordinates(latitude, longitude);
      },
      () => {
        onError?.("Impossible de récupérer votre position GPS actuelle.");
      }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs">
          <span className="font-bold text-[#7A8194]">Quartier détecté : </span>
          <span className="font-black px-2.5 py-0.5 rounded-full bg-[#FFF3EA] text-[#FF5A00]">
            {neighborhood}, Agadir
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setMapZoomSpan((prev) =>
                Math.min(0.06, Number((prev * 1.3).toFixed(5)))
              )
            }
            title="Dézoomer"
            className="p-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/12 cursor-pointer transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setMapZoomSpan((prev) =>
                Math.max(0.004, Number((prev * 0.75).toFixed(5)))
              )
            }
            title="Zoomer"
            className="p-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/12 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleUseCurrentGps}
            className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/12 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Navigation className="w-3 h-3 text-[#FF5A00]" />
            <span>Ma position actuelle</span>
          </button>
        </div>
      </div>

      <div
        ref={mapContainerRef}
        onWheel={handleMapWheel}
        onClick={handleMapClick}
        className={`relative ${heightClassName} w-full rounded-2xl overflow-hidden border border-[#0B1020]/15 bg-[#FAF8F5] select-none cursor-crosshair`}
      >
        <iframe
          title={title}
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
          className="w-full h-full border-0 pointer-events-none"
        />

        <div
          style={{
            left: `${dragPercent.x}%`,
            top: `${dragPercent.y}%`,
            transform: "translate(-50%, -85%)",
            cursor: isDraggingPin ? "grabbing" : "grab",
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragMovedRef.current = false;
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            const startPct = getRelativePercent(e.clientX, e.clientY);
            latestPercentRef.current = startPct;
            setDragPercent(startPct);
            setIsDraggingPin(true);
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 0) return;
            e.stopPropagation();
            dragMovedRef.current = false;
            dragStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
            const startPct = getRelativePercent(
              e.touches[0].clientX,
              e.touches[0].clientY
            );
            latestPercentRef.current = startPct;
            setDragPercent(startPct);
            setIsDraggingPin(true);
          }}
          className="absolute z-10 flex flex-col items-center"
        >
          <span className="px-2.5 py-1 rounded-full bg-[#0B1020] text-white text-[10px] font-black shadow-lg mb-1 whitespace-nowrap">
            {isDraggingPin
              ? `Agadir • ${neighborhood}`
              : `Glisser le repère • ${neighborhood}`}
          </span>
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-xl border-2 border-white ${
              isDraggingPin
                ? "scale-110 bg-[#FF5A00]"
                : pinPlaced
                ? "bg-[#FF5A00]"
                : "bg-[#0B1020]"
            }`}
          >
            <MapPin className="w-4 h-4 text-white" />
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-0 inset-x-0 flex items-end justify-between p-3 bg-gradient-to-t from-black/40 via-transparent to-transparent">
          <span className="px-3 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold">
            Agadir uniquement • Cliquez ou glissez le repère, molette/+/- pour zoomer
          </span>
          {pinPlaced && (
            <span className="px-2.5 py-1 rounded-lg bg-[#12A150] text-white text-[11px] font-black inline-flex items-center gap-1">
              <Check className="w-3 h-3" />
              <span>Position enregistrée</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
