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
  UtensilsCrossed
} from "lucide-react";
import { HomeHeader } from "../components/HomeHeader";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { Loader } from "../components/Loader";
import { OrderRecord, Restaurant } from "../types";
import { fetchOrders as loadOrdersFromApi, fetchRestaurants } from "../services/api";
import { useApp } from "../context/AppContext";

const COMPLETED_STATUSES = ["delivered", "completed"];
const TERMINAL_CANCELLED_STATUSES = ["cancelled", "rejected"];

export const OrdersPage: React.FC = () => {
  const { user } = useApp();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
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

  const isOrderDelivered = (ord: any) =>
    COMPLETED_STATUSES.includes(ord.status) || ord.delivery_status === "delivered";

  const isOrderCancelled = (ord: any) => TERMINAL_CANCELLED_STATUSES.includes(ord.status);

  const getOrderStatusBadgeText = (ord: any) => {
    if (ord.statusLabel) return ord.statusLabel;

    if (ord.delivery_status === "picked_up") return "En route vers vous";
    if (ord.delivery_status === "arrived_at_store") return "Livreur au restaurant";
    if (ord.delivery_status === "courier_assigned") return "Livreur attribué";
    if (ord.delivery_status === "searching_courier") return "Recherche d'un livreur";

    switch (ord.status) {
      case "pending":
        return "En attente de confirmation";
      case "accepted":
      case "confirmed":
        return "Commande acceptée";
      case "preparing":
        return "En cours de préparation";
      case "ready_for_pickup":
        return "Prête pour récupération";
      case "delivered":
      case "completed":
        return "Commande livrée";
      case "rejected":
        return "Refusée par le restaurant";
      case "cancelled":
        return "Commande annulée";
      default:
        return "En cours";
    }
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

  const findRestaurantForOrder = (ord: any) => {
    return restaurants.find(
      (r) =>
        (ord.restaurant_id && String(r.id) === String(ord.restaurant_id)) ||
        (ord.restaurantId && String(r.id) === String(ord.restaurantId)) ||
        (ord.restaurantName && r.name.toLowerCase() === ord.restaurantName.toLowerCase())
    );
  };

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
    <div className="min-h-screen bg-[#FAF8F5] pb-24 md:pb-16 font-sans text-[#0B1020]">
      <HomeHeader showBackButton />

      <main className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-5 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#0B1020]/8">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black text-[#0B1020] tracking-tight">
                Mes commandes
              </h1>
              {ongoingOrders.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-[#12A150] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                  <span className="w-2 h-2 rounded-full bg-[#12A150] animate-ping" />
                  {ongoingOrders.length} en cours
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A8194] mt-0.5 font-medium">
              Suivi en direct de vos livraisons et historique complet
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-white p-1 rounded-2xl border border-[#0B1020]/8 shadow-xs">
            <button
              onClick={() => setFilter("all")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                filter === "all"
                  ? "bg-[#0B1020] text-white shadow-xs"
                  : "text-[#7A8194] hover:text-[#0B1020]"
              }`}
            >
              Toutes ({orders.length})
            </button>
            <button
              onClick={() => setFilter("ongoing")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                filter === "ongoing"
                  ? "bg-[#FF5A00] text-white shadow-xs"
                  : "text-[#7A8194] hover:text-[#FF5A00]"
              }`}
            >
              En cours ({ongoingOrders.length})
            </button>
            <button
              onClick={() => setFilter("delivered")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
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
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#0B1020]/8 shadow-xs text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center mx-auto ring-8 ring-[#FFF3EA]/50">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#0B1020]">
                {filter === "ongoing"
                  ? "Aucune commande en cours"
                  : filter === "delivered"
                  ? "Aucune commande livrée"
                  : "Aucune commande passée"}
              </h3>
              <p className="text-xs text-[#7A8194] max-w-sm mx-auto">
                {filter === "ongoing" && deliveredOrders.length > 0
                  ? "Toutes vos commandes précédentes ont bien été livrées à destination."
                  : "Parcourez nos restaurants partenaires pour passer votre première commande."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {filter === "ongoing" && deliveredOrders.length > 0 && (
                <button
                  onClick={() => setFilter("delivered")}
                  className="px-5 py-2.5 rounded-2xl text-xs font-black bg-[#12A150]/10 text-[#12A150] border border-[#12A150]/20 hover:bg-[#12A150]/15 transition-all cursor-pointer"
                >
                  Voir mes commandes livrées ({deliveredOrders.length})
                </button>
              )}
              <Link
                to="/restaurants"
                className="foodi-btn-primary inline-flex py-3 px-6 rounded-2xl text-xs font-black shadow-md shadow-[#FF5A00]/25 cursor-pointer"
              >
                <span>Découvrir les restaurants</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {displayedOrders.map((ord: any) => {
              const delivered = isOrderDelivered(ord);
              const cancelled = isOrderCancelled(ord);
              const ongoing = !delivered && !cancelled;
              const coverImg = getShopCover(ord);
              const logoImg = getShopLogo(ord);
              const orderRef = ord.order_number || ord.id;
              const items = Array.isArray(ord.items) ? ord.items : [];

              return (
                <div
                  key={ord.id || ord.token}
                  className={`bg-white rounded-3xl border shadow-sm overflow-hidden transition-all hover:shadow-md ${
                    delivered ? "border-emerald-200/80" : "border-[#0B1020]/8"
                  }`}
                >
                  <div className="h-32 sm:h-44 w-full relative overflow-hidden bg-[#0B1020]">
                    {coverImg && (
                      <img
                        src={coverImg}
                        alt={ord.restaurantName}
                        className="w-full h-full object-cover opacity-90 transition-transform duration-500 hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                    <div className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 z-10 flex items-center gap-2">
                      {delivered ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase text-white bg-[#12A150] px-3.5 py-1.5 rounded-full shadow-md">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {getOrderStatusBadgeText(ord)}
                        </span>
                      ) : ongoing ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase text-white bg-[#FF5A00] px-3 py-1 rounded-full shadow-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          {getOrderStatusBadgeText(ord)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase text-white bg-red-600 px-3 py-1 rounded-full shadow-md">
                          {getOrderStatusBadgeText(ord)}
                        </span>
                      )}
                    </div>

                    <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-10 text-right">
                      <span className="font-mono text-xs font-black text-white/90 bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-xl border border-white/10 block">
                        {orderRef}
                      </span>
                      {(ord.deliveredAt || ord.date || ord.created_at) && (
                        <span className="text-[10px] text-white/80 block mt-1">
                          {delivered && ord.deliveredAt
                            ? `Livrée le ${ord.deliveredAt}`
                            : ord.date || ord.created_at}
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 right-4 z-10 flex items-end justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-white shadow-xl bg-white shrink-0 flex items-center justify-center">
                          {logoImg ? (
                            <img
                              src={logoImg}
                              alt={ord.restaurantName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="w-6 h-6 text-[#FF5A00]" />
                          )}
                        </div>
                        <div className="text-white">
                          <h3 className="text-lg sm:text-xl font-black drop-shadow-sm">
                            {ord.restaurantName}
                          </h3>
                          {ord.neighborhood && (
                            <p className="text-xs text-white/80 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#FF5A00]" />
                              <span>{ord.neighborhood}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {ongoing && ord.arrivalTime && (
                        <div className="hidden sm:block text-right bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-2xl border border-white/15">
                          <span className="text-[10px] text-white/80 uppercase font-bold block">
                            Arrivée estimée
                          </span>
                          <span className="text-sm font-black text-white">~{ord.arrivalTime}</span>
                        </div>
                      )}

                      {delivered && (
                        <div className="hidden sm:block text-right bg-emerald-950/60 backdrop-blur-md px-3.5 py-1.5 rounded-2xl border border-emerald-400/30">
                          <span className="text-[10px] text-emerald-200 uppercase font-bold block">
                            Livraison réussie
                          </span>
                          <span className="text-xs font-black text-white">À votre porte</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between pb-1">
                        <span className="text-xs font-black uppercase tracking-wider text-[#7A8194]">
                          Menu commandé ({items.length} {items.length > 1 ? "articles" : "article"})
                        </span>
                        {ongoing && ord.arrivalTime && (
                          <span className="sm:hidden text-xs font-bold text-[#FF5A00]">
                            Arrivée : ~{ord.arrivalTime}
                          </span>
                        )}
                        {delivered && (
                          <span className="text-xs font-extrabold text-[#12A150] flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            Livrée avec succès
                          </span>
                        )}
                      </div>

                      <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                        {items.map((item: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center gap-3"
                          >
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#0B1020]/6"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-xl bg-white border border-[#0B1020]/6 flex items-center justify-center shrink-0 text-[#FF5A00]">
                                <UtensilsCrossed className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <h4 className="font-extrabold text-xs text-[#0B1020] truncate">
                                {item.name}
                              </h4>
                              <div className="flex items-center justify-between mt-1 text-[11px]">
                                <span className="font-bold text-[#FF5A00] bg-white px-1.5 py-0.5 rounded border border-[#0B1020]/6">
                                  {item.quantity}x
                                </span>
                                <span className="font-black text-[#0B1020]">
                                  {item.price * item.quantity} DH
                                </span>
                              </div>
                              {item.options && (
                                <p className="text-[10px] text-[#7A8194] truncate mt-0.5">
                                  {item.options}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="sm:hidden space-y-2 pt-1 divide-y divide-[#0B1020]/6">
                        {items.map((item: any, idx: number) => (
                          <div key={idx} className="pt-2 first:pt-0 flex justify-between items-center text-xs">
                            <span className="text-[#0B1020]">
                              <strong className="font-black text-[#FF5A00]">{item.quantity}x</strong> {item.name}
                              {item.options && (
                                <span className="block text-[10px] text-[#7A8194]">{item.options}</span>
                              )}
                            </span>
                            <span className="font-black text-[#0B1020] shrink-0">
                              {item.price * item.quantity} DH
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#0B1020]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs text-[#7A8194] font-medium">Prix total :</span>
                          <span className="text-xl font-black text-[#FF5A00]">{ord.total} DH</span>
                          <span className="text-[11px] text-[#7A8194]">
                            (
                            {ord.paymentLabel ||
                              (ord.paymentMethod === "cash" ? "Espèces" : "Carte bancaire")}
                            )
                          </span>
                        </div>
                        {ord.address && (
                          <p className="text-[11px] text-[#7A8194] truncate max-w-md">
                            Livraison à :{" "}
                            <strong className="text-[#0B1020]" title={ord.address}>
                              {ord.address.length > 35 ? ord.address.slice(0, 35) + "..." : ord.address}
                            </strong>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(ord)}
                          className="py-2.5 px-4 rounded-2xl text-xs font-bold bg-[#FAF8F5] hover:bg-[#eaeaea] text-[#0B1020] transition-colors cursor-pointer border border-[#0B1020]/8"
                        >
                          Détails & Reçu
                        </button>

                        {ongoing && ord.token && (
                          <Link
                            to={`/track/${ord.token}`}
                            className="foodi-btn-primary py-2.5 px-5 rounded-2xl text-xs font-black shadow-md shadow-[#FF5A00]/25 flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01]"
                          >
                            <Bike className="w-4 h-4" />
                            <span>Suivre en direct</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#0B1020]/10 max-h-[92vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="h-36 sm:h-44 w-full relative overflow-hidden bg-[#0B1020] shrink-0">
              {getShopCover(selectedOrder) && (
                <img
                  src={getShopCover(selectedOrder)!}
                  alt={selectedOrder.restaurantName}
                  className="w-full h-full object-cover opacity-90"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

              <button
                onClick={() => setSelectedOrder(null)}
                aria-label="Fermer"
                className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer border border-white/20"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-3 left-4 right-4 z-10 flex items-end gap-3">
                <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-xl bg-white shrink-0 flex items-center justify-center">
                  {getShopLogo(selectedOrder) ? (
                    <img
                      src={getShopLogo(selectedOrder)!}
                      alt={selectedOrder.restaurantName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UtensilsCrossed className="w-6 h-6 text-[#FF5A00]" />
                  )}
                </div>
                <div className="text-white min-w-0">
                  <h3 className="text-lg font-black truncate drop-shadow-sm">
                    {selectedOrder.restaurantName}
                  </h3>
                  {selectedOrder.neighborhood && (
                    <p className="text-[11px] text-white/80">{selectedOrder.neighborhood}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
              <div className="bg-[#FAF8F5] p-3.5 rounded-2xl border border-[#0B1020]/6 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] text-[#7A8194] font-bold uppercase block">
                    Référence
                  </span>
                  <div className="flex items-center gap-1.5 font-mono font-black text-[#0B1020]">
                    <span>{(selectedOrder as any).order_number || selectedOrder.id}</span>
                    <button
                      onClick={() =>
                        handleCopyId(String((selectedOrder as any).order_number || selectedOrder.id))
                      }
                      className="p-1 rounded bg-white hover:text-[#FF5A00] transition-colors cursor-pointer border border-[#0B1020]/8"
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
                  <span className="font-bold text-[#0B1020]">
                    {selectedOrder.deliveredAt || selectedOrder.date || (selectedOrder as any).created_at}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Votre commande
                </span>
                <div className="space-y-2 divide-y divide-[#0B1020]/6">
                  {(selectedOrder.items || []).map((item: any, idx: number) => (
                    <div key={idx} className="pt-2 first:pt-0 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#0B1020]/8"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0B1020] truncate">
                            <span className="text-[#FF5A00] font-black mr-1">{item.quantity}x</span>
                            {item.name}
                          </p>
                          {item.options && (
                            <p className="text-[10px] text-[#7A8194] truncate">{item.options}</p>
                          )}
                        </div>
                      </div>

                      <span className="font-black text-[#0B1020] shrink-0">
                        {item.price * item.quantity} DH
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#0B1020]/8">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Récapitulatif & Paiement
                </span>
                <div className="bg-[#FAF8F5] p-3.5 rounded-2xl border border-[#0B1020]/6 space-y-2">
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
                  <div className="pt-1.5 border-t border-[#0B1020]/6 flex justify-between items-baseline">
                    <span className="font-extrabold text-[#0B1020]">Total réglé</span>
                    <span className="text-base font-black text-[#FF5A00]">
                      {selectedOrder.total} DH
                    </span>
                  </div>
                  <div className="pt-1 text-[11px] text-[#7A8194] flex items-center justify-between">
                    <span>Mode de règlement :</span>
                    <span className="font-bold text-[#0B1020]">
                      {selectedOrder.paymentLabel ||
                        (selectedOrder.paymentMethod === "cash" ? "Espèces" : "Carte bancaire")}
                    </span>
                  </div>
                </div>
              </div>

              {selectedOrder.neighborhood && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                    Adresse de livraison
                  </span>
                  <div className="bg-[#FAF8F5] p-3 rounded-2xl border border-[#0B1020]/6 flex items-start gap-2.5">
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
                        <p className="text-[11px] text-[#7A8194]">{selectedOrder.street}</p>
                      )}
                      {selectedOrder.instructions && (
                        <p className="text-[10px] text-[#3B4256] mt-1 bg-white px-2 py-0.5 rounded border border-[#0B1020]/6 inline-block font-semibold">
                          Consigne : {selectedOrder.instructions}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#0B1020]/8 bg-white flex items-center justify-between gap-3 shrink-0">
              <button
                onClick={() => setSelectedOrder(null)}
                className="w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-[#FAF8F5] hover:bg-[#eaeaea] text-[#0B1020] text-xs font-bold transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav />
    </div>
  );
};

export default OrdersPage;