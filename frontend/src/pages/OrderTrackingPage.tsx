import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  ChefHat,
  Bike,
  Phone,
  MessageSquare,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Crosshair,
  Check,
  Store,
  User as UserIcon,
  ArrowLeft
} from "lucide-react";
import "../styles/restaurant.css";
import { HomeHeader } from "../components/HomeHeader";
import { trackOrder } from "../services/api";
import {
  DEFAULT_AVATAR,
  fetchProtectedAdminImage,
  revokeAdminBlobUrls
} from "../utils/adminImageUtils";
import type { LatLng } from "../types";

const AGADIR_BOUNDS: L.LatLngBoundsExpression = [
  [30.30, -9.82],
  [30.55, -9.42]
];

export const OrderTrackingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const truncateText = (text?: string, max: number = 32) => {
    if (!text) return "";
    return text.length > max ? text.slice(0, max) + "..." : text;
  };

  const [order, setOrder] = useState<any | null>(null);
  const [isValidToken, setIsValidToken] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [showReceiptDetails, setShowReceiptDetails] = useState(false);
  const [networkError, setNetworkError] = useState(false);

  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const courierMarkerRef = useRef<L.Marker | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastDriverPosRef = useRef<LatLng | null>(null);

  const isDelivered = useMemo(() => {
    if (!order) return false;
    return (
      order.status === "delivered" ||
      order.status === "completed" ||
      order.delivery_status === "delivered"
    );
  }, [order]);

  const isCancelledOrRejected = useMemo(() => {
    if (!order) return false;
    return order.status === "cancelled" || order.status === "rejected";
  }, [order]);

  const hasAssignedCourier = useMemo(() => {
    if (!order) return false;
    return Boolean(
      order.driver_id ||
        order.courierId ||
        order.courierName ||
        ["courier_assigned", "arrived_at_store", "picked_up", "delivered"].includes(
          order.delivery_status
        ) ||
        ["heading_to_restaurant", "arrived_at_restaurant", "in_delivery", "delivered"].includes(
          order.status
        )
    );
  }, [order]);

  const [courierPhotoBlobUrl, setCourierPhotoBlobUrl] = useState<string | null>(null);

  const rawCourierPhoto = useMemo(() => {
    if (!order || !hasAssignedCourier) return null;
    return (
      order.courierPhoto ??
      order.courier_photo ??
      order.driverPhoto ??
      order.driver_photo ??
      order.driver?.driverProfile?.avatar_path ??
      order.driver?.driver_profile?.avatar_path ??
      order.driver?.avatar_path ??
      order.driver?.avatar ??
      null
    );
  }, [order, hasAssignedCourier]);

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    if (!rawCourierPhoto) {
      setCourierPhotoBlobUrl(null);
      return;
    }

    fetchProtectedAdminImage(rawCourierPhoto)
      .then((url) => {
        if (!active) {
          if (url) revokeAdminBlobUrls([url]);
          return;
        }
        createdBlobUrl = url;
        setCourierPhotoBlobUrl(url);
      })
      .catch(() => {
        if (active) {
          setCourierPhotoBlobUrl(DEFAULT_AVATAR);
        }
      });

    return () => {
      active = false;
      if (createdBlobUrl) {
        revokeAdminBlobUrls([createdBlobUrl]);
      }
    };
  }, [rawCourierPhoto]);

  const restaurantMilestones = useMemo(() => {
    if (!order) return [];
    const st = String(order.status || "").toLowerCase();
    const raw = String(order.rawStatus || "").toLowerCase();
    const deliv = String(order.delivery_status || "").toLowerCase();

    const list: { key: string; label: string; done: boolean }[] = [
      { key: "received", label: "Commande reçue", done: true }
    ];

    const isInKitchen =
      [
        "accepted",
        "confirmed",
        "preparing",
        "in_prep",
        "searching_driver",
        "heading_to_restaurant",
        "arrived_at_restaurant",
        "ready_for_pickup",
        "in_delivery"
      ].includes(st) ||
      raw === "accepted" ||
      isDelivered;

    if (isInKitchen) {
      const isReadyOrPicked =
        st === "ready_for_pickup" ||
        deliv === "arrived_at_store" ||
        deliv === "picked_up" ||
        st === "in_delivery" ||
        isDelivered;

      list.push({
        key: "cooking",
        label: "En cuisine",
        done: isReadyOrPicked
      });

      if (isReadyOrPicked) {
        list.push({
          key: "ready",
          label:
            deliv === "picked_up" || st === "in_delivery" || isDelivered
              ? "Remise au livreur"
              : "Prête au comptoir",
          done: true
        });
      }
    }

    return list;
  }, [order, isDelivered]);

  const driverMilestones = useMemo(() => {
    if (!order) return [];
    const st = String(order.status || "").toLowerCase();
    const deliv = String(order.delivery_status || "").toLowerCase();

    const list: { key: string; label: string; done: boolean }[] = [];

    if (!hasAssignedCourier) {
      list.push({
        key: "searching",
        label: "Recherche d'un livreur proche",
        done: false
      });
      return list;
    }

    const arrivedAtShop =
      deliv === "arrived_at_store" ||
      st === "arrived_at_restaurant" ||
      deliv === "picked_up" ||
      st === "in_delivery" ||
      isDelivered;

    list.push({
      key: "to_restaurant",
      label: `${order.courierName || "Le livreur"} va au restaurant`,
      done: arrivedAtShop
    });

    if (arrivedAtShop) {
      const pickedUp = deliv === "picked_up" || st === "in_delivery" || isDelivered;
      list.push({
        key: "at_restaurant",
        label: "Arrivé au restaurant",
        done: pickedUp
      });

      if (pickedUp) {
        list.push({
          key: "in_delivery",
          label: "En route vers votre adresse",
          done: isDelivered
        });
      }
    }

    if (isDelivered) {
      list.push({
        key: "delivered",
        label: "Commande livrée",
        done: true
      });
    }

    return list;
  }, [order, hasAssignedCourier, isDelivered]);

  const liveHeadline = useMemo(() => {
    if (!order) return "";
    if (order.delivery_status === "picked_up" || order.status === "in_delivery") {
      return "Votre livreur est en route";
    }
    if (
      order.delivery_status === "arrived_at_store" ||
      order.status === "arrived_at_restaurant"
    ) {
      return "Livreur arrivé au restaurant";
    }
    if (hasAssignedCourier) {
      return `${order.courierName || "Le livreur"} va au restaurant`;
    }
    if (restaurantMilestones.length >= 2) {
      return "Préparation en cuisine";
    }
    return "En attente du restaurant";
  }, [order, hasAssignedCourier, restaurantMilestones.length]);

  const loadOrder = useCallback(async () => {
    if (!token) {
      setIsValidToken(false);
      setLoading(false);
      return;
    }

    try {
      const res: any = await trackOrder(token);
      const serverOrder = res?.order ?? res?.data ?? res;
      if (
        serverOrder &&
        (serverOrder.token === token ||
          String(serverOrder.id) === token ||
          String(serverOrder.order_number) === token)
      ) {
        setOrder(serverOrder);
        setIsValidToken(true);
        setLoading(false);
        setNetworkError(false);
        return;
      }
      setOrder(null);
      setIsValidToken(false);
      setLoading(false);
    } catch {
      setNetworkError(true);
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOrder();
    const pollInterval = setInterval(loadOrder, 2500);
    return () => clearInterval(pollInterval);
  }, [loadOrder]);

  const coords = useMemo(() => {
    if (!order) return null;
    const destLat = Number(order.lat ?? order.delivery_lat ?? order.delivery_latitude);
    const destLng = Number(order.lng ?? order.delivery_lng ?? order.delivery_longitude);
    const shopLat = Number(order.shopLat ?? order.restaurant_lat ?? order.latitude);
    const shopLng = Number(order.shopLng ?? order.restaurant_lng ?? order.longitude);

    if (!destLat || !destLng || !shopLat || !shopLng) return null;

    const rawCourierLat =
      order.courierLat ??
      order.driver_lat ??
      order.driver?.driver_profile?.current_latitude ??
      order.driver?.driverProfile?.current_latitude;
    const rawCourierLng =
      order.courierLng ??
      order.driver_lng ??
      order.driver?.driver_profile?.current_longitude ??
      order.driver?.driverProfile?.current_longitude;

    const courierLat = rawCourierLat ? Number(rawCourierLat) : null;
    const courierLng = rawCourierLng ? Number(rawCourierLng) : null;

    return {
      shop: [shopLat, shopLng] as LatLng,
      dest: [destLat, destLng] as LatLng,
      courier:
        courierLat && courierLng && courierLat !== 0 && courierLng !== 0
          ? ([courierLat, courierLng] as LatLng)
          : null
    };
  }, [order]);

  const animateCourierTo = useCallback((target: LatLng) => {
    const marker = courierMarkerRef.current;
    if (!marker) return;

    const start =
      lastDriverPosRef.current ||
      ([marker.getLatLng().lat, marker.getLatLng().lng] as LatLng);

    if (
      Math.abs(start[0] - target[0]) < 0.000005 &&
      Math.abs(start[1] - target[1]) < 0.000005
    ) {
      marker.setLatLng(target);
      lastDriverPosRef.current = target;
      return;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const duration = 1200;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      const lat = start[0] + (target[0] - start[0]) * ease;
      const lng = start[1] + (target[1] - start[1]) * ease;
      marker.setLatLng([lat, lng]);
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        lastDriverPosRef.current = target;
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    if (!coords || !mapContainerRef.current) return;
    if (isDelivered || isCancelledOrRejected) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
        minZoom: 12,
        maxZoom: 18,
        maxBounds: AGADIR_BOUNDS,
        maxBoundsViscosity: 1.0
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        minZoom: 12,
        subdomains: ["a", "b", "c"]
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);

      const logoHtml = order?.restaurantLogo
        ? `<img src="${order.restaurantLogo}" class="w-full h-full object-contain" alt="Restaurant" />`
        : `<span class="text-[10px] font-black text-[#0B1020]">R</span>`;

      const restaurantPin = L.divIcon({
        className: "foodi-pin-wrapper",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="w-8 h-8 rounded-full bg-white border-2 border-[#1E293B] shadow-md flex items-center justify-center p-1 overflow-hidden">
              ${logoHtml}
            </div>
            <div class="absolute -bottom-1 w-2 h-2 bg-[#1E293B] rotate-45"></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const housePin = L.divIcon({
        className: "foodi-dest-pin",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-8 h-8 rounded-full bg-[#FF5A00]/30 animate-ping"></div>
            <div class="w-7 h-7 rounded-full bg-[#FF5A00] border-3 border-white shadow-xl flex items-center justify-center">
              <div class="w-2.5 h-2.5 rounded-full bg-white"></div>
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const courierPin = L.divIcon({
        className: "foodi-courier-pin",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-12 h-12 rounded-full bg-[#FF5A00]/30 animate-ping"></div>
            <div class="w-10 h-10 rounded-full bg-[#18181B] border-2 border-white shadow-xl flex items-center justify-center text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });

      L.marker(coords.shop, { icon: restaurantPin }).addTo(map);
      L.marker(coords.dest, { icon: housePin }).addTo(map);

      const initialPos = coords.courier || coords.shop;
      const marker = L.marker(initialPos, { icon: courierPin });
      if (hasAssignedCourier && coords.courier) {
        marker.addTo(map);
        lastDriverPosRef.current = coords.courier;
      }
      courierMarkerRef.current = marker;

      const pointsToFit =
        hasAssignedCourier && coords.courier
          ? [coords.courier, coords.shop, coords.dest]
          : [coords.shop, coords.dest];
      map.fitBounds(L.latLngBounds(pointsToFit), { padding: [55, 55], maxZoom: 16 });

      mapInstanceRef.current = map;

      setTimeout(() => map.invalidateSize(), 300);
    }
  }, [coords, order?.restaurantLogo, isDelivered, isCancelledOrRejected, hasAssignedCourier]);

  useEffect(() => {
    if (!mapInstanceRef.current || !coords || !courierMarkerRef.current) return;

    if (hasAssignedCourier && coords.courier) {
      if (!mapInstanceRef.current.hasLayer(courierMarkerRef.current)) {
        courierMarkerRef.current.setLatLng(coords.courier);
        lastDriverPosRef.current = coords.courier;
        courierMarkerRef.current.addTo(mapInstanceRef.current);
      } else {
        animateCourierTo(coords.courier);
      }
    } else if (mapInstanceRef.current.hasLayer(courierMarkerRef.current)) {
      mapInstanceRef.current.removeLayer(courierMarkerRef.current);
    }
  }, [coords, hasAssignedCourier, animateCourierTo]);

  useEffect(() => {
    const onResize = () => mapInstanceRef.current?.invalidateSize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handleRecenter = () => {
    if (!mapInstanceRef.current || !coords) return;
    if (hasAssignedCourier && coords.courier) {
      mapInstanceRef.current.setView(coords.courier, 16, { animate: true });
    } else {
      mapInstanceRef.current.fitBounds(L.latLngBounds([coords.shop, coords.dest]), {
        padding: [55, 55],
        maxZoom: 16
      });
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/orders");
    }
  };

  const handleDragStart = (clientY: number) => {
    dragStartYRef.current = clientY;
    isDraggingRef.current = true;
  };

  const handleDragMove = (clientY: number) => {
    if (!isDraggingRef.current || dragStartYRef.current === null) return;
    const delta = clientY - dragStartYRef.current;
    setDragOffsetY(Math.max(-220, Math.min(220, delta)));
  };

  const handleDragEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (dragOffsetY < -45) {
      setSheetExpanded(true);
    } else if (dragOffsetY > 45) {
      setSheetExpanded(false);
    }
    setDragOffsetY(0);
    dragStartYRef.current = null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-11 h-11 rounded-full border-3 border-[#FF5A00]/20 border-t-[#FF5A00] animate-spin" />
        <p className="text-xs font-black text-[#0B1020] tracking-wide">
          Chargement du suivi en direct...
        </p>
      </div>
    );
  }

  if (!isValidToken || !order) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between p-4 sm:p-8">
        <div className="w-full max-w-md mx-auto my-auto p-6 sm:p-8 text-center space-y-5 bg-white rounded-3xl border border-[#0B1020]/8 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto ring-8 ring-red-50/50">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-[#0B1020]">
              Commande introuvable ou lien expiré
            </h1>
            <p className="text-xs text-[#7A8194] leading-relaxed">
              Le jeton de suivi sécurisé n'est pas reconnu ou la commande a été archivée.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <Link
              to="/orders"
              className="foodi-btn-primary w-full py-3 px-6 rounded-full text-xs font-black shadow-md cursor-pointer flex items-center justify-center"
            >
              Mes commandes
            </Link>
            <Link
              to="/restaurants"
              className="w-full py-3 px-6 rounded-full bg-[#F7F8FA] text-[#0B1020] text-xs font-bold hover:bg-[#eaeaea] transition-colors flex items-center justify-center"
            >
              Restaurants
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const orderReference = order.order_number || order.id;

  const formattedStreet = [order.street, order.neighborhood]
    .map((v) => (v || "").trim())
    .filter(Boolean)
    .join(", ");

  if (isDelivered) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between p-4 sm:p-8 font-sans text-[#0B1020]">
        <header className="max-w-[1400px] w-full mx-auto flex items-center justify-between pb-4">
          <button
            type="button"
            onClick={handleBack}
            className="h-9 px-3.5 rounded-full bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] text-xs font-bold inline-flex items-center gap-1.5 transition-colors border border-[#0B1020]/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour</span>
          </button>
          <Link
            to="/"
            className="h-9 px-4 rounded-full bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] text-xs font-bold flex items-center justify-center transition-colors border border-[#0B1020]/10"
          >
            Accueil
          </Link>
        </header>

        <div className="w-full max-w-lg mx-auto my-auto p-6 sm:p-8 text-center space-y-6 bg-white rounded-3xl border border-[#0B1020]/8 shadow-sm">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
            <svg className="w-20 h-20 text-[#12A150]" viewBox="0 0 52 52">
              <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="3" />
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14 27l8 8 16-16"
              />
            </svg>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#12A150] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 inline-block">
              Commande terminée
            </span>
            <h1 className="text-2xl font-black text-[#0B1020]">Cette commande a été livrée</h1>
            <p className="text-xs text-[#7A8194] leading-relaxed">
              Votre commande chez <strong className="text-[#0B1020]">{order.restaurantName}</strong> a été livrée avec succès.
            </p>
          </div>

          <div className="bg-[#F7F8FA] p-4 rounded-2xl border border-[#0B1020]/6 text-left space-y-2.5 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-[#0B1020]/6">
              <span className="text-[#7A8194]">Numéro de référence</span>
              <span className="font-mono font-black text-[#0B1020]">{orderReference}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-[#0B1020]/6">
              <span className="text-[#7A8194]">Établissement</span>
              <span className="font-bold text-[#0B1020]">{order.restaurantName}</span>
            </div>
            {(order.date || order.created_at) && (
              <div className="flex justify-between items-center pb-2 border-b border-[#0B1020]/6">
                <span className="text-[#7A8194]">Date de commande</span>
                <span className="font-bold text-[#0B1020]">{order.date || order.created_at}</span>
              </div>
            )}
            <div className="flex justify-between items-center pb-2 border-b border-[#0B1020]/6">
              <span className="text-[#7A8194]">Total réglé</span>
              <span className="font-black text-[#FF5A00]">
                {order.total} DH ({order.paymentLabel || (order.paymentMethod === "cash" ? "Espèces" : "Carte")})
              </span>
            </div>
            {formattedStreet && (
              <div className="flex justify-between items-start pt-0.5">
                <span className="text-[#7A8194]">Lieu de livraison</span>
                <span className="font-semibold text-[#0B1020] text-right max-w-[200px]">
                  {formattedStreet}
                </span>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/orders"
              className="foodi-btn-primary flex-1 py-3 px-6 rounded-full text-xs font-black shadow-md cursor-pointer flex items-center justify-center"
            >
              Mes commandes
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto py-3 px-5 rounded-full bg-[#F7F8FA] text-[#0B1020] text-xs font-bold hover:bg-[#eaeaea] transition-colors text-center flex items-center justify-center"
            >
              Accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isCancelledOrRejected) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between p-4 sm:p-8 font-sans text-[#0B1020]">
        <header className="max-w-[1400px] w-full mx-auto flex items-center justify-between pb-4">
          <button
            type="button"
            onClick={handleBack}
            className="h-9 px-3.5 rounded-full bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] text-xs font-bold inline-flex items-center gap-1.5 transition-colors border border-[#0B1020]/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour</span>
          </button>
          <Link
            to="/"
            className="h-9 px-4 rounded-full bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] text-xs font-bold flex items-center justify-center transition-colors border border-[#0B1020]/10"
          >
            Accueil
          </Link>
        </header>

        <div className="w-full max-w-lg mx-auto my-auto p-6 sm:p-8 text-center space-y-6 bg-white rounded-3xl border border-[#0B1020]/8 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto ring-8 ring-red-50/50">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-red-600 bg-red-50 px-3 py-1 rounded-full border border-red-200 inline-block">
              {order.status === "rejected" ? "Commande refusée" : "Commande annulée"}
            </span>
            <h1 className="text-2xl font-black text-[#0B1020]">Suivi en direct non disponible</h1>
            <p className="text-xs text-[#7A8194] leading-relaxed">
              {order.status === "rejected"
                ? `L'établissement ${order.restaurantName} n'a pas pu accepter votre commande.`
                : "Cette commande a été annulée."}
            </p>
          </div>

          <div className="bg-[#F7F8FA] p-4 rounded-2xl border border-[#0B1020]/6 text-left space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-[#7A8194]">Numéro de référence</span>
              <span className="font-mono font-black text-[#0B1020]">{orderReference}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#7A8194]">Établissement</span>
              <span className="font-bold text-[#0B1020]">{order.restaurantName}</span>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/restaurants"
              className="foodi-btn-primary flex-1 py-3 px-6 rounded-full text-xs font-black shadow-md cursor-pointer flex items-center justify-center"
            >
              Restaurants
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto py-3 px-5 rounded-full bg-[#F7F8FA] text-[#0B1020] text-xs font-bold hover:bg-[#eaeaea] transition-colors text-center flex items-center justify-center"
            >
              Accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const renderOrderDetailsPanel = () => (
    <div className="space-y-4">
      <div className="bg-[#111318] text-white rounded-3xl p-5 shadow-lg space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block">
              N° Commande
            </span>
            <h2 className="text-lg sm:text-xl font-black tracking-tight text-white tabular-nums mt-0.5">
              {orderReference}
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 text-xs font-black text-white">
            <span className="w-2 h-2 rounded-full bg-[#FF5A00] animate-ping" />
            <span>
              {order.arrivalTime
                ? `~${order.arrivalTime}`
                : order.totalTime
                ? `~${order.totalTime} min`
                : "En cours"}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
          <div>
            <span className="text-[10px] text-white/55 block">Restaurant</span>
            <span className="font-bold text-white truncate block mt-0.5">
              {order.restaurantName}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-white/55 block">Destination</span>
            <span className="font-bold text-white truncate block mt-0.5">
              {truncateText(formattedStreet || order.address, 26)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/6 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
            <ChefHat className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
              Restaurant
            </span>
            <h3 className="text-sm font-black text-[#0B1020]">{order.restaurantName}</h3>
          </div>
        </div>

        <div className="pl-2 pt-1 space-y-3">
          {restaurantMilestones.map((m, idx) => {
            const isLast = idx === restaurantMilestones.length - 1;
            return (
              <div key={m.key} className="relative flex items-start gap-3">
                {!isLast && (
                  <span className="absolute left-[9px] top-5 bottom-[-14px] w-0.5 bg-[#FF5A00]" />
                )}
                <span
                  className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    m.done
                      ? "bg-[#12A150] text-white"
                      : "bg-[#FF5A00] text-white ring-4 ring-[#FF5A00]/20"
                  }`}
                >
                  {m.done ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  )}
                </span>
                <span
                  className={`text-xs ${
                    m.done ? "font-semibold text-[#7A8194]" : "font-black text-[#0B1020]"
                  }`}
                >
                  {m.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/6 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#111318] text-white flex items-center justify-center shrink-0">
            <Bike className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
              Livreur
            </span>
            <h3 className="text-sm font-black text-[#0B1020]">
              {hasAssignedCourier && order.courierName
                ? order.courierName
                : "Attribution en cours"}
            </h3>
          </div>
        </div>

        <div className="pl-2 pt-1 space-y-3">
          {driverMilestones.map((m, idx) => {
            const isLast = idx === driverMilestones.length - 1;
            return (
              <div key={m.key} className="relative flex items-start gap-3">
                {!isLast && (
                  <span className="absolute left-[9px] top-5 bottom-[-14px] w-0.5 bg-[#111318]" />
                )}
                <span
                  className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    m.done
                      ? "bg-[#12A150] text-white"
                      : "bg-[#111318] text-white ring-4 ring-[#111318]/15"
                  }`}
                >
                  {m.done ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#FF5A00] animate-ping" />
                  )}
                </span>
                <span
                  className={`text-xs ${
                    m.done ? "font-semibold text-[#7A8194]" : "font-black text-[#0B1020]"
                  }`}
                >
                  {m.label}
                </span>
              </div>
            );
          })}
        </div>

        {hasAssignedCourier && order.courierName && (
          <div className="pt-3 border-t border-[#0B1020]/6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                {courierPhotoBlobUrl ? (
                  <img
                    src={courierPhotoBlobUrl}
                    alt={order.courierName}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_AVATAR;
                    }}
                    className="w-10 h-10 rounded-full object-cover border border-[#0B1020]/10"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#111318] text-white flex items-center justify-center font-black">
                    <Bike className="w-4 h-4" />
                  </div>
                )}
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#12A150] border-2 border-white" />
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-xs text-[#0B1020] truncate">
                  {order.courierName}
                </h4>
                <p className="text-[11px] text-[#7A8194] truncate">
                  Coursier Foodi{order.courierVehicle ? ` • ${order.courierVehicle}` : ""}
                </p>
              </div>
            </div>

            {order.courierPhone && (
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`tel:${order.courierPhone}`}
                  className="w-9 h-9 rounded-full bg-[#FF5A00] hover:bg-[#e04f00] text-white flex items-center justify-center transition-transform hover:scale-105 shadow-sm"
                  title="Appeler le coursier"
                >
                  <Phone className="w-4 h-4" />
                </a>
                <a
                  href={`sms:${order.courierPhone}`}
                  className="w-9 h-9 rounded-full bg-[#111318] hover:bg-[#272A34] text-white flex items-center justify-center transition-transform hover:scale-105"
                  title="Envoyer un SMS"
                >
                  <MessageSquare className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {(formattedStreet || order.address || order.customerName || order.customerPhone) && (
        <div className="bg-white rounded-3xl p-5 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/6 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194]">
            Adresse de livraison
          </h3>

          <div className="rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6 divide-y divide-[#0B1020]/6">
            {(formattedStreet || order.address) && (
              <div className="p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-white text-[#FF5A00] flex items-center justify-center shrink-0 border border-[#0B1020]/5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold text-[#7A8194] block">
                    Rue
                  </span>
                  <p className="text-xs font-black text-[#0B1020] mt-0.5 leading-snug">
                    {formattedStreet || order.address}
                  </p>
                </div>
              </div>
            )}

            {(order.customerName || order.customerPhone) && (
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {order.customerName && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-white text-[#7A8194] flex items-center justify-center shrink-0 border border-[#0B1020]/5">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-[#7A8194] block">
                        Nom & Prénom
                      </span>
                      <span className="font-bold text-[#0B1020] truncate block">
                        {order.customerName}
                      </span>
                    </div>
                  </div>
                )}

                {order.customerPhone && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-white text-[#7A8194] flex items-center justify-center shrink-0 border border-[#0B1020]/5">
                      <Phone className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-[#7A8194] block">
                        Téléphone
                      </span>
                      <span className="font-bold text-[#0B1020] tabular-nums truncate block">
                        {order.customerPhone}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl p-5 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/6 space-y-3">
        <button
          type="button"
          onClick={() => setShowReceiptDetails(!showReceiptDetails)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6 p-1.5 flex items-center justify-center shrink-0">
              {order.restaurantLogo ? (
                <img
                  src={order.restaurantLogo}
                  alt={order.restaurantName}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Store className="w-4 h-4 text-[#FF5A00]" />
              )}
            </div>
            <div>
              <h4 className="font-black text-xs text-[#0B1020]">{order.restaurantName}</h4>
              <p className="text-[11px] text-[#7A8194]">
                {(order.items || []).length} article{(order.items || []).length > 1 ? "s" : ""} • Total :{" "}
                <strong className="text-[#0B1020]">{order.total} DH</strong>
              </p>
            </div>
          </div>
          {showReceiptDetails ? (
            <ChevronUp className="w-4 h-4 text-[#7A8194]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#7A8194]" />
          )}
        </button>

        {showReceiptDetails && (
          <div className="pt-3 border-t border-[#0B1020]/6 space-y-2 text-xs divide-y divide-[#0B1020]/6">
            {(order.items || []).map((it: any, idx: number) => (
              <div key={idx} className="pt-2 first:pt-0 flex justify-between gap-2">
                <span className="text-[#3B4256]">
                  <strong className="text-[#0B1020]">{it.quantity}x</strong> {it.name}
                  {it.options && (
                    <span className="block text-[10px] text-[#7A8194]">{it.options}</span>
                  )}
                </span>
                <span className="font-black text-[#0B1020] shrink-0">
                  {it.price * it.quantity} DH
                </span>
              </div>
            ))}
            <div className="pt-2 flex justify-between text-xs font-semibold text-[#7A8194]">
              <span>Sous-total</span>
              <span>{order.subtotal ?? order.total} DH</span>
            </div>
            <div className="pt-2 flex justify-between text-xs font-semibold text-[#7A8194]">
              <span>Frais de livraison</span>
              <span>
                {Number(order.deliveryFee) === 0 ? "Gratuit" : `${order.deliveryFee} DH`}
              </span>
            </div>
            <div className="pt-2 flex justify-between text-sm font-black text-[#0B1020]">
              <span>Total</span>
              <span className="text-[#FF5A00]">{order.total} DH</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full overflow-hidden bg-[#F7F8FA] flex flex-col font-sans text-[#0B1020]">
      <div className="lg:hidden">
        <HomeHeader title="Suivi en direct" showBackButton />
      </div>

      {networkError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs font-semibold text-amber-800 flex items-center justify-center gap-2 z-30">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          <span>Synchronisation réseau en cours...</span>
        </div>
      )}

      <div className="relative flex-1 flex flex-col lg:flex-row overflow-hidden">
        <div className="relative w-full h-full lg:flex-1 bg-[#E5E7EB]">
          {coords ? (
            <div ref={mapContainerRef} className="w-full h-full z-0" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-xs text-[#7A8194] p-6 text-center">
              <MapPin className="w-8 h-8 text-[#FF5A00] mb-2" />
              <p className="font-bold text-[#0B1020]">Coordonnées GPS en attente</p>
              <p>La carte s'affichera dès que les coordonnées seront synchronisées.</p>
            </div>
          )}

          <div className="absolute top-4 left-4 z-[900] flex items-center gap-2.5 max-w-[calc(100%-5rem)]">
            <button
              type="button"
              onClick={handleBack}
              title="Retour"
              className="hidden lg:flex w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#0B1020] shadow-md border border-[#0B1020]/8 items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-full shadow-md border border-[#0B1020]/8 flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF5A00] animate-ping shrink-0" />
              <span className="text-xs font-black text-[#0B1020] truncate">{liveHeadline}</span>
            </div>
          </div>

          <div className="absolute top-4 right-4 z-[900] flex items-center gap-2">
            {coords && (
              <button
                type="button"
                onClick={handleRecenter}
                title="Centrer la carte"
                className="w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#0B1020] shadow-md border border-[#0B1020]/8 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <aside className="hidden lg:block w-[460px] xl:w-[500px] h-full overflow-y-auto bg-[#F7F8FA] border-l border-[#0B1020]/8 p-6">
          {renderOrderDetailsPanel()}
        </aside>

        <div
          className="lg:hidden fixed inset-x-0 bottom-0 z-[1000] bg-[#111318] rounded-t-[32px] shadow-[0_-12px_40px_rgba(0,0,0,0.28)] flex flex-col transition-all duration-300 ease-out"
          style={{
            height: sheetExpanded ? "84vh" : "150px",
            transform: dragOffsetY !== 0 ? `translateY(${dragOffsetY}px)` : undefined
          }}
        >
          <div
            onTouchStart={(e) => handleDragStart(e.touches[0].clientY)}
            onTouchMove={(e) => handleDragMove(e.touches[0].clientY)}
            onTouchEnd={handleDragEnd}
            onClick={() => setSheetExpanded((prev) => !prev)}
            className="pt-3 pb-2 px-5 cursor-grab active:cursor-grabbing select-none shrink-0"
          >
            <div className="w-11 h-1.5 rounded-full bg-white/25 mx-auto mb-3" />

            <div className="flex items-center justify-between gap-3 text-white">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold text-white/55 block">
                  N° Commande • {orderReference}
                </span>
                <h2 className="text-base font-black text-white truncate">
                  {liveHeadline}
                </h2>
              </div>

              <span className="px-3 py-1 rounded-full bg-white/12 text-xs font-black text-[#FF5A00] shrink-0">
                {order.arrivalTime
                  ? `~${order.arrivalTime}`
                  : order.totalTime
                  ? `~${order.totalTime} min`
                  : "En cours"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="bg-white/8 border border-white/10 rounded-2xl px-3 py-2 flex items-center gap-2 min-w-0">
                <ChefHat className="w-4 h-4 text-[#FF5A00] shrink-0" />
                <span className="text-[11px] font-bold text-white truncate">
                  {restaurantMilestones[restaurantMilestones.length - 1]?.label}
                </span>
              </div>

              <div className="bg-white/8 border border-white/10 rounded-2xl px-3 py-2 flex items-center gap-2 min-w-0">
                <Bike className="w-4 h-4 text-white shrink-0" />
                <span className="text-[11px] font-bold text-white truncate">
                  {driverMilestones[driverMilestones.length - 1]?.label}
                </span>
              </div>
            </div>

            {!sheetExpanded && (
              <p className="text-center text-[10px] font-bold text-white/45 mt-2.5 flex items-center justify-center gap-1">
                <ChevronUp className="w-3 h-3" />
                <span>Glissez vers le haut pour les détails</span>
              </p>
            )}
          </div>

          {sheetExpanded && (
            <div className="flex-1 overflow-y-auto bg-[#F7F8FA] rounded-t-[28px] p-4 pb-8 mt-1">
              {renderOrderDetailsPanel()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderTrackingPage;