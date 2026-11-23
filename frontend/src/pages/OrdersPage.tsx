import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bike,
  MapPin,
  CheckCircle2,
  X,
  Copy,
  Check,
  ArrowRight,
  ShoppingBag,
  UtensilsCrossed,
  Clock,
  ChefHat,
  XCircle,
  Store,
  FileText
} from "lucide-react";
import { HomeHeader } from "../components/HomeHeader";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { Loader } from "../components/Loader";
import { OrderRecord, Restaurant } from "../types";
import {
  fetchOrders as loadOrdersFromApi,
  fetchRestaurants,
  fetchRestaurant
} from "../services/api";
import { useApp } from "../context/AppContext";

const COMPLETED_STATUSES = ["delivered", "completed"];
const TERMINAL_CANCELLED_STATUSES = ["cancelled", "rejected"];
const GENERIC_PLACEHOLDER_IMGS = [
  "/images/cuisines/bigmac.png",
  "images/cuisines/bigmac.png",
  "/images/placeholder.png",
  "/images/default-dish.png"
];

const normalizeText = (str?: string) =>
  (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .trim();

export const OrdersPage: React.FC = () => {
  const { user } = useApp();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [detailedMenusByRestId, setDetailedMenusByRestId] = useState<Record<string, any[]>>({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "ongoing" | "delivered">("all");
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const refreshOrders = useCallback(
    async (isInitial = false) => {
      if (isInitial) setInitialLoading(true);
      try {
        const list = await loadOrdersFromApi(
          user?.id ? String(user.id) : undefined,
          user?.phone || undefined,
          user?.email || undefined
        );
        setOrders(Array.isArray(list) ? list : []);
      } catch (err) {
        console.warn("Could not refresh orders from DB:", err);
      } finally {
        if (isInitial) setInitialLoading(false);
      }
    },
    [user?.id, user?.phone, user?.email]
  );

  useEffect(() => {
    refreshOrders(true);
    fetchRestaurants().then((list) => {
      if (Array.isArray(list)) setRestaurants(list);
    });

    const interval = setInterval(() => refreshOrders(false), 5000);
    return () => clearInterval(interval);
  }, [refreshOrders]);

  const findRestaurantForOrder = useCallback(
    (ord: any) => {
      return restaurants.find(
        (r) =>
          (ord.restaurant_id && String(r.id) === String(ord.restaurant_id)) ||
          (ord.restaurantId && String(r.id) === String(ord.restaurantId)) ||
          (ord.restaurantName &&
            normalizeText(r.name) === normalizeText(ord.restaurantName))
      );
    },
    [restaurants]
  );

  // Fetch full menu items for each restaurant appearing in the user's orders
  useEffect(() => {
    if (!orders.length || !restaurants.length) return;

    const restKeysToFetch = new Map<string, string>();
    orders.forEach((ord: any) => {
      const found = findRestaurantForOrder(ord);
      const rId = String(found?.id || ord.restaurant_id || ord.restaurantId || "");
      const fetchKey = String(found?.slug || rId);
      if (rId && fetchKey && !detailedMenusByRestId[rId]) {
        restKeysToFetch.set(rId, fetchKey);
      }
    });

    if (restKeysToFetch.size === 0) return;

    restKeysToFetch.forEach(async (fetchKey, rId) => {
      try {
        const detail: any = await fetchRestaurant(fetchKey);
        if (!detail) return;
        const extractedItems = [
          ...(Array.isArray(detail.menu) ? detail.menu : []),
          ...(Array.isArray(detail.dishes) ? detail.dishes : []),
          ...(Array.isArray(detail.items) ? detail.items : []),
          ...(Array.isArray(detail.menu_items) ? detail.menu_items : []),
          ...(Array.isArray(detail.categories)
            ? detail.categories.flatMap((c: any) => c.items || c.dishes || c.menu_items || [])
            : [])
        ];
        setDetailedMenusByRestId((prev) => ({
          ...prev,
          [rId]: extractedItems
        }));
      } catch {
        // Ignore individual restaurant fetch errors
      }
    });
  }, [orders, restaurants, detailedMenusByRestId, findRestaurantForOrder]);

  const isOrderDelivered = (ord: any) =>
    COMPLETED_STATUSES.includes(ord.status) || ord.delivery_status === "delivered";

  const isOrderCancelled = (ord: any) => TERMINAL_CANCELLED_STATUSES.includes(ord.status);

  const getOrderStatusConfig = (ord: any) => {
    if (isOrderDelivered(ord)) {
      return {
        label: "Livrée",
        bg: "bg-emerald-500/95 text-white border-emerald-400/40",
        pulse: false,
        icon: CheckCircle2
      };
    }

    if (ord.status === "rejected") {
      return {
        label: "Refusée",
        bg: "bg-red-600/95 text-white border-red-400/40",
        pulse: false,
        icon: XCircle
      };
    }

    if (ord.status === "cancelled") {
      return {
        label: "Annulée",
        bg: "bg-red-600/95 text-white border-red-400/40",
        pulse: false,
        icon: XCircle
      };
    }

    if (ord.delivery_status === "picked_up" || ord.status === "in_delivery") {
      return {
        label: "En route vers vous",
        bg: "bg-[#111318]/95 text-white border-white/15",
        pulse: true,
        icon: Bike
      };
    }

    if (
      ord.delivery_status === "arrived_at_store" ||
      ord.status === "arrived_at_restaurant"
    ) {
      return {
        label: "Livreur au restaurant",
        bg: "bg-[#111318]/95 text-white border-white/15",
        pulse: true,
        icon: Bike
      };
    }

    if (
      ord.delivery_status === "courier_assigned" ||
      ord.status === "heading_to_restaurant"
    ) {
      return {
        label: "Livreur en route au resto",
        bg: "bg-[#111318]/95 text-white border-white/15",
        pulse: true,
        icon: Bike
      };
    }

    if (
      ord.delivery_status === "searching_courier" ||
      ord.status === "searching_driver"
    ) {
      return {
        label: "Recherche d'un livreur",
        bg: "bg-[#FF5A00]/95 text-white border-orange-300/40",
        pulse: true,
        icon: Bike
      };
    }

    if (
      ["accepted", "confirmed", "preparing", "in_prep", "ready_for_pickup"].includes(
        ord.status
      )
    ) {
      return {
        label: ord.status === "ready_for_pickup" ? "Prête au comptoir" : "En cuisine",
        bg: "bg-[#FF5A00]/95 text-white border-orange-300/40",
        pulse: true,
        icon: ChefHat
      };
    }

    return {
      label: "En attente",
      bg: "bg-amber-500/95 text-white border-amber-300/40",
      pulse: true,
      icon: Clock
    };
  };

  const ongoingOrders = useMemo(
    () => orders.filter((o) => !isOrderDelivered(o) && !isOrderCancelled(o)),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => isOrderDelivered(o)),
    [orders]
  );

  const displayedOrders = useMemo(() => {
    if (filter === "ongoing") return ongoingOrders;
    if (filter === "delivered") return deliveredOrders;
    return orders;
  }, [filter, orders, ongoingOrders, deliveredOrders]);

  // Resolve real distinct product image for each ordered product
  const resolveProductImage = useCallback(
    (ord: any, item: any): string | null => {
      const candidates = [
        item.image,
        item.image_url,
        item.image_path,
        item.imageUrl,
        item.photo,
        item.dish?.image,
        item.menu_item?.image
      ]
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .filter(Boolean);

      const validDirectImg = candidates.find(
        (src) => !GENERIC_PLACEHOLDER_IMGS.some((ph) => src.endsWith(ph))
      );
      if (validDirectImg) {
        return validDirectImg;
      }

      const rest: any = findRestaurantForOrder(ord);
      const rId = String(rest?.id || ord.restaurant_id || ord.restaurantId || "");
      const menuList = [
        ...(rId && detailedMenusByRestId[rId] ? detailedMenusByRestId[rId] : []),
        ...(Array.isArray(rest?.menu) ? rest.menu : []),
        ...(Array.isArray(rest?.dishes) ? rest.dishes : []),
        ...(Array.isArray(rest?.items) ? rest.items : []),
        ...(Array.isArray(rest?.categories)
          ? rest.categories.flatMap((c: any) => c.items || c.dishes || [])
          : [])
      ];

      const itemNameClean = normalizeText(item.name);
      const dishId = item.dishId ?? item.menu_item_id ?? item.product_id ?? item.id;

      const matched = menuList.find(
        (m: any) =>
          (dishId && String(m.id) === String(dishId)) ||
          (itemNameClean && normalizeText(m.name) === itemNameClean) ||
          (itemNameClean &&
            itemNameClean.length > 4 &&
            normalizeText(m.name).includes(itemNameClean))
      );

      if (matched) {
        const matchedImg =
          matched.image ||
          matched.image_url ||
          matched.image_path ||
          matched.imageUrl ||
          matched.photo;
        if (
          matchedImg &&
          !GENERIC_PLACEHOLDER_IMGS.some((ph) => String(matchedImg).endsWith(ph))
        ) {
          return matchedImg;
        }
      }

      return null;
    },
    [findRestaurantForOrder, detailedMenusByRestId]
  );

  const getShopCover = (ord: any) => {
    const found = findRestaurantForOrder(ord);
    return found?.cover || ord.restaurantCover || ord.restaurantLogo || null;
  };

  const getShopLogo = (ord: any) => {
    const found = findRestaurantForOrder(ord);
    return ord.restaurantLogo || found?.logo || null;
  };

  const handleCopyId = (idText: string) => {
    navigator.clipboard.writeText(idText);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  if (initialLoading) {
    return <Loader fullScreen message="Chargement de vos commandes..." />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-24 md:pb-16 font-sans text-[#0B1020]">
      <HomeHeader title="Commandes" showBackButton />

      <main className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Top Title + Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black text-[#0B1020] tracking-tight">
                Mes commandes
              </h1>
              {ongoingOrders.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#FF5A00] bg-[#FFF3EA] px-3 py-1 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-[#FF5A00] animate-ping" />
                  {ongoingOrders.length} en cours
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A8194] mt-1 font-medium">
              Suivi en direct de vos livraisons et historique complet
            </p>
          </div>

          <div className="inline-flex items-center gap-1 bg-white p-1.5 rounded-full border border-[#0B1020]/6 shadow-[0_2px_10px_rgba(11,16,32,0.03)] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                filter === "all"
                  ? "bg-[#111318] text-white shadow-xs"
                  : "text-[#7A8194] hover:text-[#0B1020]"
              }`}
            >
              Toutes ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("ongoing")}
              className={`px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                filter === "ongoing"
                  ? "bg-[#FF5A00] text-white shadow-xs"
                  : "text-[#7A8194] hover:text-[#FF5A00]"
              }`}
            >
              En cours ({ongoingOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("delivered")}
              className={`px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                filter === "delivered"
                  ? "bg-[#12A150] text-white shadow-xs"
                  : "text-[#7A8194] hover:text-[#12A150]"
              }`}
            >
              Livrées ({deliveredOrders.length})
            </button>
          </div>
        </div>

        {/* Empty State */}
        {displayedOrders.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-14 border border-[#0B1020]/5 shadow-[0_2px_14px_rgba(11,16,32,0.04)] text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center mx-auto ring-8 ring-[#FFF3EA]/50">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-[#0B1020]">
                {filter === "ongoing"
                  ? "Aucune commande en cours"
                  : filter === "delivered"
                  ? "Aucune commande livrée"
                  : "Aucune commande passée"}
              </h3>
              <p className="text-xs text-[#7A8194] max-w-sm mx-auto leading-relaxed">
                {filter === "ongoing" && deliveredOrders.length > 0
                  ? "Toutes vos commandes précédentes ont bien été livrées à destination."
                  : "Parcourez nos restaurants partenaires pour passer votre première commande."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {filter === "ongoing" && deliveredOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("delivered")}
                  className="h-11 px-5 rounded-2xl text-xs font-black bg-emerald-50 text-[#12A150] hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  Voir mes commandes livrées ({deliveredOrders.length})
                </button>
              )}
              <Link
                to="/restaurants"
                className="foodi-btn-primary h-11 inline-flex items-center gap-2 px-6 rounded-2xl text-xs font-black shadow-sm shadow-[#FF5A00]/20 cursor-pointer"
              >
                <span>Découvrir les restaurants</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          /* 2 CARDS PER LINE ON DESKTOP (lg:grid-cols-2) */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {displayedOrders.map((ord: any) => {
              const delivered = isOrderDelivered(ord);
              const cancelled = isOrderCancelled(ord);
              const ongoing = !delivered && !cancelled;
              const statusCfg = getOrderStatusConfig(ord);
              const StatusIcon = statusCfg.icon;
              const coverImg = getShopCover(ord);
              const logoImg = getShopLogo(ord);
              const orderRef = ord.order_number || ord.id;
              const items = Array.isArray(ord.items) ? ord.items : [];

              return (
                <div
                  key={ord.id || ord.token}
                  className="bg-white rounded-3xl border border-[#0B1020]/6 shadow-[0_4px_20px_rgba(11,16,32,0.04)] overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_8px_28px_rgba(11,16,32,0.07)]"
                >
                  <div>
                    {/* Top Restaurant Cover Banner */}
                    <div className="h-32 sm:h-36 w-full relative overflow-hidden bg-[#111318]">
                      {coverImg && (
                        <img
                          src={coverImg}
                          alt={ord.restaurantName}
                          className="w-full h-full object-cover opacity-85 transition-transform duration-500 hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/95 via-[#111318]/45 to-black/20" />

                      {/* Status Pill Badge */}
                      <div className="absolute top-3 left-3.5 z-10">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1 rounded-full backdrop-blur-md border shadow-sm ${statusCfg.bg}`}
                        >
                          {statusCfg.pulse ? (
                            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                          ) : (
                            <StatusIcon className="w-3.5 h-3.5" />
                          )}
                          <span>{statusCfg.label}</span>
                        </span>
                      </div>

                      {/* Order Reference & Date */}
                      <div className="absolute top-3 right-3.5 z-10 text-right">
                        <span className="font-mono text-[10px] font-black text-white bg-black/45 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/15 inline-block tabular-nums">
                          {orderRef}
                        </span>
                        {(ord.deliveredAt || ord.date || ord.created_at) && (
                          <span className="text-[10px] font-medium text-white/75 block mt-1">
                            {delivered && ord.deliveredAt
                              ? `Livrée le ${ord.deliveredAt}`
                              : ord.date || ord.created_at}
                          </span>
                        )}
                      </div>

                      {/* Bottom Restaurant Logo & Title */}
                      <div className="absolute bottom-3 left-3.5 right-3.5 z-10 flex items-end justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl overflow-hidden border-2 border-white shadow-lg bg-white shrink-0 flex items-center justify-center p-1">
                            {logoImg ? (
                              <img
                                src={logoImg}
                                alt={ord.restaurantName}
                                className="w-full h-full object-contain rounded-xl"
                              />
                            ) : (
                              <Store className="w-5 h-5 text-[#FF5A00]" />
                            )}
                          </div>
                          <div className="text-white min-w-0">
                            <h3 className="text-base font-black tracking-tight truncate">
                              {ord.restaurantName}
                            </h3>
                            {ord.neighborhood && (
                              <p className="text-[11px] text-white/75 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-[#FF5A00] shrink-0" />
                                <span className="truncate">{ord.neighborhood}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {ongoing && (ord.arrivalTime || ord.totalTime) && (
                          <div className="flex flex-col items-end bg-white/12 backdrop-blur-md px-2.5 py-1 rounded-xl border border-white/15 shrink-0">
                            <span className="text-[9px] text-white/70 font-semibold">
                              Arrivée
                            </span>
                            <span className="text-xs font-black text-white tabular-nums">
                              {ord.arrivalTime ? `~${ord.arrivalTime}` : `~${ord.totalTime} min`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Order Products Section */}
                    <div className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                          Articles ({items.length})
                        </span>
                      </div>

                      {/* 2-Column Product Tiles on Desktop, 1-Column on Mobile */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {items.map((item: any, idx: number) => {
                          const productImg = resolveProductImage(ord, item);
                          return (
                            <div
                              key={idx}
                              className="p-2 rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6 flex items-center gap-2.5"
                            >
                              <div className="relative w-12 h-12 rounded-xl bg-white border border-[#0B1020]/6 overflow-hidden shrink-0 flex items-center justify-center">
                                {productImg ? (
                                  <img
                                    src={productImg}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <UtensilsCrossed className="w-4 h-4 text-[#FF5A00]" />
                                )}
                                <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-[#111318] text-white text-[9px] font-black leading-none">
                                  {item.quantity}x
                                </span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <h4 className="font-black text-xs text-[#0B1020] truncate">
                                  {item.name}
                                </h4>
                                <p className="text-[11px] font-black text-[#FF5A00] mt-0.5 tabular-nums">
                                  {item.price * item.quantity} DH
                                </p>
                                {item.options && (
                                  <p className="text-[10px] text-[#7A8194] truncate">
                                    {item.options}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer: Total + Action Buttons */}
                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-[#0B1020]/6 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs text-[#7A8194] font-medium">Total :</span>
                        <span className="text-lg font-black text-[#FF5A00] tabular-nums">
                          {ord.total} DH
                        </span>
                        <span className="text-[11px] text-[#7A8194]">
                          •{" "}
                          {ord.paymentLabel ||
                            (ord.paymentMethod === "cash" ? "Espèces" : "Carte")}
                        </span>
                      </div>

                      {ord.address && (
                        <span
                          className="text-[11px] text-[#7A8194] truncate max-w-[160px]"
                          title={ord.address}
                        >
                          {ord.address}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className={`${
                          ongoing && ord.token ? "flex-1" : "w-full"
                        } h-10 px-4 rounded-2xl text-xs font-extrabold bg-white hover:bg-[#F7F8FA] text-[#0B1020] border border-[#0B1020]/12 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer`}
                      >
                        <FileText className="w-3.5 h-3.5 text-[#7A8194]" />
                        <span>Détails</span>
                      </button>

                      {ongoing && ord.token && (
                        <Link
                          to={`/track/${ord.token}`}
                          className="flex-1 h-10 px-4 rounded-2xl bg-[#FF5A00] hover:bg-[#e55000] text-white text-xs font-black shadow-sm shadow-[#FF5A00]/20 inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99]"
                        >
                          <Bike className="w-4 h-4" />
                          <span>Suivre en direct</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Order Details Modal */}
      {selectedOrder && (() => {
        const modalStatus = getOrderStatusConfig(selectedOrder);
        const modalIsOngoing =
          !isOrderDelivered(selectedOrder) &&
          !isOrderCancelled(selectedOrder) &&
          Boolean(selectedOrder.token);

        return (
          <div
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 z-50 bg-[#0B1020]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-lg w-full bg-white rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl border border-[#0B1020]/8 max-h-[90vh] flex flex-col"
            >
              {/* Modal Cover Header */}
              <div className="h-36 sm:h-40 w-full relative overflow-hidden bg-[#111318] shrink-0">
                {getShopCover(selectedOrder) && (
                  <img
                    src={getShopCover(selectedOrder)!}
                    alt={selectedOrder.restaurantName}
                    className="w-full h-full object-cover opacity-85"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/95 via-[#111318]/45 to-black/20" />

                <div className="absolute top-3.5 left-4 z-20">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1 rounded-full backdrop-blur-md border ${modalStatus.bg}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    <span>{modalStatus.label}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Fermer"
                  className="absolute top-3.5 right-4 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer border border-white/15"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="absolute bottom-3.5 left-4 right-4 z-10 flex items-end gap-3">
                  <div className="w-13 h-13 rounded-2xl overflow-hidden border-2 border-white shadow-lg bg-white shrink-0 flex items-center justify-center p-1">
                    {getShopLogo(selectedOrder) ? (
                      <img
                        src={getShopLogo(selectedOrder)!}
                        alt={selectedOrder.restaurantName}
                        className="w-full h-full object-contain rounded-xl"
                      />
                    ) : (
                      <Store className="w-6 h-6 text-[#FF5A00]" />
                    )}
                  </div>
                  <div className="text-white min-w-0">
                    <h3 className="text-lg font-black truncate">
                      {selectedOrder.restaurantName}
                    </h3>
                    {selectedOrder.neighborhood && (
                      <p className="text-[11px] text-white/75 truncate">
                        {selectedOrder.neighborhood}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
                <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] text-[#7A8194] font-bold uppercase block">
                      Référence
                    </span>
                    <div className="flex items-center gap-1.5 font-mono font-black text-[#0B1020] mt-0.5">
                      <span>{(selectedOrder as any).order_number || selectedOrder.id}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyId(
                            String((selectedOrder as any).order_number || selectedOrder.id)
                          )
                        }
                        className="p-1 rounded-lg bg-white hover:text-[#FF5A00] transition-colors cursor-pointer border border-[#0B1020]/8"
                        title="Copier la référence"
                      >
                        {copiedId ? (
                          <Check className="w-3 h-3 text-[#12A150]" />
                        ) : (
                          <Copy className="w-3 h-3 text-[#7A8194]" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-[#7A8194] font-bold uppercase block">
                      {isOrderDelivered(selectedOrder) ? "Livrée le" : "Commandé le"}
                    </span>
                    <span className="font-bold text-[#0B1020] block mt-0.5">
                      {selectedOrder.deliveredAt ||
                        selectedOrder.date ||
                        (selectedOrder as any).created_at}
                    </span>
                  </div>
                </div>

                {/* Items List */}
                <div className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                    Articles commandés
                  </span>
                  <div className="space-y-2.5 divide-y divide-[#0B1020]/6">
                    {(selectedOrder.items || []).map((item: any, idx: number) => {
                      const productImg = resolveProductImage(selectedOrder, item);
                      return (
                        <div
                          key={idx}
                          className="pt-2.5 first:pt-0 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative w-11 h-11 rounded-xl bg-[#F7F8FA] border border-[#0B1020]/6 overflow-hidden shrink-0 flex items-center justify-center">
                              {productImg ? (
                                <img
                                  src={productImg}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <UtensilsCrossed className="w-4 h-4 text-[#FF5A00]" />
                              )}
                              <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-[#111318] text-white text-[9px] font-black leading-none">
                                {item.quantity}x
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="font-black text-[#0B1020] truncate">{item.name}</p>
                              {item.options && (
                                <p className="text-[10px] text-[#7A8194] truncate">
                                  {item.options}
                                </p>
                              )}
                            </div>
                          </div>

                          <span className="font-black text-[#0B1020] shrink-0 tabular-nums">
                            {item.price * item.quantity} DH
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Price Totals */}
                <div className="space-y-2 pt-2 border-t border-[#0B1020]/8">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                    Récapitulatif
                  </span>
                  <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 space-y-2">
                    <div className="flex justify-between text-[#7A8194]">
                      <span>Sous-total plats</span>
                      <span className="font-bold text-[#0B1020]">{selectedOrder.subtotal} DH</span>
                    </div>
                    <div className="flex justify-between text-[#7A8194]">
                      <span>Frais de livraison</span>
                      <span className="font-bold text-[#0B1020]">
                        {Number(selectedOrder.deliveryFee) === 0
                          ? "Gratuit"
                          : `${selectedOrder.deliveryFee} DH`}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#0B1020]/6 flex justify-between items-baseline">
                      <span className="font-black text-[#0B1020]">Total réglé</span>
                      <span className="text-base font-black text-[#FF5A00]">
                        {selectedOrder.total} DH
                      </span>
                    </div>
                    <div className="pt-1 text-[11px] text-[#7A8194] flex items-center justify-between">
                      <span>Paiement</span>
                      <span className="font-bold text-[#0B1020]">
                        {selectedOrder.paymentLabel ||
                          (selectedOrder.paymentMethod === "cash" ? "Espèces" : "Carte")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Address */}
                {selectedOrder.neighborhood && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                      Adresse de livraison
                    </span>
                    <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#FF5A00] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-black text-[#0B1020]">
                          {selectedOrder.neighborhood}
                          {selectedOrder.buildingNameNumber
                            ? `, Bât. ${selectedOrder.buildingNameNumber}`
                            : ""}
                          {selectedOrder.floorNumber ? `, Étage ${selectedOrder.floorNumber}` : ""}
                          {selectedOrder.doorNumber ? `, Porte ${selectedOrder.doorNumber}` : ""}
                        </p>
                        {selectedOrder.street && (
                          <p className="text-[11px] text-[#7A8194] mt-0.5">{selectedOrder.street}</p>
                        )}
                        {selectedOrder.instructions && (
                          <p className="text-[10px] text-[#3B4256] mt-1.5 bg-white px-2.5 py-1 rounded-lg border border-[#0B1020]/6 inline-block font-semibold">
                            Consigne : {selectedOrder.instructions}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-[#0B1020]/6 bg-white flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className={`${
                    modalIsOngoing ? "flex-1" : "w-full"
                  } h-11 px-5 rounded-2xl bg-[#F7F8FA] hover:bg-[#EAECEF] text-[#0B1020] text-xs font-extrabold transition-colors cursor-pointer`}
                >
                  Fermer
                </button>

                {modalIsOngoing && (
                  <Link
                    to={`/track/${selectedOrder.token}`}
                    onClick={() => setSelectedOrder(null)}
                    className="flex-1 h-11 px-5 rounded-2xl bg-[#FF5A00] hover:bg-[#e55000] text-white text-xs font-black shadow-sm shadow-[#FF5A00]/20 inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Bike className="w-4 h-4" />
                    <span>Suivre en direct</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <MobileBottomNav />
    </div>
  );
};

export default OrdersPage;