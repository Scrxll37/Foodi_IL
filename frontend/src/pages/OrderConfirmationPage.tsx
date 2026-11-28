import React, { useMemo, useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Bike,
  Check,
  ChefHat,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User as UserIcon,
  X,
  XCircle
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Restaurant } from "../types";
import { HomeHeader } from "../components/HomeHeader";
import {
  createOrder,
  fetchRestaurants,
  fetchTarifs,
  PlatformTarifs
} from "../services/api";

const CONFIRMATION_TIMEOUT_SECONDS = 60;
const MIN_ANIMATION_MS = 5000;
const API_BASE = (import.meta as any).env?.VITE_API_URL || "/api";

const VisaIcon: React.FC = () => (
  <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-[#1434CB] text-white font-sans font-black italic text-[11px] tracking-wider leading-none shadow-2xs select-none">
    VISA
  </span>
);

export const OrderConfirmationPage: React.FC = () => {
  const navigate = useNavigate();
  const { cart, cartTotal, address, clearCart, user } = useApp();

  const [pageLoading, setPageLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash">("card");
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [animStage, setAnimStage] = useState<1 | 2 | 3>(1);
  const [animProgress, setAnimProgress] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(CONFIRMATION_TIMEOUT_SECONDS);
  const [statusLabel, setStatusLabel] = useState("");
  const [orderError, setOrderError] = useState<string | null>(null);
  const [rejectedReason, setRejectedReason] = useState<string | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [tarifs, setTarifs] = useState<PlatformTarifs | null>(null);

  const submittingLockRef = useRef<boolean>(false);
  const pendingRequestIdRef = useRef<string | null>(null);
  const isFinalizedRef = useRef<boolean>(false);
  const animStartTimeRef = useRef<number>(0);

  useEffect(() => {
    Promise.all([fetchRestaurants({ forceRefresh: true }), fetchTarifs()])
      .then(([restData, tarifData]) => {
        if (restData) setRestaurants(restData);
        if (tarifData) setTarifs(tarifData);
      })
      .finally(() => setPageLoading(false));
  }, []);

  // Cancel ephemeral pending alert (NOT in DB) if user closes tab while waiting
  useEffect(() => {
    if (!isPlacingOrder) return;

    window.history.pushState(null, "", window.location.href);

    const handlePopState = () => {
      window.history.pushState(null, "", window.location.href);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const handlePageHide = () => {
      if (pendingRequestIdRef.current && !isFinalizedRef.current) {
        navigator.sendBeacon?.(
          `${API_BASE}/orders/pending-request/${pendingRequestIdRef.current}/cancel`
        );
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [isPlacingOrder]);

  useEffect(() => {
    if (!isPlacingOrder || animStage === 3) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlacingOrder, animStage]);

  // Smooth 60fps progress bar
  useEffect(() => {
    if (!isPlacingOrder) {
      setAnimProgress(0);
      return;
    }

    let rafId: number;
    const tick = () => {
      const elapsed = Date.now() - animStartTimeRef.current;
      if (isFinalizedRef.current) {
        const pct = Math.min(100, Math.round((elapsed / MIN_ANIMATION_MS) * 100));
        setAnimProgress(pct);
      } else {
        const pct = Math.min(78, Math.round((1 - Math.exp(-elapsed / 1800)) * 80));
        setAnimProgress(pct);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlacingOrder]);

  const currentRestaurant = useMemo(() => {
    if (cart.length === 0) return null;
    const first = cart[0];
    return (
      restaurants.find(
        (r) =>
          String(r.id) === String(first.restaurantId) ||
          r.name.toLowerCase().trim() === (first.restaurantName || "").toLowerCase().trim()
      ) || null
    );
  }, [cart, restaurants]);

  const haversineDist = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(2));
  };

  const closestBranch = useMemo(() => {
    if (!currentRestaurant) return null;
    const uLat = Number(address?.lat || 0);
    const uLng = Number(address?.lng || 0);
    const uHood = (address?.neighborhood || "").toLowerCase().trim();

    if (currentRestaurant.branches && currentRestaurant.branches.length > 0) {
      const openBranches = currentRestaurant.branches.filter((b) => b.isOpen !== false);
      const pool = openBranches.length > 0 ? openBranches : currentRestaurant.branches;

      if (uHood) {
        const byNeighborhood = pool.find((b) => {
          const bHood = (b.neighborhood || "").toLowerCase().trim();
          const bName = (b.name || "").toLowerCase().trim();
          return (
            (bHood && (uHood.includes(bHood) || bHood.includes(uHood))) ||
            (bName && bName.includes(uHood))
          );
        });
        if (byNeighborhood) return byNeighborhood;
      }

      if (uLat && uLng) {
        const withCoords = pool.filter((b) => Number(b.lat) !== 0 && Number(b.lng) !== 0);
        if (withCoords.length > 0) {
          return [...withCoords].sort(
            (a, b) =>
              haversineDist(uLat, uLng, Number(a.lat), Number(a.lng)) -
              haversineDist(uLat, uLng, Number(b.lat), Number(b.lng))
          )[0];
        }
      }

      return pool[0];
    }

    return {
      id: null,
      name: currentRestaurant.name,
      neighborhood: currentRestaurant.neighborhood || "",
      address: currentRestaurant.address || "",
      lat: currentRestaurant.lat,
      lng: currentRestaurant.lng
    };
  }, [currentRestaurant, address]);

  const {
    distanceKm,
    cookingTime,
    travelTime,
    totalTime,
    nowTimeStr,
    arrivalTime,
    maxTime
  } = useMemo(() => {
    const shopLat = closestBranch?.lat ?? currentRestaurant?.lat;
    const shopLng = closestBranch?.lng ?? currentRestaurant?.lng;
    const uLat = address?.lat;
    const uLng = address?.lng;

    const dist =
      shopLat && shopLng && uLat && uLng
        ? Math.max(1.0, haversineDist(uLat, uLng, shopLat, shopLng))
        : 2.0;

    const configuredPrep = Number(
      (closestBranch as any)?.avgPrepMinutes ?? currentRestaurant?.avgPrepMinutes ?? 0
    );
    const itemsCount = cart.reduce((acc, it) => acc + it.quantity, 0);
    const cook =
      configuredPrep > 0 ? configuredPrep : Math.min(25, 10 + Math.min(itemsCount * 2, 8));
    const travel = Math.max(7, Math.round(dist * 3.2));
    const total = cook + travel;

    const now = new Date();
    const nowFormatted = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    const est = new Date(now);
    est.setMinutes(est.getMinutes() + total);
    const arrival = `${String(est.getHours()).padStart(2, "0")}:${String(
      est.getMinutes()
    ).padStart(2, "0")}`;

    const maxNow = new Date(est);
    maxNow.setMinutes(maxNow.getMinutes() + 10);
    const max = `${String(maxNow.getHours()).padStart(2, "0")}:${String(
      maxNow.getMinutes()
    ).padStart(2, "0")}`;

    return {
      distanceKm: dist,
      cookingTime: cook,
      travelTime: travel,
      totalTime: total,
      nowTimeStr: nowFormatted,
      arrivalTime: arrival,
      maxTime: max
    };
  }, [closestBranch, currentRestaurant, address, cart]);

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0;
    if (
      currentRestaurant &&
      currentRestaurant.deliveryFee !== undefined &&
      currentRestaurant.deliveryFee !== null
    ) {
      return Number(currentRestaurant.deliveryFee);
    }
    if (tarifs) {
      return Math.max(tarifs.minDeliveryFee, Math.round(distanceKm * tarifs.pricePerKm));
    }
    return 0;
  }, [cart.length, currentRestaurant, tarifs, distanceKm]);

  const grandTotal = cartTotal + deliveryFee;
  const totalItemsCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const formattedStreet = useMemo(() => {
    if (!address) return "";
    const parts = [address.street, address.neighborhood]
      .map((v) => (v || "").trim())
      .filter(Boolean);
    return parts.join(", ");
  }, [address]);

  const recipientName = useMemo(() => {
    const u = user as any;
    const full =
      u?.name ||
      [u?.firstName || u?.prenom, u?.lastName || u?.nom].filter(Boolean).join(" ");
    return (full || "").trim();
  }, [user]);

  const recipientPhone = useMemo(() => {
    const u = user as any;
    const a = address as any;
    return (u?.phone || a?.phone || "").trim();
  }, [user, address]);

  const handleOpenConfirmPrompt = () => {
    if (cart.length === 0 || isPlacingOrder || submittingLockRef.current) return;
    if (!address || (!address.neighborhood && !address.street)) {
      setOrderError("Veuillez choisir une adresse de livraison.");
      return;
    }
    if (!currentRestaurant) {
      setOrderError("Restaurant introuvable.");
      return;
    }
    setOrderError(null);
    setRejectedReason(null);
    setShowConfirmModal(true);
  };

  // Build full order payload
  const buildOrderPayload = (clientOrderToken: string) => {
    const resolvedCustomerId =
      user?.id ?? (user as any)?.userId ?? (user as any)?._id ?? null;

    return {
      token: clientOrderToken,
      customerId: resolvedCustomerId,
      userId: resolvedCustomerId,
      customerName: recipientName || user?.name || "Client",
      customerPhone: recipientPhone || user?.phone || "",
      customerEmail: user?.email || "",
      restaurantId: currentRestaurant!.id,
      restaurantName: currentRestaurant!.name,
      branchId: closestBranch?.id ?? null,
      status: "accepted",
      paymentMethod,
      subtotal: cartTotal,
      deliveryFee,
      total: grandTotal,
      cookingTime,
      travelTime,
      neighborhood: address!.neighborhood || "",
      street: address!.street || "",
      buildingNameNumber: address!.buildingNameNumber || "",
      floorNumber: address!.floorNumber || "",
      doorNumber: address!.doorNumber || "",
      instructions: address!.instructions || "",
      lat: address!.lat,
      lng: address!.lng,
      items: cart.map((it) => ({
        dishId: it.id,
        name: it.name,
        quantity: it.quantity,
        price: it.price,
        selectedOptions: it.selectedOptions,
        options: it.selectedOptions
          ? Object.values(it.selectedOptions).filter(Boolean).join(", ")
          : "",
        image: it.image
      }))
    };
  };

  const handlePlaceOrder = async () => {
    // Synchronous guard prevents duplicate requests even if clicked multiple times in <10ms
    if (submittingLockRef.current || isPlacingOrder) return;
    submittingLockRef.current = true;
    setShowConfirmModal(false);

    if (cart.length === 0) {
      submittingLockRef.current = false;
      return;
    }
    if (!address || (!address.neighborhood && !address.street)) {
      submittingLockRef.current = false;
      setOrderError("Veuillez choisir une adresse de livraison.");
      return;
    }
    if (!currentRestaurant) {
      submittingLockRef.current = false;
      setOrderError("Restaurant introuvable.");
      return;
    }

    const animStartedAt = Date.now();
    animStartTimeRef.current = animStartedAt;

    // Single unique idempotency token for this submission
    const clientOrderToken = `trk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    setOrderError(null);
    setRejectedReason(null);
    setIsPlacingOrder(true);
    setAnimStage(1);
    setSecondsLeft(CONFIRMATION_TIMEOUT_SECONDS);
    isFinalizedRef.current = false;
    pendingRequestIdRef.current = null;
    setStatusLabel(`Envoi à ${currentRestaurant.name}...`);

    const isAutoAccept = Boolean(
      (closestBranch as any)?.autoAcceptOrders ??
        (closestBranch as any)?.auto_accept_orders ??
        currentRestaurant.autoAcceptOrders ??
        (currentRestaurant as any).auto_accept_orders
    );

    const payload = buildOrderPayload(clientOrderToken);

    try {
      // Stage 1 brief visual beat (1.1s)
      await new Promise((r) => setTimeout(r, 1100));
      setAnimStage(2);

      let orderToken: string | undefined;

      if (isAutoAccept) {
        // ============================================================
        // CASE A: AUTO-ACCEPT IS ON -> INSERT DIRECTLY INTO DB NOW
        // ============================================================
        setStatusLabel(`${currentRestaurant.name} confirme votre commande...`);

        const rawCreated: any = await createOrder(payload);
        const createdOrder: any = rawCreated?.order ?? rawCreated?.data ?? rawCreated;
        orderToken = createdOrder?.token || clientOrderToken;

        if (!orderToken) {
          throw new Error("Erreur de connexion avec le serveur.");
        }

        // Keep stage 2 visible for 1.5s before stage 3 checkmark
        await new Promise((r) => setTimeout(r, 1500));
      } else {
        // ============================================================
        // CASE B: AUTO-ACCEPT IS OFF -> SEND PENDING REQUEST ALERT
        // ============================================================
        setStatusLabel(`En attente de confirmation de ${currentRestaurant.name}...`);

        const reqRes = await fetch(`${API_BASE}/orders/pending-request`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!reqRes.ok) {
          throw new Error("Impossible d'envoyer la demande au restaurant.");
        }

        const reqData = await reqRes.json();
        const requestId: string = reqData?.requestId || reqData?.token || reqData?.id;
        if (!requestId) {
          throw new Error("Identifiant de demande invalide.");
        }
        pendingRequestIdRef.current = requestId;

        const deadline = Date.now() + CONFIRMATION_TIMEOUT_SECONDS * 1000;
        let decision: "pending" | "accepted" | "rejected" = "pending";
        let acceptedOrder: any = null;

        while (decision === "pending") {
          if (Date.now() >= deadline) {
            fetch(`${API_BASE}/orders/pending-request/${requestId}/cancel`, {
              method: "POST"
            }).catch(() => {});
            submittingLockRef.current = false;
            setIsPlacingOrder(false);
            setRejectedReason(
              `${currentRestaurant.name} n'a pas répondu à temps. Votre commande n'a pas été enregistrée.`
            );
            return;
          }

          await new Promise((r) => setTimeout(r, 1500));

          const pollRes = await fetch(`${API_BASE}/orders/pending-request/${requestId}`);
          if (pollRes.ok) {
            const pollData = await pollRes.json();
            const st = String(pollData?.status || "pending").toLowerCase();
            if (st === "accepted") {
              decision = "accepted";
              acceptedOrder = pollData?.order ?? pollData?.data ?? null;
            } else if (st === "rejected" || st === "cancelled") {
              decision = "rejected";
            }
          }
        }

        // Restaurant clicked REJECT -> show rejected screen, ZERO DB rows created
        if (decision === "rejected") {
          pendingRequestIdRef.current = null;
          submittingLockRef.current = false;
          setIsPlacingOrder(false);
          setRejectedReason(
            `${currentRestaurant.name} a refusé votre commande. Aucun montant n'a été débité.`
          );
          return;
        }

        // Restaurant clicked ACCEPT -> backend already persisted it to DB! Do NOT call createOrder() again.
        orderToken = acceptedOrder?.token || requestId;
      }

      // ============================================================
      // FINALIZE: FULL 5-SECOND ANIMATION -> REDIRECT TO /track/:token
      // ============================================================
      isFinalizedRef.current = true;
      pendingRequestIdRef.current = null;
      setAnimStage(3);
      setStatusLabel("Commande acceptée !");

      const elapsed = Date.now() - animStartedAt;
      const remainingWait = Math.max(1400, MIN_ANIMATION_MS - elapsed);

      setTimeout(() => {
        clearCart();
        submittingLockRef.current = false;
        setIsPlacingOrder(false);
        navigate(`/track/${orderToken}`, { replace: true });
      }, remainingWait);
    } catch (err: any) {
      pendingRequestIdRef.current = null;
      submittingLockRef.current = false;
      setIsPlacingOrder(false);
      setOrderError(err?.message || "Impossible de valider la commande.");
    }
  };

  if (pageLoading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 rounded-full border-3 border-[#FF5A00]/20 border-t-[#FF5A00] animate-spin" />
      </div>
    );
  }

  /* =========================================================
     ORDER REJECTED SCREEN (NOTHING INSERTED IN DB)
     ========================================================= */
  if (rejectedReason) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center p-5 text-[#0B1020]">
        <div className="max-w-sm w-full bg-white rounded-[32px] p-7 sm:p-8 shadow-[0_20px_60px_-15px_rgba(11,16,32,0.09)] border border-red-100 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto ring-8 ring-red-50/60">
            <XCircle className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="inline-block text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-red-50 text-red-600">
              Commande refusée
            </span>
            <h1 className="text-xl font-black text-[#0B1020] tracking-tight">
              Commande non acceptée
            </h1>
            <p className="text-xs text-[#7A8194] leading-relaxed">{rejectedReason}</p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setRejectedReason(null)}
              className="foodi-btn-primary w-full py-3.5 rounded-full text-xs font-black shadow-md shadow-[#FF5A00]/25 cursor-pointer"
            >
              Réessayer
            </button>
            <Link
              to="/restaurants"
              className="w-full py-2.5 text-xs font-bold text-[#7A8194] hover:text-[#0B1020] transition-colors inline-block"
            >
              Choisir un autre restaurant
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
     5-SECOND CHOREOGRAPHED ORDER TRANSITION -> DIRECT TRACKING REDIRECT
     ========================================================= */
  if (isPlacingOrder) {
    const isConfirmed = animStage === 3;
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center p-5 select-none text-[#0B1020] overflow-hidden">
        <style>{`
          @keyframes stageReveal {
            0% { opacity: 0; transform: translateY(16px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes sonarWave {
            0% { transform: scale(0.85); opacity: 0.7; }
            80% { transform: scale(1.75); opacity: 0; }
            100% { transform: scale(1.75); opacity: 0; }
          }
          @keyframes orbitSpin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes checkSpring {
            0% { transform: scale(0.5); opacity: 0; }
            65% { transform: scale(1.08); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
          @keyframes drawStroke {
            to { stroke-dashoffset: 0; }
          }
          @keyframes shimmerSlide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(200%); }
          }
          .stage-card-in {
            animation: stageReveal 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          .sonar-1 { animation: sonarWave 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
          .sonar-2 { animation: sonarWave 2.2s cubic-bezier(0.22, 1, 0.36, 1) 0.75s infinite; }
          .sonar-3 { animation: sonarWave 2.2s cubic-bezier(0.22, 1, 0.36, 1) 1.5s infinite; }
          .orbit-ring { animation: orbitSpin 3.2s linear infinite; }
          .check-spring { animation: checkSpring 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
          .circle-draw {
            stroke-dasharray: 166;
            stroke-dashoffset: 166;
            animation: drawStroke 0.6s cubic-bezier(0.65, 0, 0.45, 1) forwards;
          }
          .check-draw {
            stroke-dasharray: 48;
            stroke-dashoffset: 48;
            animation: drawStroke 0.38s cubic-bezier(0.65, 0, 0.45, 1) 0.35s forwards;
          }
          .bar-shimmer {
            animation: shimmerSlide 1.6s ease-in-out infinite;
          }
        `}</style>

        <div className="max-w-sm w-full bg-white rounded-[34px] p-7 sm:p-8 shadow-[0_24px_64px_-16px_rgba(11,16,32,0.12)] border border-[#0B1020]/6 text-center space-y-7 stage-card-in">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7A8194] bg-[#F7F8FA] px-3 py-1.5 rounded-full">
              <Lock className="w-3 h-3 text-[#FF5A00]" />
              <span>Ne quittez pas</span>
            </span>

            {!isConfirmed ? (
              <span
                className={`font-mono text-xs font-black px-3 py-1.5 rounded-full transition-colors ${
                  secondsLeft <= 15
                    ? "bg-red-50 text-red-600"
                    : "bg-[#FFF3EA] text-[#FF5A00]"
                }`}
              >
                00:{String(secondsLeft).padStart(2, "0")}
              </span>
            ) : (
              <span className="font-mono text-xs font-black px-3 py-1.5 rounded-full bg-emerald-50 text-[#12A150]">
                100%
              </span>
            )}
          </div>

          <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
            {!isConfirmed ? (
              <>
                <span className="absolute inset-0 rounded-full bg-[#FF5A00]/20 sonar-1" />
                <span className="absolute inset-0 rounded-full bg-[#FF5A00]/15 sonar-2" />
                <span className="absolute inset-0 rounded-full bg-[#FF5A00]/10 sonar-3" />

                <div className="absolute inset-2 rounded-full border-2 border-dashed border-[#FF5A00]/40 orbit-ring" />

                <div className="relative w-21 h-21 rounded-full bg-white border-2 border-[#FF5A00]/25 shadow-lg p-2.5 flex items-center justify-center z-10 overflow-hidden transition-transform duration-500">
                  {currentRestaurant?.logo ? (
                    <img
                      src={currentRestaurant.logo}
                      alt={currentRestaurant.name}
                      className="w-full h-full object-contain rounded-full"
                    />
                  ) : (
                    <Store className="w-9 h-9 text-[#FF5A00]" />
                  )}
                </div>

                <div className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-[#FF5A00] text-white flex items-center justify-center shadow-md z-20 transition-all duration-300">
                  {animStage === 1 ? (
                    <ShoppingBag className="w-4 h-4" />
                  ) : (
                    <ChefHat className="w-4 h-4 animate-bounce" />
                  )}
                </div>
              </>
            ) : (
              <div className="w-26 h-26 rounded-full bg-emerald-50 flex items-center justify-center check-spring ring-8 ring-emerald-50/70">
                <svg className="w-16 h-16 text-[#12A150]" viewBox="0 0 52 52">
                  <circle
                    className="circle-draw"
                    cx="26"
                    cy="26"
                    r="24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.2"
                  />
                  <path
                    className="check-draw"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 27l7 7 15-15"
                  />
                </svg>
              </div>
            )}
          </div>

          <div key={statusLabel} className="space-y-2 stage-card-in">
            <span
              className={`inline-block text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                isConfirmed
                  ? "bg-emerald-50 text-[#12A150]"
                  : "bg-[#FFF3EA] text-[#FF5A00]"
              }`}
            >
              {isConfirmed
                ? "Confirmée • Redirection"
                : animStage === 1
                ? "Étape 1 sur 3"
                : "Étape 2 sur 3"}
            </span>

            <h2 className="text-xl font-black text-[#0B1020] tracking-tight">
              {statusLabel}
            </h2>

            <p className="text-xs text-[#7A8194] leading-relaxed max-w-[260px] mx-auto">
              {isConfirmed
                ? "Ouverture du suivi en direct de votre commande..."
                : animStage === 1
                ? "Transmission sécurisée de votre panier au restaurant..."
                : "Le restaurant valide la réception avant de lancer la cuisine."}
            </p>
          </div>

          <div className="space-y-3.5">
            <div className="relative w-full h-2 rounded-full bg-[#F7F8FA] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ease-out relative overflow-hidden ${
                  isConfirmed ? "bg-[#12A150]" : "bg-[#FF5A00]"
                }`}
                style={{ width: `${animProgress}%` }}
              >
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent bar-shimmer" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-50 text-[#12A150] text-[11px] font-black transition-all">
                <Check className="w-3.5 h-3.5" />
                <span>Envoyée</span>
              </div>

              <div
                className={`flex-1 h-0.5 rounded-full transition-colors duration-500 ${
                  animStage >= 2 ? "bg-[#12A150]" : "bg-[#0B1020]/10"
                }`}
              />

              <div
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-black transition-all duration-300 ${
                  isConfirmed
                    ? "bg-emerald-50 text-[#12A150]"
                    : animStage === 2
                    ? "bg-[#FFF3EA] text-[#FF5A00] scale-105"
                    : "bg-[#F7F8FA] text-[#7A8194]"
                }`}
              >
                {isConfirmed ? (
                  <Check className="w-3.5 h-3.5" />
                ) : animStage === 2 ? (
                  <span className="w-2 h-2 rounded-full bg-[#FF5A00] animate-ping" />
                ) : null}
                <span>Restaurant</span>
              </div>

              <div
                className={`flex-1 h-0.5 rounded-full transition-colors duration-500 ${
                  isConfirmed ? "bg-[#12A150]" : "bg-[#0B1020]/10"
                }`}
              />

              <div
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-black transition-all duration-300 ${
                  isConfirmed
                    ? "bg-emerald-50 text-[#12A150] scale-105"
                    : "bg-[#F7F8FA] text-[#7A8194]"
                }`}
              >
                {isConfirmed && <Check className="w-3.5 h-3.5" />}
                <span>Suivi</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
     EMPTY CART STATE
     ========================================================= */
  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center p-5 text-[#0B1020]">
        <div className="max-w-sm w-full p-8 text-center space-y-4 bg-white rounded-[32px] shadow-xs border border-[#0B1020]/5">
          <div className="w-16 h-16 rounded-full bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black">Votre panier est vide</h1>
          <p className="text-xs text-[#7A8194]">
            Ajoutez des plats pour passer votre commande.
          </p>
          <Link
            to="/restaurants"
            className="foodi-btn-primary inline-flex py-3.5 px-7 rounded-full text-xs font-black"
          >
            Voir les restaurants
          </Link>
        </div>
      </div>
    );
  }

  /* =========================================================
     MAIN CHECKOUT PAGE
     ========================================================= */
  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col font-sans text-[#0B1020] pb-28 lg:pb-12">
      <style>{`
        @keyframes modalPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .confirm-modal-pop {
          animation: modalPop 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .checkout-header-guard header button:not([data-allow-checkout]),
        .checkout-header-guard header input,
        .checkout-header-guard header [role="search"],
        .checkout-header-guard header a:not([href="/"]):not([href="/myaddress"]) {
          pointer-events: none !important;
          opacity: 0.45;
          cursor: not-allowed !important;
        }
      `}</style>

      <div className="checkout-header-guard">
        <HomeHeader title="Validation" showBackButton={false} />
      </div>

      <main className="max-w-[1180px] w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 flex-1 space-y-5">
        {orderError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs font-bold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{orderError}</span>
          </div>
        )}

        {/* TOP ESTIMATED TIME BANNER */}
        <section
          className="relative overflow-hidden rounded-3xl bg-[#111318] text-white p-5 sm:p-7 shadow-[0_10px_28px_-10px_rgba(11,16,32,0.2)] border border-[#0B1020]/10"
          style={{
            backgroundImage: "url('/images/delivery-banner.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center"
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#111318]/90 via-[#111318]/78 to-[#111318]/65" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 backdrop-blur-xs text-[11px] font-bold text-white">
                <Clock className="w-3.5 h-3.5 text-[#FF5A00]" />
                <span>Temps estimé : ~{totalTime} min</span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Livraison entre {arrivalTime} et {maxTime}
              </h1>
            </div>

            <div className="w-full lg:w-[400px] bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs mb-3">
                <div>
                  <span className="text-[10px] font-medium text-white/65 block">
                    Maintenant
                  </span>
                  <span className="text-sm font-black text-white tabular-nums">
                    {nowTimeStr}
                  </span>
                </div>

                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-white tabular-nums">
                  ~{totalTime} min
                </span>

                <div className="text-right">
                  <span className="text-[10px] font-medium text-white/65 block">
                    Arrivée estimée
                  </span>
                  <span className="text-sm font-black text-white tabular-nums">
                    {arrivalTime}
                  </span>
                </div>
              </div>

              <div className="relative flex items-center justify-between py-1">
                <div className="absolute inset-x-2 h-1 bg-white/25 rounded-full" />
                <div className="absolute left-2 w-1/2 h-1 bg-[#FF5A00] rounded-full" />

                <span className="relative z-10 w-3.5 h-3.5 rounded-full bg-[#FF5A00] ring-4 ring-[#FF5A00]/30" />
                <span className="relative z-10 w-6 h-6 rounded-full bg-white text-[#111318] flex items-center justify-center shadow-xs">
                  <ChefHat className="w-3.5 h-3.5" />
                </span>
                <span className="relative z-10 w-6 h-6 rounded-full bg-white text-[#111318] flex items-center justify-center shadow-xs">
                  <Bike className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* MAIN 12-COLUMN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            {/* 1. Delivery Address Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black tracking-tight">Adresse de livraison</h2>
                <Link
                  to="/myaddress"
                  className="inline-flex items-center gap-1 text-xs font-black text-[#FF5A00] hover:underline"
                >
                  <span>Modifier</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              {formattedStreet ? (
                <div className="rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6 divide-y divide-[#0B1020]/6">
                  <div className="p-4 flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-full bg-white text-[#FF5A00] flex items-center justify-center shrink-0 shadow-2xs border border-[#0B1020]/5">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-[#7A8194] block">
                        Rue
                      </span>
                      <p className="text-sm font-black text-[#0B1020] mt-0.5 leading-snug">
                        {formattedStreet}
                      </p>
                    </div>
                  </div>

                  {(recipientName || recipientPhone) && (
                    <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {recipientName && (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-white text-[#0B1020] flex items-center justify-center shrink-0 border border-[#0B1020]/5">
                            <UserIcon className="w-3.5 h-3.5 text-[#7A8194]" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold text-[#7A8194] block">
                              Nom & Prénom
                            </span>
                            <span className="font-bold text-[#0B1020] truncate block">
                              {recipientName}
                            </span>
                          </div>
                        </div>
                      )}

                      {recipientPhone && (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-white text-[#0B1020] flex items-center justify-center shrink-0 border border-[#0B1020]/5">
                            <Phone className="w-3.5 h-3.5 text-[#7A8194]" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold text-[#7A8194] block">
                              Téléphone
                            </span>
                            <span className="font-bold text-[#0B1020] tabular-nums truncate block">
                              {recipientPhone}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/myaddress"
                  className="block p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-600"
                >
                  Sélectionnez une adresse de livraison pour continuer →
                </Link>
              )}
            </div>

            {/* 2. Payment Method Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_2px_14px_rgba(11,16,32,0.04)] border border-[#0B1020]/5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black tracking-tight">Moyen de paiement</h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#12A150]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Sécurisé</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("card")}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    paymentMethod === "card"
                      ? "border-[#FF5A00] bg-[#FFF3EA]/35"
                      : "border-[#0B1020]/6 bg-[#F7F8FA] hover:bg-[#F0F2F5]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <VisaIcon />
                    <div className="min-w-0">
                      <span className="text-xs font-black text-[#0B1020] block tabular-nums">
                        •••• 4829
                      </span>
                      <span className="text-[11px] text-[#7A8194] truncate block">
                        Carte enregistrée
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      paymentMethod === "card"
                        ? "border-[#FF5A00] bg-[#FF5A00] text-white"
                        : "border-[#0B1020]/20"
                    }`}
                  >
                    {paymentMethod === "card" && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash")}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    paymentMethod === "cash"
                      ? "border-[#12A150] bg-emerald-50/40"
                      : "border-[#0B1020]/6 bg-[#F7F8FA] hover:bg-[#F0F2F5]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        paymentMethod === "cash"
                          ? "bg-[#12A150] text-white"
                          : "bg-white text-[#7A8194]"
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-black block">Espèces</span>
                      <span className="text-[11px] text-[#7A8194] truncate block">
                        À la livraison
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      paymentMethod === "cash"
                        ? "border-[#12A150] bg-[#12A150] text-white"
                        : "border-[#0B1020]/20"
                    }`}
                  >
                    {paymentMethod === "cash" && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: STICKY PANIER */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgba(11,16,32,0.06)] border border-[#0B1020]/5 overflow-hidden flex flex-col">
              <div className="p-5 border-b border-[#0B1020]/6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/8 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                    {currentRestaurant?.logo ? (
                      <img
                        src={currentRestaurant.logo}
                        alt={currentRestaurant.name}
                        className="w-full h-full object-contain rounded-xl"
                      />
                    ) : (
                      <Store className="w-5 h-5 text-[#FF5A00]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#FF5A00] block">
                      Votre panier
                    </span>
                    <h2 className="text-base font-black text-[#0B1020] truncate">
                      {currentRestaurant?.name || cart[0]?.restaurantName}
                    </h2>
                    {closestBranch?.neighborhood && (
                      <p className="text-[11px] text-[#7A8194] truncate">
                        {closestBranch.neighborhood}
                      </p>
                    )}
                  </div>
                </div>

                <span className="text-xs font-black text-[#0B1020] bg-[#F7F8FA] px-3 py-1.5 rounded-full shrink-0">
                  {totalItemsCount} {totalItemsCount > 1 ? "articles" : "article"}
                </span>
              </div>

              <div className="p-5 divide-y divide-[#0B1020]/6 max-h-[340px] overflow-y-auto">
                {cart.map((item) => {
                  const lineTotal = item.price * item.quantity;
                  return (
                    <div
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-13 h-13 rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6 overflow-hidden shrink-0">
                          <img
                            src={item.image || "/images/cuisines/bigmac.png"}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#0B1020] text-white text-[10px] font-black leading-none">
                            {item.quantity}x
                          </span>
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-black text-[#0B1020] truncate">
                            {item.name}
                          </h3>
                          <p className="text-[11px] font-semibold text-[#7A8194]">
                            {item.price} DH / u
                          </p>
                          {item.selectedOptions &&
                            Object.keys(item.selectedOptions).length > 0 && (
                              <p className="text-[10px] text-[#3B4256] truncate">
                                {Object.values(item.selectedOptions).filter(Boolean).join(", ")}
                              </p>
                            )}
                        </div>
                      </div>

                      <span className="text-xs sm:text-sm font-black text-[#0B1020] shrink-0">
                        {lineTotal} DH
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="p-5 bg-[#FAF8F5] border-t border-[#0B1020]/6 space-y-4">
                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-[#7A8194]">
                    <span>Sous-total plats</span>
                    <span className="font-bold text-[#0B1020]">{cartTotal} DH</span>
                  </div>

                  <div className="flex justify-between text-[#7A8194]">
                    <span>Frais de livraison</span>
                    {deliveryFee === 0 ? (
                      <span className="font-black text-[#12A150]">Gratuite</span>
                    ) : (
                      <span className="font-bold text-[#0B1020]">{deliveryFee} DH</span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#0B1020]/8 flex items-baseline justify-between">
                    <span className="text-sm sm:text-base font-black text-[#0B1020]">
                      Total à payer
                    </span>
                    <span className="text-2xl font-black text-[#FF5A00]">
                      {grandTotal} DH
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPlacingOrder || !formattedStreet}
                  onClick={handleOpenConfirmPrompt}
                  className="hidden lg:flex foodi-btn-primary w-full py-4 rounded-full text-sm font-black shadow-lg shadow-[#FF5A00]/25 items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Confirmer la commande • {grandTotal} DH</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* MOBILE STICKY BOTTOM CHECKOUT BAR */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#0B1020]/8 px-4 py-3.5 shadow-[0_-8px_24px_rgba(11,16,32,0.06)]">
        <button
          type="button"
          disabled={isPlacingOrder || !formattedStreet}
          onClick={handleOpenConfirmPrompt}
          className="foodi-btn-primary w-full py-3.5 rounded-full text-sm font-black shadow-lg shadow-[#FF5A00]/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>Confirmer la commande • {grandTotal} DH</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* PRE-ORDER CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1020]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] p-6 shadow-2xl border border-[#0B1020]/8 space-y-5 confirm-modal-pop">
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full bg-[#F7F8FA] hover:bg-[#0B1020]/10 flex items-center justify-center text-[#7A8194] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-[#0B1020]">
                Êtes-vous sûr de vouloir commander ?
              </h3>
              <p className="text-xs text-[#7A8194] leading-relaxed">
                Votre commande chez{" "}
                <strong className="text-[#0B1020]">
                  {currentRestaurant?.name || cart[0]?.restaurantName}
                </strong>{" "}
                d'un total de <strong className="text-[#FF5A00]">{grandTotal} DH</strong> (
                {paymentMethod === "card" ? "Visa •••• 4829" : "Espèces"}) sera envoyée
                immédiatement.
              </p>
            </div>

            <div className="bg-[#F7F8FA] rounded-2xl p-3 text-xs flex items-center gap-2.5 text-[#3B4256]">
              <MapPin className="w-4 h-4 text-[#FF5A00] shrink-0" />
              <span className="truncate font-semibold">{formattedStreet}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="py-3.5 rounded-full bg-[#F7F8FA] hover:bg-[#0B1020]/8 text-xs font-black text-[#0B1020] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isPlacingOrder}
                onClick={handlePlaceOrder}
                className="foodi-btn-primary py-3.5 rounded-full text-xs font-black shadow-md shadow-[#FF5A00]/25 transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Oui, confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderConfirmationPage;