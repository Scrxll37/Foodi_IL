import React, { useEffect, useRef } from "react";
import L from "leaflet";
import {
  Bike,
  Clock,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  LocateFixed,
  Zap,
  ChevronRight,
  Power
} from "lucide-react";
import { fetchRoadRoute, buildRouteGeometry, LatLng } from "../utils/routing";

interface DriverMapStageProps {
  driverState: string;
  driverFirstName: string;
  driverLocation: LatLng;
  hasRealGpsFix: boolean;
  isNavigating: boolean;
  isHeadingToRestaurant: boolean;
  activeOrder: any;
  targetCoords: LatLng;
  targetLabel: string;
  routeDistance: string;
  routeDuration: string;
  setRouteDistance: (v: string) => void;
  setRouteDuration: (v: string) => void;
  todayStats: { earnings: number; count: number };
  serverSyncOk: boolean;
  onlineMinutes: number;
  pickupCodeInput: string;
  setPickupCodeInput: (v: string) => void;
  pickupCodeError: string;
  setPickupCodeError: (v: string) => void;
  isVerifyingCode: boolean;
  completedOrderSummary: {
    fee: number;
    restaurantName: string;
    neighborhood: string;
    distance: string;
  } | null;
  onRecenter: () => void;
  onGoOnline: () => void;
  onGoOffline: () => void;
  onRefreshOrders: () => void;
  onOpenOrderDetails: () => void;
  onArrivedAtRestaurant: () => void;
  onOrderPickedUp: () => void;
  onArrivedAtCustomer: () => void;
  onCompleteDelivery: () => void;
  onBackToHome: () => void;
}

// Greater Agadir boundaries (Anza/Aourir -> Inezgane/Ait Melloul, Coast -> Drarga/Tikouine)
const AGADIR_CENTER: LatLng = [30.4215, -9.5982];
const AGADIR_MIN_LAT = 30.28;
const AGADIR_MAX_LAT = 30.52;
const AGADIR_MIN_LNG = -9.72;
const AGADIR_MAX_LNG = -9.42;

const AGADIR_BOUNDS: L.LatLngBoundsExpression = [
  [AGADIR_MIN_LAT, AGADIR_MIN_LNG],
  [AGADIR_MAX_LAT, AGADIR_MAX_LNG]
];

function clampToAgadir(coords: LatLng): LatLng {
  const [lat, lng] = coords;
  if (
    lat < AGADIR_MIN_LAT ||
    lat > AGADIR_MAX_LAT ||
    lng < AGADIR_MIN_LNG ||
    lng > AGADIR_MAX_LNG
  ) {
    return AGADIR_CENTER;
  }
  return coords;
}

function getDistanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export const DriverMapStage: React.FC<DriverMapStageProps> = ({
  driverState,
  driverFirstName,
  driverLocation,
  hasRealGpsFix,
  isNavigating,
  isHeadingToRestaurant,
  activeOrder,
  targetCoords,
  targetLabel,
  routeDistance,
  routeDuration,
  setRouteDistance,
  setRouteDuration,
  todayStats,
  serverSyncOk,
  onlineMinutes,
  pickupCodeInput,
  setPickupCodeInput,
  pickupCodeError,
  setPickupCodeError,
  isVerifyingCode,
  completedOrderSummary,
  onRecenter,
  onGoOnline,
  onGoOffline,
  onRefreshOrders,
  onOpenOrderDetails,
  onArrivedAtRestaurant,
  onOrderPickedUp,
  onArrivedAtCustomer,
  onCompleteDelivery,
  onBackToHome
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const lastRoutedKeyRef = useRef<string>("");
  const lastRoutedOriginRef = useRef<LatLng | null>(null);
  const hasAutoCenteredRef = useRef<boolean>(false);

  const safeDriverLocation = clampToAgadir(driverLocation);
  const safeTargetCoords = clampToAgadir(targetCoords);

  const createDriverIcon = (isOnline: boolean) =>
    L.divIcon({
      className: "glovo-courier-pin-wrap",
      html: `
        <div class="glovo-courier-pulse ${isOnline ? "online" : "offline"}"></div>
        <div class="glovo-courier-puck ${isOnline ? "online" : "offline"}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
          </svg>
        </div>
      `,
      iconSize: [52, 52],
      iconAnchor: [26, 26]
    });

  const createDestIcon = (label: string, isRestaurant: boolean) => {
    const typeClass = isRestaurant ? "restaurant" : "customer";
    const iconSvg = isRestaurant
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;

    return L.divIcon({
      className: "foodi-map-marker-pin",
      html: `<div class="foodi-marker-bubble ${typeClass}">${label}</div><div class="foodi-marker-icon-box ${typeClass}">${iconSvg}</div>`,
      iconSize: [130, 56],
      iconAnchor: [65, 56]
    });
  };

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
        minZoom: 12,
        maxZoom: 19,
        maxBounds: AGADIR_BOUNDS,
        maxBoundsViscosity: 1.0
      }).setView(safeDriverLocation, 15);

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        minZoom: 12,
        maxZoom: 19
      }).addTo(map);
      mapInstanceRef.current = map;
      requestAnimationFrame(() => map.invalidateSize());
    }

    const map = mapInstanceRef.current;
    const isOnline = driverState !== "offline";

    if (!driverMarkerRef.current) {
      driverMarkerRef.current = L.marker(safeDriverLocation, {
        icon: createDriverIcon(isOnline),
        zIndexOffset: 1000
      }).addTo(map);
    } else {
      driverMarkerRef.current.setLatLng(safeDriverLocation);
      driverMarkerRef.current.setIcon(createDriverIcon(isOnline));
    }

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = L.circle(safeDriverLocation, {
        radius: 110,
        color: isOnline ? "#00A082" : "#FF5A00",
        fillColor: isOnline ? "#00A082" : "#FF5A00",
        fillOpacity: 0.08,
        weight: 1.5
      }).addTo(map);
    } else {
      accuracyCircleRef.current.setLatLng(safeDriverLocation);
      accuracyCircleRef.current.setStyle({
        color: isOnline ? "#00A082" : "#FF5A00",
        fillColor: isOnline ? "#00A082" : "#FF5A00"
      });
    }

    if (!isNavigating) {
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
      routePolylineRef.current?.remove();
      routePolylineRef.current = null;
      lastRoutedKeyRef.current = "";
      lastRoutedOriginRef.current = null;

      if (!hasAutoCenteredRef.current && hasRealGpsFix) {
        hasAutoCenteredRef.current = true;
        map.setView(safeDriverLocation, 16, { animate: true });
      }
      return;
    }

    destMarkerRef.current?.remove();
    destMarkerRef.current = L.marker(safeTargetCoords, {
      icon: createDestIcon(targetLabel, isHeadingToRestaurant)
    }).addTo(map);
  }, [
    driverState,
    isNavigating,
    isHeadingToRestaurant,
    targetLabel,
    safeTargetCoords,
    safeDriverLocation,
    hasRealGpsFix
  ]);

  useEffect(() => {
    if (!isNavigating || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const routeKey = `${activeOrder?.orderId || activeOrder?.id || "none"}_${
      isHeadingToRestaurant ? "shop" : "cust"
    }`;
    const isSameRoute = lastRoutedKeyRef.current === routeKey;
    const movedSinceRoute = lastRoutedOriginRef.current
      ? getDistanceMeters(lastRoutedOriginRef.current, safeDriverLocation)
      : Infinity;

    const directMeters = getDistanceMeters(safeDriverLocation, safeTargetCoords);
    const estRoadKm = Math.max(0.3, (directMeters / 1000) * 1.3);
    setRouteDistance(`${estRoadKm.toFixed(1)} km`);
    setRouteDuration(`${Math.max(2, Math.round(estRoadKm * 2.8))} min`);

    if (!routePolylineRef.current || !isSameRoute) {
      routePolylineRef.current?.remove();
      const initialLine = L.polyline([safeDriverLocation, safeTargetCoords], {
        color: "#FF5A00",
        weight: 6,
        opacity: 0.9,
        dashArray: "10, 8"
      }).addTo(map);
      routePolylineRef.current = initialLine;
      map.fitBounds(initialLine.getBounds(), { padding: [80, 80], maxZoom: 16 });
    }

    if (isSameRoute && movedSinceRoute < 60) return;

    lastRoutedKeyRef.current = routeKey;
    lastRoutedOriginRef.current = safeDriverLocation;
    let mounted = true;

    fetchRoadRoute(safeDriverLocation, safeTargetCoords)
      .then((points) => {
        if (!mounted || !mapInstanceRef.current || !points || points.length < 2) return;
        routePolylineRef.current?.remove();
        const polyline = L.polyline(points, {
          color: "#FF5A00",
          weight: 6,
          opacity: 0.95
        }).addTo(mapInstanceRef.current);
        routePolylineRef.current = polyline;

        const geometry = buildRouteGeometry(points);
        if (geometry.totalDistance > 0) {
          setRouteDistance(`${(geometry.totalDistance / 1000).toFixed(1)} km`);
          setRouteDuration(`${Math.max(2, Math.round(geometry.totalDistance / 380))} min`);
        }
        if (!isSameRoute) {
          mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [80, 80], maxZoom: 16 });
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [
    isNavigating,
    isHeadingToRestaurant,
    activeOrder?.id,
    activeOrder?.orderId,
    safeDriverLocation,
    safeTargetCoords,
    setRouteDistance,
    setRouteDuration
  ]);

  useEffect(() => {
    return () => {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  const handleRecenterClick = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(safeDriverLocation, 16, { animate: true, duration: 0.6 });
    }
    onRecenter();
  };

  return (
    <main className="glovo-map-stage">
      <div ref={mapContainerRef} className="glovo-leaflet-canvas" />

      <button
        type="button"
        onClick={handleRecenterClick}
        className="glovo-recenter-fab"
        title="Centrer sur ma position"
      >
        <LocateFixed size={18} />
        <span>Ma position</span>
      </button>

      {driverState === "offline" && (
        <div className="glovo-bottom-dock">
          <div className="glovo-dock-card">
            <div className="glovo-dock-handle" />
            <div className="glovo-dock-header">
              <div>
                <span className="glovo-dock-eyebrow">Prêt pour votre session ?</span>
                <h2 className="glovo-dock-title">Bonjour, {driverFirstName}</h2>
              </div>
              <div className="glovo-dock-kpis-inline">
                <div className="glovo-mini-kpi">
                  <strong>{todayStats.count}</strong>
                  <span>Courses</span>
                </div>
                <div className="glovo-mini-kpi-sep" />
                <div className="glovo-mini-kpi">
                  <strong>5.0 ★</strong>
                  <span>Note</span>
                </div>
              </div>
            </div>

            <button type="button" onClick={onGoOnline} className="glovo-go-online-master-btn">
              <div className="glovo-go-online-icon">
                <Power size={19} />
              </div>
              <span>Passer en ligne</span>
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}

      {(driverState === "online_searching" || driverState === "offer_received") && (
        <div className="glovo-bottom-dock">
          <div className="glovo-dock-card">
            <div className="glovo-dock-handle" />
            <div className="glovo-radar-row">
              <div className="glovo-radar-spinner">
                <Bike size={22} color="#00A082" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="glovo-radar-title">Recherche de commandes...</div>
                <div className="glovo-radar-sub">
                  {serverSyncOk
                    ? `Radar actif • ${Math.floor(onlineMinutes / 60)}h ${onlineMinutes % 60}m`
                    : "Synchronisation GPS..."}
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshOrders}
                className="glovo-refresh-pill-btn"
                title="Actualiser"
              >
                <Zap size={15} />
              </button>
            </div>

            <button type="button" onClick={onGoOffline} className="glovo-go-offline-subtle-btn">
              <Power size={15} />
              <span>Passer hors ligne</span>
            </button>
          </div>
        </div>
      )}

      {isNavigating && activeOrder && (
        <>
          <div className="glovo-nav-floating-header">
            <div className="glovo-nav-step-pill">
              {isHeadingToRestaurant ? "1/2 • Direction Restaurant" : "2/2 • Direction Client"}
            </div>
            <div className="glovo-nav-dest-title">{targetLabel}</div>
            <div className="glovo-nav-dest-sub">
              {isHeadingToRestaurant
                ? activeOrder.shopNeighborhood || "Agadir"
                : activeOrder.address || activeOrder.neighborhood || "Agadir"}
            </div>
          </div>

          <div className="glovo-bottom-dock">
            <div className="glovo-dock-card">
              <div className="glovo-trip-metrics-bar">
                <div className="glovo-trip-eta">
                  <Clock size={16} color="#FF5A00" />
                  <span>
                    {routeDuration} ({routeDistance})
                  </span>
                </div>
                <div className="glovo-trip-fee">+{activeOrder.deliveryFee || 25}.00 MAD</div>
              </div>

              <div className="glovo-trip-target-row">
                {isHeadingToRestaurant && activeOrder.restaurantLogo ? (
                  <img src={activeOrder.restaurantLogo} alt={targetLabel} className="glovo-trip-avatar" />
                ) : (
                  <div className="glovo-trip-avatar-fallback">{targetLabel.charAt(0).toUpperCase()}</div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="glovo-trip-name">{targetLabel}</div>
                  <div className="glovo-trip-addr">
                    {isHeadingToRestaurant
                      ? activeOrder.shopNeighborhood || "Agadir"
                      : activeOrder.address || activeOrder.neighborhood || "Agadir"}
                  </div>
                </div>
                <button type="button" onClick={onOpenOrderDetails} className="glovo-details-chip-btn">
                  Détails
                </button>
              </div>

              {!isHeadingToRestaurant && activeOrder.instructions && (
                <div className="glovo-trip-note">
                  <Info size={14} />
                  <span>{activeOrder.instructions}</span>
                </div>
              )}

              <div className="glovo-ext-maps-row">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${safeTargetCoords[0]},${safeTargetCoords[1]}&travelmode=driving`}
                  target="_blank"
                  rel="noreferrer"
                  className="glovo-ext-map-btn"
                >
                  <img src="/images/ui/google-maps.svg" alt="Google Maps" />
                  <span>Google Maps</span>
                </a>
                <a
                  href={`https://waze.com/ul?ll=${safeTargetCoords[0]},${safeTargetCoords[1]}&navigate=yes`}
                  target="_blank"
                  rel="noreferrer"
                  className="glovo-ext-map-btn"
                >
                  <img src="/images/ui/waze.svg" alt="Waze" />
                  <span>Waze</span>
                </a>
              </div>

              {driverState === "heading_to_restaurant" && (
                <button type="button" onClick={onArrivedAtRestaurant} className="glovo-primary-cta-btn">
                  <span>Je suis arrivé au restaurant</span>
                  <ArrowRight size={18} />
                </button>
              )}

              {driverState === "arrived_at_restaurant" && (
                <div className="glovo-pickup-code-box">
                  <label>Code de retrait à 4 chiffres (écran restaurant)</label>
                  <div className="glovo-pickup-code-row">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pickupCodeInput}
                      onChange={(e) => {
                        setPickupCodeInput(e.target.value.replace(/\D/g, "").slice(0, 4));
                        setPickupCodeError("");
                      }}
                      placeholder="0000"
                      className={`glovo-code-input ${pickupCodeError ? "error" : ""}`}
                    />
                    <button
                      type="button"
                      disabled={pickupCodeInput.length !== 4 || isVerifyingCode}
                      onClick={onOrderPickedUp}
                      className="glovo-mint-cta-btn"
                      style={{ flex: 1 }}
                    >
                      {isVerifyingCode ? "Vérification..." : "Confirmer retrait"}
                    </button>
                  </div>
                  {pickupCodeError && <span className="glovo-code-err">{pickupCodeError}</span>}
                </div>
              )}

              {driverState === "heading_to_customer" && (
                <button type="button" onClick={onArrivedAtCustomer} className="glovo-primary-cta-btn">
                  <span>Je suis arrivé chez le client</span>
                  <ArrowRight size={18} />
                </button>
              )}

              {driverState === "arrived_at_customer" && (
                <button
                  type="button"
                  onClick={onCompleteDelivery}
                  className="glovo-mint-cta-btn"
                  style={{ width: "100%" }}
                >
                  <CheckCircle2 size={18} />
                  <span>Confirmer la livraison</span>
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {driverState === "delivered" && (
        <div className="driver-modal-overlay">
          <div className="driver-completion-card">
            <div className="driver-completion-icon-ring">
              <Check size={40} />
            </div>
            <div>
              <h3 className="driver-completion-title">Livraison terminée !</h3>
              <p className="driver-completion-sub">
                Votre gain a été crédité sur votre solde coursier Foodi.
              </p>
            </div>
            <div className="driver-completion-earnings-box">
              <div style={{ fontSize: 11, fontWeight: 800, color: "#047857", textTransform: "uppercase" }}>
                Gain de la course
              </div>
              <div className="driver-completion-amount">+{completedOrderSummary?.fee ?? 25}.00 MAD</div>
            </div>
            <div className="driver-trip-summary-list">
              <div className="driver-trip-summary-item">
                <span>Restaurant :</span>
                <strong>{completedOrderSummary?.restaurantName || "Restaurant Foodi"}</strong>
              </div>
              <div className="driver-trip-summary-item">
                <span>Destination :</span>
                <strong>{completedOrderSummary?.neighborhood || "Agadir"}</strong>
              </div>
              <div className="driver-trip-summary-item">
                <span>Distance :</span>
                <strong>{completedOrderSummary?.distance || "-- km"}</strong>
              </div>
            </div>
            <button type="button" onClick={onBackToHome} className="glovo-primary-cta-btn">
              <span>Continuer sur la carte</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
};