import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Navigation,
  User,
  X,
  PackageCheck,
  Menu,
  Wallet,
  LogOut,
  AlertTriangle
} from "lucide-react";
import { OrderRecord, DeliveryHistoryItem } from "../types";
import { apiFetch, getAuthToken } from "../services/api";
import { LatLng, resolveDriverRating, formatDriverRating } from "../utils/routing";
import { AGADIR_DRIVER_CENTER } from "../utils/agadir";
import { EmailChangeModal, PhoneChangeModal } from "../components/AccountSecurityModals";
import { useApp } from "../context/AppContext";
import { DriverMapStage } from "../components/DriverMapStage";
import { DriverOffersModal } from "../components/DriverOffersModal";
import { DriverDeliveriesTab } from "../components/DriverDeliveriesTab";
import { DriverProfileTab } from "../components/DriverProfileTab";
// @ts-ignore
import "../styles/driver.css";

type DriverState =
  | "offline"
  | "online_searching"
  | "offer_received"
  | "heading_to_restaurant"
  | "arrived_at_restaurant"
  | "picked_up"
  | "heading_to_customer"
  | "arrived_at_customer"
  | "delivered";

type DriverOrder = OrderRecord & {
  offerId?: string;
  orderId?: string;
  shopNeighborhood?: string;
  distanceKm?: number;
  etaMinutes?: number;
  created_at?: string | number | Date;
};

const AGADIR_DEFAULT_COORDS: LatLng = AGADIR_DRIVER_CENTER;
const LS_ONLINE_KEY = "foodi_driver_is_online";
const LS_ACTIVE_ORDER_KEY = "foodi_driver_active_order";
const LS_DRIVER_STATE_KEY = "foodi_driver_state";
const LS_DECLINED_KEY = "foodi_driver_declined_ids";
const LS_LAST_KNOWN_GPS_KEY = "foodi_driver_last_gps";

function parseSafeDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") {
    const d = new Date(raw < 1e12 ? raw * 1000 : raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t) return null;
    if (/^\d+$/.test(t)) {
      const n = Number(t);
      const d = new Date(n < 1e12 ? n * 1000 : n);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function getDistanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(toRad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(toRad(b[1] - a[1]) / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function readLastKnownGps(): LatLng {
  try {
    const raw = localStorage.getItem(LS_LAST_KNOWN_GPS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p) && p.length === 2 && typeof p[0] === "number" && typeof p[1] === "number") {
        return [p[0], p[1]];
      }
    }
  } catch {}
  return AGADIR_DEFAULT_COORDS;
}

function readDeclinedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_DECLINED_KEY);
    return raw ? new Set(JSON.parse(raw).map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function resolveUserId(contextUser: any): string | number | null {
  if (contextUser?.id) return contextUser.id;
  try {
    for (const key of ["foodi_user", "user", "auth_user", "currentUser"]) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) return parsed.id;
        if (parsed?.user?.id) return parsed.user.id;
      }
    }
    const token = getAuthToken();
    if (token && token.split(".").length === 3) {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload?.id || payload?.userId || payload?.sub || null;
    }
  } catch {}
  return null;
}

export const DriverDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useApp() as any;

  useEffect(() => {
    if (!document.getElementById("foodi-leaflet-css")) {
      const link = document.createElement("link");
      link.id = "foodi-leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
  }, []);

  const [verifiedUserId, setVerifiedUserId] = useState<string | number | null>(() =>
    resolveUserId(user)
  );
  const [driverLocation, setDriverLocation] = useState<LatLng>(() => readLastKnownGps());
  const [hasRealGpsFix, setHasRealGpsFix] = useState(false);
  const [geoPermissionState, setGeoPermissionState] = useState<
    "granted" | "prompt" | "denied" | "unknown"
  >("unknown");
  const [serverSyncOk, setServerSyncOk] = useState(false);
  const [driverRating, setDriverRating] = useState<number | null>(() =>
    resolveDriverRating(user)
  );

  const latestLocationRef = useRef<LatLng>(driverLocation);
  const lastSentLocationRef = useRef<LatLng | null>(null);
  const lastSentTimeRef = useRef<number>(0);

  useEffect(() => {
    const localId = resolveUserId(user);
    if (localId) setVerifiedUserId(localId);
    const resolvedRating = resolveDriverRating(user);
    if (resolvedRating !== null) setDriverRating(resolvedRating);
  }, [user]);

  const getDriverUserId = useCallback(
    () => verifiedUserId || resolveUserId(user),
    [verifiedUserId, user]
  );

  useEffect(() => {
    const uid = getDriverUserId();
    if (!uid) return;
    apiFetch<any>(`/auth/me?id=${uid}`)
      .then((res) => {
        const resolvedRating = resolveDriverRating(res?.user ?? res);
        if (resolvedRating !== null) {
          setDriverRating(resolvedRating);
        }
      })
      .catch(() => {});
  }, [getDriverUserId]);

  const initialSavedOrder: DriverOrder | null = useMemo(() => {
    try {
      const raw = localStorage.getItem(LS_ACTIVE_ORDER_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.status === "delivered") {
        localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }, []);

  const initialSavedState: DriverState = useMemo(() => {
    const st = localStorage.getItem(LS_DRIVER_STATE_KEY) as DriverState | null;
    if (st === "delivered") {
      localStorage.setItem(LS_DRIVER_STATE_KEY, "online_searching");
      return "online_searching";
    }
    if (
      initialSavedOrder &&
      st &&
      [
        "heading_to_restaurant",
        "arrived_at_restaurant",
        "picked_up",
        "heading_to_customer",
        "arrived_at_customer"
      ].includes(st)
    ) {
      return st;
    }
    return localStorage.getItem(LS_ONLINE_KEY) === "true" ? "online_searching" : "offline";
  }, [initialSavedOrder]);

  const [driverState, setDriverState] = useState<DriverState>(initialSavedState);
  const [activeOrder, setActiveOrder] = useState<DriverOrder | null>(initialSavedOrder);
  const [completedOrderSummary, setCompletedOrderSummary] = useState<{
    fee: number;
    restaurantName: string;
    neighborhood: string;
    distance: string;
  } | null>(null);

  const isNavigating = [
    "heading_to_restaurant",
    "arrived_at_restaurant",
    "picked_up",
    "heading_to_customer",
    "arrived_at_customer"
  ].includes(driverState);

  const [isAccepting, setIsAccepting] = useState(false);
  const isOrderActive = isNavigating || isAccepting;

  const isNavigatingRef = useRef(isNavigating);
  isNavigatingRef.current = isNavigating;
  const isAcceptingRef = useRef(isAccepting);
  isAcceptingRef.current = isAccepting;
  const driverStateRef = useRef(driverState);
  driverStateRef.current = driverState;

  useEffect(() => {
    try {
      if (driverState === "delivered") {
        localStorage.setItem(LS_DRIVER_STATE_KEY, "online_searching");
        localStorage.setItem(LS_ONLINE_KEY, "true");
        localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
        return;
      }
      localStorage.setItem(LS_DRIVER_STATE_KEY, driverState);
      localStorage.setItem(LS_ONLINE_KEY, driverState !== "offline" ? "true" : "false");
      if (activeOrder) localStorage.setItem(LS_ACTIVE_ORDER_KEY, JSON.stringify(activeOrder));
      else localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
    } catch {}
  }, [driverState, activeOrder]);

  const syncDriverOnlineState = useCallback(
    async (online: boolean, loc?: LatLng, force = false) => {
      const coords = loc || latestLocationRef.current;
      const uid = getDriverUserId();
      const now = Date.now();

      if (online && !force && lastSentLocationRef.current) {
        const elapsed = now - lastSentTimeRef.current;
        const movedMeters = getDistanceMeters(lastSentLocationRef.current, coords);
        const minTime = isNavigatingRef.current ? 4000 : 12000;
        const minDist = isNavigatingRef.current ? 15 : 60;
        if (elapsed < 20000 && (elapsed < minTime || movedMeters < minDist)) return;
      }

      lastSentLocationRef.current = coords;
      lastSentTimeRef.current = now;
      if (!uid) return;

      apiFetch("/driver/location", {
        method: "POST",
        body: JSON.stringify({
          user_id: uid,
          lat: coords[0],
          lng: coords[1],
          is_online: online,
          is_delivering: online && isNavigatingRef.current
        })
      })
        .then(() => setServerSyncOk(online))
        .catch(() => {
          if (!online) setServerSyncOk(false);
        });
    },
    [getDriverUserId]
  );

  const initialNames = (user?.name || "Coursier Foodi").split(" ");
  const [driverFirstName, setDriverFirstName] = useState(initialNames[0] || "Coursier");
  const [driverLastName, setDriverLastName] = useState(initialNames.slice(1).join(" ") || "");
  const [driverPhone, setDriverPhone] = useState(user?.phone || "");
  const [driverEmail, setDriverEmail] = useState(user?.email || "");

  const [activeTab, setActiveTab] = useState<"home" | "deliveries" | "profile">("home");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [emailSuccessToast, setEmailSuccessToast] = useState("");
  const [onlineSeconds, setOnlineSeconds] = useState(0);
  const [incomingOffers, setIncomingOffers] = useState<Array<DriverOrder & { remainingSeconds: number }>>([]);
  const [isOrderDetailsOpen, setIsOrderDetailsOpen] = useState(false);
  const [allCourierOrders, setAllCourierOrders] = useState<DriverOrder[]>([]);
  const [pickupCodeInput, setPickupCodeInput] = useState("");
  const [pickupCodeError, setPickupCodeError] = useState("");
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [routeDistance, setRouteDistance] = useState("-- km");
  const [routeDuration, setRouteDuration] = useState("-- min");

  const playChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(780, now);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    } catch {}
  }, []);

  useEffect(() => {
    if (driverState === "offline") return;
    const t = setInterval(() => setOnlineSeconds((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, [driverState]);

  useEffect(() => {
    if (user?.isLoggedIn) {
      const names = (user.name || "Coursier Foodi").split(" ");
      setDriverFirstName(names[0] || "Coursier");
      setDriverLastName(names.slice(1).join(" ") || "");
      if (user.phone) setDriverPhone(user.phone);
      if (user.email) setDriverEmail(user.email);
    }
  }, [user]);

  const handlePhoneUpdateSuccess = async (newPhone: string) => {
    const uid = getDriverUserId();
    if (uid) {
      await apiFetch("/users/update-phone", {
        method: "POST",
        body: JSON.stringify({ user_id: uid, id: uid, phone: newPhone })
      }).catch(async () => {
        await apiFetch(`/users/${uid}`, {
          method: "PATCH",
          body: JSON.stringify({ phone: newPhone })
        }).catch(() => {});
      });
    }

    setDriverPhone(newPhone);

    if (typeof updateUser === "function") {
      updateUser({ phone: newPhone });
    }
    try {
      for (const key of ["foodi_user", "user", "auth_user", "currentUser"]) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.user) {
            parsed.user.phone = newPhone;
          } else {
            parsed.phone = newPhone;
          }
          localStorage.setItem(key, JSON.stringify(parsed));
        }
      }
    } catch {}

    setEmailSuccessToast(`Numéro de téléphone mis à jour : ${newPhone}`);
    playChime();
    setTimeout(() => setEmailSuccessToast(""), 5000);
  };

  const syncCourierOrders = useCallback(async () => {
    const uid = getDriverUserId();
    const cName = user?.name || `${driverFirstName} ${driverLastName}`.trim();
    try {
      const res = await apiFetch<any>("/orders");
      const list: DriverOrder[] = Array.isArray(res) ? res : res?.data || [];
      setAllCourierOrders(
        list.filter(
          (o) =>
            (uid &&
              [o.courierId, (o as any).courier_id, (o as any).driver_id].some(
                (id) => String(id) === String(uid)
              )) ||
            (cName && o.courierName && o.courierName.toLowerCase() === cName.toLowerCase())
        )
      );
    } catch {}
  }, [getDriverUserId, user, driverFirstName, driverLastName]);

  useEffect(() => {
    syncCourierOrders();
  }, [syncCourierOrders]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoPermissionState("denied");
      return;
    }

    const applyPos = (pos: GeolocationPosition) => {
      const nextLoc: LatLng = [pos.coords.latitude, pos.coords.longitude];
      setGeoPermissionState("granted");
      setHasRealGpsFix(true);
      try {
        localStorage.setItem(LS_LAST_KNOWN_GPS_KEY, JSON.stringify(nextLoc));
      } catch {}
      const moved = getDistanceMeters(latestLocationRef.current, nextLoc);
      latestLocationRef.current = nextLoc;
      setDriverLocation(nextLoc);
      if (driverStateRef.current !== "offline") {
        syncDriverOnlineState(true, nextLoc, moved >= 15);
      }
    };

    navigator.geolocation.getCurrentPosition(applyPos, () => {}, {
      enableHighAccuracy: false,
      timeout: 5000,
      maximumAge: 60000
    });

    const watchId = navigator.geolocation.watchPosition(
      applyPos,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setGeoPermissionState("denied");
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [syncDriverOnlineState]);

  const handleRecenter = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const fresh: LatLng = [pos.coords.latitude, pos.coords.longitude];
        setGeoPermissionState("granted");
        setHasRealGpsFix(true);
        latestLocationRef.current = fresh;
        setDriverLocation(fresh);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setGeoPermissionState("denied");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  };

  const todayStats = useMemo(() => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const delivered = allCourierOrders.filter((o) => o.status === "delivered");
    const todays = delivered.filter((o) => {
      const d = parseSafeDate(o.createdAt ?? o.created_at);
      if (!d) return true;
      return (
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(
          2,
          "0"
        )}` === todayKey
      );
    });
    return {
      earnings: todays.reduce((s, o) => s + Number(o.deliveryFee || 25), 0),
      count: todays.length
    };
  }, [allCourierOrders]);

  const trackingDeliveries: DeliveryHistoryItem[] = useMemo(() => {
    return allCourierOrders
      .filter((o) =>
        ["heading_to_restaurant", "arrived_at_restaurant", "in_delivery", "delivered"].includes(o.status)
      )
      .map((o) => {
        const isDelivered = o.status === "delivered";
        const loadNum = String(o.id).replace(/\D/g, "") || String(o.id);
        const d = parseSafeDate(o.createdAt ?? o.created_at);
        const createdTime = d ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--";
        const dateStr = d
          ? d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
          : "Aujourd'hui";
        const shopCoords: LatLng = [o.shopLat || 30.4167, o.shopLng || -9.6];
        const custCoords: LatLng = [o.lat || 30.4278, o.lng || -9.5981];
        const computedKm = o.distanceKm
          ? Number(o.distanceKm)
          : Number(Math.max(1.2, (getDistanceMeters(shopCoords, custCoords) / 1000) * 1.25).toFixed(1));
        const earned = Number(o.deliveryFee || 25);
        const baseFee = Math.min(15, earned);
        const distanceBonus = Math.max(0, earned - baseFee);

        return {
          id: String(o.id),
          loadNum,
          status: isDelivered ? "delivered" : "in_transit",
          statusLabel: isDelivered ? "Livrée" : "En transit",
          restaurantName: o.restaurantName || "Restaurant Foodi",
          restaurantLogo: o.restaurantLogo || "",
          restaurantAddress: o.shopNeighborhood ? `${o.shopNeighborhood}, Agadir` : "Agadir",
          neighborhood: o.neighborhood || "Agadir",
          customerName: o.customerName || "Client Foodi",
          customerPhone: o.customerPhone || "",
          customerAddress: o.address || o.street || "Agadir",
          distanceKmNum: computedKm,
          distance: `${computedKm.toFixed(1)} km`,
          dateStr,
          time: createdTime,
          duration: o.etaMinutes ? `${o.etaMinutes} min` : `${Math.max(6, Math.round(computedKm * 3.5))} min`,
          baseFee,
          distanceBonus,
          earned,
          steps: [
            {
              title: "Prise en charge (Restaurant)",
              location: `${o.restaurantName || "Restaurant"}, ${o.shopNeighborhood || "Agadir"}`,
              time: createdTime,
              status: "completed"
            },
            {
              title: "En transit vers le client",
              location: o.neighborhood || "Agadir",
              time: isDelivered ? "Validé" : "En cours",
              status: isDelivered ? "completed" : "current"
            },
            {
              title: isDelivered ? "Livré au client" : "Livraison au client",
              location: o.address || o.street || "Agadir",
              time: isDelivered ? "Terminée" : "En attente",
              status: isDelivered ? "completed" : "pending"
            }
          ]
        };
      });
  }, [allCourierOrders]);

  const dismissedOrderIdsRef = useRef<Set<string>>(readDeclinedIds());

  const mapBackendOffer = useCallback(
    (raw: any): DriverOrder & { remainingSeconds: number } => {
      const actualOrderId = String(raw.order_id || raw.orderId || raw.id);
      const actualOfferId = String(raw.offer_id || raw.offerId || raw.id);
      return {
        id: actualOrderId,
        offerId: actualOfferId,
        orderId: actualOrderId,
        token: raw.order_number || actualOrderId,
        restaurantName: raw.restaurant_name || raw.restaurantName || "Restaurant Foodi",
        restaurantLogo: raw.restaurant_logo || raw.restaurantLogo || "",
        neighborhood: raw.delivery_neighborhood || raw.neighborhood || "Agadir",
        shopNeighborhood: raw.restaurant_address || raw.shopNeighborhood || "Agadir",
        address: raw.delivery_address || raw.address || "Agadir",
        customerName: raw.customer_name || raw.customerName || "Client Foodi",
        customerPhone: raw.customer_phone || raw.customerPhone || "",
        shopLat: Number(raw.restaurant_lat || raw.shopLat || 30.4278),
        shopLng: Number(raw.restaurant_lng || raw.shopLng || -9.5981),
        lat: Number(raw.delivery_lat || raw.lat || 30.421),
        lng: Number(raw.delivery_lng || raw.lng || -9.585),
        deliveryFee: Number(raw.delivery_fee || raw.deliveryFee || 20),
        total: Number(raw.total || 0),
        distanceKm: raw.distance_km ?? raw.distanceKm,
        etaMinutes: raw.eta_minutes ?? raw.etaMinutes,
        status: raw.status || "searching_driver",
        items: Array.isArray(raw.items) ? raw.items : [],
        remainingSeconds: Number(raw.seconds_remaining || 15)
      } as DriverOrder & { remainingSeconds: number };
    },
    []
  );

  const checkNewOrders = useCallback(async () => {
    if (
      driverStateRef.current === "offline" ||
      driverStateRef.current === "delivered" ||
      isAcceptingRef.current ||
      isNavigatingRef.current
    ) {
      return;
    }

    const uid = getDriverUserId();
    try {
      if (uid) {
        const res = await apiFetch<any>(`/driver/offers?user_id=${uid}`).catch(() => null);
        if (isAcceptingRef.current || isNavigatingRef.current) return;
        if (res?.success) {
          setServerSyncOk(true);
          if (res.activeOrder) {
            const active = mapBackendOffer(res.activeOrder);
            setIncomingOffers([]);
            setActiveOrder(active);
            setDriverState(
              res.activeOrder.status === "in_delivery"
                ? "heading_to_customer"
                : res.activeOrder.status === "arrived_at_restaurant"
                ? "arrived_at_restaurant"
                : "heading_to_restaurant"
            );
            return;
          }
          if (res.offeredOrder) {
            const offer = mapBackendOffer(res.offeredOrder);
            if (!dismissedOrderIdsRef.current.has(offer.id)) {
              setIncomingOffers((prev) => {
                if (prev.some((p) => p.id === offer.id)) return prev;
                playChime();
                return [offer];
              });
              setDriverState("offer_received");
              return;
            }
          }
        }
      }

      const ordersRes = await apiFetch<any>("/orders").catch(() => null);
      if (isAcceptingRef.current || isNavigatingRef.current) return;
      const allOrders = Array.isArray(ordersRes) ? ordersRes : ordersRes?.data || [];

      const openOrder = allOrders.find(
        (o: any) =>
          !dismissedOrderIdsRef.current.has(String(o.id)) &&
          (o.status === "searching_driver" || o.status === "ready_for_pickup") &&
          !o.courierId &&
          !o.courier_id &&
          !o.driver_id
      );

      if (openOrder) {
        setServerSyncOk(true);
        const mapped = mapBackendOffer({ ...openOrder, seconds_remaining: 15 });
        setIncomingOffers((prev) => {
          if (prev.some((p) => p.id === mapped.id)) return prev;
          playChime();
          return [mapped];
        });
        setDriverState("offer_received");
      } else if (driverStateRef.current === "offer_received") {
        setIncomingOffers([]);
        setDriverState("online_searching");
      }
    } catch {}
  }, [getDriverUserId, mapBackendOffer, playChime]);

  useEffect(() => {
    if (
      driverState === "offline" ||
      driverState === "delivered" ||
      isNavigating ||
      isAccepting
    ) {
      return;
    }
    checkNewOrders();
    const interval = setInterval(checkNewOrders, 2500);
    return () => clearInterval(interval);
  }, [driverState, isNavigating, isAccepting, checkNewOrders]);

  const handleDeclineOffer = async (offer: DriverOrder) => {
    const orderId = String(offer.orderId || offer.id);
    const offerId = String(offer.offerId || offer.id);
    dismissedOrderIdsRef.current.add(orderId);
    dismissedOrderIdsRef.current.add(offerId);
    localStorage.setItem(LS_DECLINED_KEY, JSON.stringify(Array.from(dismissedOrderIdsRef.current).slice(-100)));

    setIncomingOffers([]);
    setDriverState("online_searching");
    const uid = getDriverUserId();
    if (uid) {
      apiFetch(`/driver/offers/${offerId}/decline`, {
        method: "POST",
        body: JSON.stringify({ user_id: uid, order_id: orderId })
      }).catch(() => {});
    }
  };

  useEffect(() => {
    if (incomingOffers.length === 0 || isNavigating) return;
    const interval = setInterval(() => {
      setIncomingOffers((prev) => {
        const next = prev
          .map((item) => ({ ...item, remainingSeconds: item.remainingSeconds - 1 }))
          .filter((item) => {
            if (item.remainingSeconds <= 0) {
              dismissedOrderIdsRef.current.add(String(item.id));
              return false;
            }
            return true;
          });
        if (next.length === 0 && driverStateRef.current === "offer_received") {
          setDriverState("online_searching");
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [incomingOffers.length, isNavigating]);

  const handleAcceptOffer = async (offer: DriverOrder) => {
    if (isAcceptingRef.current) return;
    const orderId = String(offer.orderId || offer.id);
    const offerId = String(offer.offerId || offer.id);
    const uid = getDriverUserId();
    const courierFullName = user?.name || `${driverFirstName} ${driverLastName}`.trim() || "Coursier Foodi";

    setActiveTab("home");
    setIncomingOffers([]);
    setIsAccepting(true);
    isAcceptingRef.current = true;
    playChime();

    try {
      await apiFetch(`/driver/offers/${offerId}/accept`, {
        method: "POST",
        body: JSON.stringify({ user_id: uid, order_id: orderId })
      }).catch(() => {});

      await apiFetch("/orders/update", {
        method: "POST",
        body: JSON.stringify({
          id: orderId,
          order_id: orderId,
          status: "heading_to_restaurant",
          courier_id: uid,
          courierId: uid,
          driver_id: uid,
          courier_name: courierFullName,
          courierName: courierFullName
        })
      }).catch(() => {});
    } finally {
      setActiveOrder({ ...offer, id: orderId, orderId, offerId, status: "heading_to_restaurant" });
      setIsAccepting(false);
      isAcceptingRef.current = false;
      setDriverState("heading_to_restaurant");
      syncCourierOrders();
    }
  };

  const handleArrivedAtRestaurant = async () => {
    if (!activeOrder) return;
    const uid = getDriverUserId();
    const orderId = String(activeOrder.orderId || activeOrder.id);
    setDriverState("arrived_at_restaurant");
    apiFetch(`/driver/orders/${orderId}/arrive`, {
      method: "POST",
      body: JSON.stringify({ user_id: uid, order_id: orderId })
    }).catch(() => {});
    apiFetch("/orders/update", {
      method: "POST",
      body: JSON.stringify({ id: orderId, order_id: orderId, status: "arrived_at_restaurant" })
    }).catch(() => {});
  };

  const handleOrderPickedUp = async () => {
    if (!activeOrder) return;
    const cleanCode = pickupCodeInput.replace(/\D/g, "");
    if (cleanCode.length !== 4) {
      setPickupCodeError("Entrez le code à 4 chiffres.");
      return;
    }
    const uid = getDriverUserId();
    const orderId = String(activeOrder.orderId || activeOrder.id);
    setIsVerifyingCode(true);
    setPickupCodeError("");

    try {
      const res = await apiFetch<any>(`/driver/orders/${orderId}/pickup`, {
        method: "POST",
        body: JSON.stringify({ user_id: uid, order_id: orderId, pickup_code: cleanCode, code: cleanCode })
      });
      if (!res?.success) {
        setPickupCodeError(res?.message || "Code incorrect.");
        setIsVerifyingCode(false);
        return;
      }
      await apiFetch("/orders/update", {
        method: "POST",
        body: JSON.stringify({ id: orderId, order_id: orderId, status: "in_delivery" })
      }).catch(() => {});
      setIsVerifyingCode(false);
      setActiveOrder((prev) => (prev ? { ...prev, status: "in_delivery" } : prev));
      setDriverState("heading_to_customer");
      playChime();
    } catch (err: any) {
      setPickupCodeError(err?.message || "Code incorrect.");
      setIsVerifyingCode(false);
    }
  };

  const handleCompleteDelivery = async () => {
    if (!activeOrder) return;
    const uid = getDriverUserId();
    const orderId = String(activeOrder.orderId || activeOrder.id);

    setCompletedOrderSummary({
      fee: Number(activeOrder.deliveryFee || 25),
      restaurantName: activeOrder.restaurantName || "Restaurant Foodi",
      neighborhood: activeOrder.neighborhood || activeOrder.address || "Agadir",
      distance: routeDistance || "-- km"
    });

    localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
    localStorage.setItem(LS_DRIVER_STATE_KEY, "online_searching");
    setActiveOrder(null);
    setDriverState("delivered");
    playChime();

    apiFetch(`/driver/orders/${orderId}/deliver`, {
      method: "POST",
      body: JSON.stringify({ user_id: uid, order_id: orderId })
    }).catch(() => {});

    apiFetch("/orders/update", {
      method: "POST",
      body: JSON.stringify({ id: orderId, order_id: orderId, status: "delivered" })
    })
      .then(() => syncCourierOrders())
      .catch(() => {});
  };

  const handleLogout = () => {
    syncDriverOnlineState(false, latestLocationRef.current, true);
    localStorage.removeItem(LS_ONLINE_KEY);
    localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
    localStorage.removeItem(LS_DRIVER_STATE_KEY);
    logout();
    navigate("/login", { replace: true });
  };

  const isHeadingToRestaurant =
    driverState === "heading_to_restaurant" || driverState === "arrived_at_restaurant";

  const targetCoords: LatLng = useMemo(() => {
    if (isHeadingToRestaurant) {
      return [Number(activeOrder?.shopLat) || 30.4167, Number(activeOrder?.shopLng) || -9.6];
    }
    return [Number(activeOrder?.lat) || 30.4278, Number(activeOrder?.lng) || -9.5981];
  }, [isHeadingToRestaurant, activeOrder]);

  const targetLabel = isHeadingToRestaurant
    ? activeOrder?.restaurantName || "Restaurant"
    : activeOrder?.neighborhood || activeOrder?.customerName || "Client";

  const courierFullName = `${driverFirstName} ${driverLastName}`.trim();

  const currentTabTitle =
    activeTab === "home"
      ? "Carte & Courses"
      : activeTab === "deliveries"
      ? "Revenus & Historique"
      : "Mon Profil";

  return (
    <div className="glovo-driver-shell">
      <aside className="glovo-sidebar">
        <div className="glovo-sidebar-top">
          <Link
            to={isOrderActive ? "#" : "/"}
            onClick={(e) => isOrderActive && e.preventDefault()}
            className={`glovo-logo-link ${isOrderActive ? "locked" : ""}`}
          >
            <img src="/images/logohor.png" alt="Foodi" className="glovo-logo-img" />
            <span className="glovo-courier-tag">Courier</span>
          </Link>

          <div className="glovo-sidebar-kpis">
            <div className="glovo-sidebar-kpi-cell">
              <span className="glovo-sidebar-kpi-label">Gains du jour</span>
              <strong className="glovo-sidebar-kpi-val">{todayStats.earnings}.00 MAD</strong>
            </div>
            <div className="glovo-sidebar-kpi-divider" />
            <div className="glovo-sidebar-kpi-cell">
              <span className="glovo-sidebar-kpi-label">Courses</span>
              <strong className="glovo-sidebar-kpi-val">{todayStats.count}</strong>
            </div>
          </div>

          <nav className="glovo-nav">
            <button
              type="button"
              disabled={isOrderActive}
              onClick={() => {
                setActiveTab("home");
                if (driverState === "delivered") setDriverState("online_searching");
              }}
              className={`glovo-nav-btn ${activeTab === "home" ? "active" : ""} ${
                isOrderActive ? "locked" : ""
              }`}
            >
              <Navigation size={18} />
              <span>Carte & Courses</span>
            </button>

            <button
              type="button"
              disabled={isOrderActive}
              onClick={() => setActiveTab("deliveries")}
              className={`glovo-nav-btn ${activeTab === "deliveries" ? "active" : ""} ${
                isOrderActive ? "locked" : ""
              }`}
            >
              <PackageCheck size={18} />
              <span>Revenus & Historique</span>
            </button>

            <button
              type="button"
              disabled={isOrderActive}
              onClick={() => setActiveTab("profile")}
              className={`glovo-nav-btn ${activeTab === "profile" ? "active" : ""} ${
                isOrderActive ? "locked" : ""
              }`}
            >
              <User size={18} />
              <span>Mon Profil</span>
            </button>
          </nav>
        </div>

        <div className="glovo-sidebar-footer">
          <div className="glovo-courier-card-mini">
            <div className="glovo-avatar-circle">{driverFirstName.slice(0, 1).toUpperCase()}</div>
            <div className="glovo-courier-card-text">
              <div className="glovo-courier-card-name">{courierFullName}</div>
              <div className="glovo-courier-card-meta">
                {formatDriverRating(driverRating, 2, "Nouveau")} • Yamaha NMAX
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isOrderActive}
            onClick={handleLogout}
            className={`glovo-logout-btn ${isOrderActive ? "locked" : ""}`}
          >
            <LogOut size={16} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="glovo-workspace">
        <header className="glovo-topbar">
          <div className="glovo-topbar-left">
            {!isOrderActive && (
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                className="glovo-icon-circle-btn mobile-only"
                aria-label="Menu"
              >
                <Menu size={19} />
              </button>
            )}

            <Link
              to={isOrderActive ? "#" : "/"}
              onClick={(e) => isOrderActive && e.preventDefault()}
              className="glovo-mobile-brand"
            >
              <img src="/images/logohor.png" alt="Foodi" className="glovo-logo-img-sm" />
            </Link>

            <h1 className="glovo-topbar-page-title">{currentTabTitle}</h1>

            <div className="glovo-gps-pill" onClick={handleRecenter}>
              <span className={`glovo-gps-dot ${hasRealGpsFix ? "locked-fix" : "searching"}`} />
              <span>{hasRealGpsFix ? "GPS Actif" : "Recherche GPS..."}</span>
            </div>
          </div>

          <div className="glovo-topbar-right">
            <button
              type="button"
              onClick={() => !isOrderActive && setActiveTab("deliveries")}
              className="glovo-earnings-chip"
            >
              <Wallet size={15} />
              <span>{todayStats.earnings}.00 MAD</span>
              <span className="glovo-earnings-chip-sub">Aujourd'hui</span>
            </button>

            <div
              className={`glovo-status-badge ${
                isOrderActive ? "busy" : driverState !== "offline" ? "online" : "offline"
              }`}
            >
              <span className="glovo-status-pulse" />
              <span className="glovo-status-text-mobile-hide">
                {isOrderActive ? "En livraison" : driverState !== "offline" ? "En ligne" : "Hors ligne"}
              </span>
            </div>
          </div>
        </header>

        {geoPermissionState === "denied" && activeTab === "home" && (
          <div className="glovo-geo-warning">
            <AlertTriangle size={15} />
            <span>
              Localisation bloquée : autorisez la position dans les paramètres du site puis rechargez.
            </span>
          </div>
        )}

        {activeTab === "home" && (
          <DriverMapStage
            driverState={driverState}
            driverFirstName={driverFirstName}
            driverLocation={driverLocation}
            hasRealGpsFix={hasRealGpsFix}
            isNavigating={isNavigating}
            isHeadingToRestaurant={isHeadingToRestaurant}
            activeOrder={activeOrder}
            targetCoords={targetCoords}
            targetLabel={targetLabel}
            routeDistance={routeDistance}
            routeDuration={routeDuration}
            setRouteDistance={setRouteDistance}
            setRouteDuration={setRouteDuration}
            todayStats={todayStats}
            serverSyncOk={serverSyncOk}
            onlineMinutes={Math.floor(onlineSeconds / 60)}
            pickupCodeInput={pickupCodeInput}
            setPickupCodeInput={setPickupCodeInput}
            pickupCodeError={pickupCodeError}
            setPickupCodeError={setPickupCodeError}
            isVerifyingCode={isVerifyingCode}
            completedOrderSummary={completedOrderSummary}
            onRecenter={handleRecenter}
            onGoOnline={() => {
              playChime();
              localStorage.setItem(LS_ONLINE_KEY, "true");
              setDriverState("online_searching");
              handleRecenter();
              syncDriverOnlineState(true, latestLocationRef.current, true);
            }}
            onGoOffline={() => {
              if (isOrderActive) return;
              localStorage.setItem(LS_ONLINE_KEY, "false");
              setDriverState("offline");
              setServerSyncOk(false);
              syncDriverOnlineState(false, latestLocationRef.current, true);
            }}
            onRefreshOrders={() => {
              playChime();
              checkNewOrders();
            }}
            onOpenOrderDetails={() => setIsOrderDetailsOpen(true)}
            onArrivedAtRestaurant={handleArrivedAtRestaurant}
            onOrderPickedUp={handleOrderPickedUp}
            onArrivedAtCustomer={() => setDriverState("arrived_at_customer")}
            onCompleteDelivery={handleCompleteDelivery}
            onBackToHome={() => {
              setCompletedOrderSummary(null);
              setDriverState("online_searching");
            }}
          />
        )}

        {activeTab === "deliveries" && (
          <DriverDeliveriesTab
            deliveries={trackingDeliveries}
            courierFullName={courierFullName}
            driverUserId={verifiedUserId}
          />
        )}

        {activeTab === "profile" && (
          <DriverProfileTab
            driverFirstName={driverFirstName}
            driverLastName={driverLastName}
            driverPhone={driverPhone}
            driverEmail={driverEmail}
            vehBrand="Yamaha"
            vehModel="NMAX 155"
            vehEngine="155 cc"
            vehPlate="48291-A-33"
            cinNumber="J548291"
            licenseNumber="08/392817"
            rating={driverRating}
            accountStatus={user?.status}
            emailSuccessToast={emailSuccessToast}
            onOpenEmailModal={() => setIsEmailModalOpen(true)}
            onOpenPhoneModal={() => setIsPhoneModalOpen(true)}
            onSuccessSound={playChime}
          />
        )}
      </div>

      {isMobileSidebarOpen && !isOrderActive && (
        <>
          <div className="driver-mobile-drawer-overlay" onClick={() => setIsMobileSidebarOpen(false)} />
          <div className="glovo-mobile-drawer">
            <div>
              <div className="glovo-drawer-top">
                <img src="/images/logohor.png" alt="Foodi" className="glovo-logo-img-sm" />
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="glovo-icon-circle-btn"
                  aria-label="Fermer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="glovo-drawer-profile">
                <div className="glovo-avatar-circle">{driverFirstName.slice(0, 1).toUpperCase()}</div>
                <div>
                  <div className="glovo-courier-card-name">{courierFullName}</div>
                  <div className="glovo-courier-card-meta">
                    Coursier Foodi • {formatDriverRating(driverRating, 1, "Nouveau")}
                  </div>
                </div>
              </div>

              <nav className="glovo-nav">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("home");
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`glovo-nav-btn ${activeTab === "home" ? "active" : ""}`}
                >
                  <Navigation size={18} />
                  <span>Carte & Courses</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("deliveries");
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`glovo-nav-btn ${activeTab === "deliveries" ? "active" : ""}`}
                >
                  <PackageCheck size={18} />
                  <span>Revenus & Historique</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("profile");
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`glovo-nav-btn ${activeTab === "profile" ? "active" : ""}`}
                >
                  <User size={18} />
                  <span>Mon Profil</span>
                </button>
              </nav>
            </div>

            <button type="button" onClick={handleLogout} className="glovo-logout-btn">
              <LogOut size={16} />
              <span>Déconnexion</span>
            </button>
          </div>
        </>
      )}

      <DriverOffersModal
        showOffers={driverState === "offer_received"}
        incomingOffers={incomingOffers}
        onDeclineOffer={handleDeclineOffer}
        onAcceptOffer={handleAcceptOffer}
        isOrderDetailsOpen={isOrderDetailsOpen}
        activeOrder={activeOrder}
        onCloseOrderDetails={() => setIsOrderDetailsOpen(false)}
      />

      <EmailChangeModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        currentEmail={driverEmail}
        onSuccess={(newEmail) => {
          setDriverEmail(newEmail);
          setIsEmailModalOpen(false);
          setEmailSuccessToast(`E-mail mis à jour : ${newEmail}`);
          playChime();
          setTimeout(() => setEmailSuccessToast(""), 5000);
        }}
      />

      <PhoneChangeModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
        currentPhone={driverPhone}
        onSuccess={handlePhoneUpdateSuccess}
      />
    </div>
  );
};

export default DriverDashboardPage;