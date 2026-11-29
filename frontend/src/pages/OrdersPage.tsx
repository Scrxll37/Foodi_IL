import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bike,
  MapPin,
  CheckCircle2,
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
import { OrderReceiptModal } from "../components/OrderReceiptModal";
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

  if (initialLoading) {
    return <Loader fullScreen message="Chargement de vos commandes..." />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-24 md:pb-16 font-sans text-[#0B1020]">
      <HomeHeader title="Commandes" showBackButton />

      <main className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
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
                    <div className="h-32 sm:h-36 w-full relative overflow-hidden bg-[#111318]">
                      {coverImg && (
                        <img
                          src={coverImg}
                          alt={ord.restaurantName}
                          className="w-full h-full object-cover opacity-85 transition-transform duration-500 hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/95 via-[#111318]/45 to-black/20" />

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

                    <div className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                          Articles ({items.length})
                        </span>
                      </div>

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

      <OrderReceiptModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        viewerRole="customer"
        restaurantFallback={
          selectedOrder
            ? {
                name: selectedOrder.restaurantName,
                logo: getShopLogo(selectedOrder) || undefined,
                cover: getShopCover(selectedOrder) || undefined
              }
            : undefined
        }
        resolveItemImage={(item) =>
          selectedOrder ? resolveProductImage(selectedOrder, item) : null
        }
      />

      <MobileBottomNav />
    </div>
  );
};

export default OrdersPage;