import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  Download,
  Loader2,
  MapPin,
  Store,
  Truck,
  User,
  UtensilsCrossed,
  X,
  XCircle
} from "lucide-react";
import { useApp } from "../context/AppContext";

interface OrderReceiptModalProps {
  order: any | null;
  onClose: () => void;
  viewerRole?: "restaurant" | "customer" | "courier" | "admin";
  restaurantFallback?: {
    name?: string;
    logo?: string;
    cover?: string;
    address?: string;
  };
  resolveItemImage?: (item: any) => string | null | undefined;
}

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  order,
  onClose,
  viewerRole = "customer",
  restaurantFallback,
  resolveItemImage
}) => {
  const { user } = useApp();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  if (!order) return null;

  const restaurantName =
    order.restaurantName || order.restaurant?.name || restaurantFallback?.name || "Restaurant Foodi";
  const restaurantAddress =
    order.restaurantAddress || order.restaurant?.address || restaurantFallback?.address || "";
  const shopCover =
    order.restaurantCover || order.restaurant?.cover || restaurantFallback?.cover || order.restaurantLogo || restaurantFallback?.logo || null;
  const shopLogo =
    order.restaurantLogo || order.restaurant?.logo || restaurantFallback?.logo || null;

  const items = Array.isArray(order.items) ? order.items : [];
  const subtotal = Number(
    order.subtotal ??
      items.reduce((acc: number, it: any) => acc + Number(it.price || 0) * Number(it.quantity || 1), 0)
  );
  const deliveryFee = Number(order.deliveryFee ?? order.delivery_fee ?? 0);
  const smallOrderFee = Number(order.smallOrderFee ?? order.small_order_fee ?? 0);
  const tipAmount = Number(order.tipAmount ?? order.tip_amount ?? 0);
  const total = Number(order.total ?? subtotal + deliveryFee + smallOrderFee + tipAmount);

  const rawStatus = String(order.rawStatus ?? order.status ?? "").toLowerCase();
  const delivStatus = String(order.delivery_status ?? "").toLowerCase();

  const isDelivered =
    rawStatus === "completed" || rawStatus === "delivered" || delivStatus === "delivered";
  const isCancelled = rawStatus === "cancelled" || rawStatus === "rejected";
  const isOngoing = !isDelivered && !isCancelled && Boolean(order.token);

  const getStatusBadge = () => {
    if (isDelivered) {
      return {
        label: "Livrée",
        bg: "bg-emerald-500/95 text-white border-emerald-400/40",
        icon: CheckCircle2
      };
    }
    if (rawStatus === "rejected") {
      return {
        label: "Refusée",
        bg: "bg-red-600/95 text-white border-red-400/40",
        icon: XCircle
      };
    }
    if (rawStatus === "cancelled") {
      return {
        label: "Annulée",
        bg: "bg-red-600/95 text-white border-red-400/40",
        icon: XCircle
      };
    }
    if (delivStatus === "picked_up" || rawStatus === "in_delivery") {
      return {
        label: "En route vers vous",
        bg: "bg-[#111318]/95 text-white border-white/15",
        icon: Bike
      };
    }
    if (delivStatus === "arrived_at_store" || rawStatus === "arrived_at_restaurant") {
      return {
        label: "Livreur au restaurant",
        bg: "bg-[#111318]/95 text-white border-white/15",
        icon: Bike
      };
    }
    if (delivStatus === "courier_assigned" || rawStatus === "heading_to_restaurant") {
      return {
        label: "Livreur en route au resto",
        bg: "bg-[#111318]/95 text-white border-white/15",
        icon: Bike
      };
    }
    if (delivStatus === "searching_courier" || rawStatus === "searching_driver") {
      return {
        label: "Recherche d'un livreur",
        bg: "bg-[#FF5A00]/95 text-white border-orange-300/40",
        icon: Bike
      };
    }
    if (["accepted", "confirmed", "preparing", "in_prep", "ready_for_pickup", "ready"].includes(rawStatus)) {
      return {
        label: rawStatus === "ready_for_pickup" || rawStatus === "ready" ? "Prête au comptoir" : "En cuisine",
        bg: "bg-[#FF5A00]/95 text-white border-orange-300/40",
        icon: ChefHat
      };
    }
    return {
      label: "En attente",
      bg: "bg-amber-500/95 text-white border-amber-300/40",
      icon: Clock
    };
  };

  const statusBadge = getStatusBadge();
  const StatusIcon = statusBadge.icon;
  const orderRef = String(order.order_number || order.id);

  const handleCopyId = () => {
    navigator.clipboard.writeText(orderRef);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);

    try {
      const token = localStorage.getItem("token") || localStorage.getItem("auth_token") || "";
      const apiBase = (import.meta as any).env?.VITE_API_URL || "/api";

      if (viewerRole === "customer") {
        const targetOrderId = order.dbId || order.id;
        if (!targetOrderId || !isDelivered) return;
        const userIdQuery = user?.id ? `?user_id=${encodeURIComponent(String(user.id))}` : "";

        const response = await fetch(
          `${apiBase}/orders/${encodeURIComponent(String(targetOrderId))}/receipt-pdf${userIdQuery}`,
          {
            method: "GET",
            credentials: "include",
            headers: {
              Accept: "application/pdf",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              ...(user?.id ? { "X-User-Id": String(user.id) } : {})
            }
          }
        );

        if (!response.ok) return;

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `recu-foodi-${orderRef.toLowerCase()}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      } else {
        const response = await fetch(`${apiBase}/restaurant/reports/receipt-pdf`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/pdf",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            orderId: orderRef,
            date: String(order.date || ""),
            statusLabel: statusBadge.label,
            restaurantName,
            restaurantAddress,
            customerName: String(order.customerName || "Client Foodi"),
            neighborhood: String(order.neighborhood || ""),
            courierName: String(order.courierName || ""),
            items: items.map((it: any) => ({
              name: String(it.name || "Article"),
              quantity: Number(it.quantity || 1),
              price: Number(it.price || 0),
              options: it.options ? String(it.options) : ""
            })),
            subtotal,
            deliveryFee,
            total
          })
        });

        if (!response.ok) return;

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `recu-foodi-${orderRef.toLowerCase()}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch {
    } finally {
      setDownloadingPdf(false);
    }
  };

  const showPdfButton = viewerRole === "customer" ? isDelivered : true;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B1020]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-lg w-full bg-white rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl border border-[#0B1020]/8 max-h-[90vh] flex flex-col text-[#0B1020]"
      >
        <div className="h-36 sm:h-40 w-full relative overflow-hidden bg-[#111318] shrink-0">
          {shopCover && (
            <img
              src={shopCover}
              alt={restaurantName}
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/95 via-[#111318]/45 to-black/20" />

          <div className="absolute top-3.5 left-4 z-20">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1 rounded-full backdrop-blur-md border ${statusBadge.bg}`}
            >
              <StatusIcon className="w-3.5 h-3.5" />
              <span>{statusBadge.label}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3.5 right-4 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer border border-white/15"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-4 z-10 flex items-end gap-3">
            <div className="w-13 h-13 rounded-2xl overflow-hidden border-2 border-white shadow-lg bg-white shrink-0 flex items-center justify-center p-1">
              {shopLogo ? (
                <img
                  src={shopLogo}
                  alt={restaurantName}
                  className="w-full h-full object-contain rounded-xl"
                />
              ) : (
                <Store className="w-6 h-6 text-[#FF5A00]" />
              )}
            </div>
            <div className="text-white min-w-0">
              <h3 className="text-lg font-black truncate">{restaurantName}</h3>
              {(order.neighborhood || restaurantAddress) && (
                <p className="text-[11px] text-white/75 truncate">
                  {order.neighborhood || restaurantAddress}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] text-[#7A8194] font-bold uppercase block">
                Référence
              </span>
              <div className="flex items-center gap-1.5 font-mono font-black text-[#0B1020] mt-0.5">
                <span>{orderRef}</span>
                <button
                  type="button"
                  onClick={handleCopyId}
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
                {isDelivered ? "Livrée le" : "Commandé le"}
              </span>
              <span className="font-bold text-[#0B1020] block mt-0.5">
                {order.deliveredAt || order.date || order.created_at || "Aujourd'hui"}
              </span>
            </div>
          </div>

          {(viewerRole !== "customer" || order.courierName) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F7F8FA] border border-[#0B1020]/6">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase text-[#7A8194] flex items-center gap-1">
                  <User className="w-3 h-3 text-[#FF5A00]" />
                  <span>Client</span>
                </span>
                <p className="font-black text-[#0B1020]">{order.customerName || "Client Foodi"}</p>
                {order.customerPhone && (
                  <p className="text-[11px] text-[#7A8194]">{order.customerPhone}</p>
                )}
              </div>

              {order.courierName && (
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black uppercase text-[#7A8194] flex items-center gap-1">
                    <Truck className="w-3 h-3 text-[#12A150]" />
                    <span>Coursier</span>
                  </span>
                  <p className="font-black text-[#12A150]">{order.courierName}</p>
                  {order.courierPhone && (
                    <p className="text-[11px] text-[#7A8194]">{order.courierPhone}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
              Articles commandés ({items.length})
            </span>
            <div className="space-y-2.5 divide-y divide-[#0B1020]/6">
              {items.map((item: any, idx: number) => {
                const productImg = resolveItemImage ? resolveItemImage(item) : item.image;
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
                          <p className="text-[10px] text-[#7A8194] truncate">{item.options}</p>
                        )}
                      </div>
                    </div>

                    <span className="font-black text-[#0B1020] shrink-0 tabular-nums">
                      {Number(item.price || 0) * Number(item.quantity || 1)} DH
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#0B1020]/8">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
              Récapitulatif
            </span>
            <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 space-y-2">
              <div className="flex justify-between text-[#7A8194]">
                <span>Sous-total plats</span>
                <span className="font-bold text-[#0B1020]">{subtotal} DH</span>
              </div>
              <div className="flex justify-between text-[#7A8194]">
                <span>Frais de livraison</span>
                <span className="font-bold text-[#0B1020]">
                  {deliveryFee === 0 ? "Gratuit" : `${deliveryFee} DH`}
                </span>
              </div>
              {smallOrderFee > 0 && (
                <div className="flex justify-between text-[#7A8194]">
                  <span>Frais petite commande</span>
                  <span className="font-bold text-[#0B1020]">{smallOrderFee} DH</span>
                </div>
              )}
              {tipAmount > 0 && (
                <div className="flex justify-between text-[#7A8194]">
                  <span>Pourboire livreur</span>
                  <span className="font-bold text-[#0B1020]">{tipAmount} DH</span>
                </div>
              )}
              <div className="pt-2 border-t border-[#0B1020]/6 flex justify-between items-baseline">
                <span className="font-black text-[#0B1020]">Total réglé</span>
                <span className="text-base font-black text-[#FF5A00]">{total} DH</span>
              </div>
              <div className="pt-1 text-[11px] text-[#7A8194] flex items-center justify-between">
                <span>Paiement</span>
                <span className="font-bold text-[#0B1020]">
                  {order.paymentLabel ||
                    (order.paymentMethod === "cash" ? "Espèces" : "Paiement sécurisé Foodi")}
                </span>
              </div>
            </div>
          </div>

          {(order.neighborhood || order.address) && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194] block">
                Adresse de livraison
              </span>
              <div className="bg-[#F7F8FA] p-3.5 rounded-2xl border border-[#0B1020]/6 flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FF5A00] shrink-0 mt-0.5" />
                <div>
                  <p className="font-black text-[#0B1020]">
                    {order.neighborhood || order.address}
                    {order.buildingNameNumber ? `, Bât. ${order.buildingNameNumber}` : ""}
                    {order.floorNumber ? `, Étage ${order.floorNumber}` : ""}
                    {order.doorNumber ? `, Porte ${order.doorNumber}` : ""}
                  </p>
                  {order.street && (
                    <p className="text-[11px] text-[#7A8194] mt-0.5">{order.street}</p>
                  )}
                  {order.instructions && (
                    <p className="text-[10px] text-[#3B4256] mt-1.5 bg-white px-2.5 py-1 rounded-lg border border-[#0B1020]/6 inline-block font-semibold">
                      Consigne : {order.instructions}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#0B1020]/6 bg-white flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`${
              (viewerRole === "customer" && isOngoing) || showPdfButton ? "flex-1" : "w-full"
            } h-11 px-5 rounded-2xl bg-[#F7F8FA] hover:bg-[#EAECEF] text-[#0B1020] text-xs font-extrabold transition-colors cursor-pointer`}
          >
            Fermer
          </button>

          {showPdfButton && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="flex-1 h-11 px-5 rounded-2xl bg-[#FF5A00] hover:bg-[#e55000] disabled:opacity-60 text-white text-xs font-black shadow-sm shadow-[#FF5A00]/20 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {downloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{viewerRole === "customer" ? "Télécharger le reçu" : "Exporter PDF"}</span>
                </>
              )}
            </button>
          )}

          {viewerRole === "customer" && isOngoing && (
            <Link
              to={`/track/${order.token}`}
              onClick={onClose}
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
};

export default OrderReceiptModal;