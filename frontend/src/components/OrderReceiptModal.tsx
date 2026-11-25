import React from "react";
import {
  Bike,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  KeyRound,
  MapPin,
  Phone,
  Receipt,
  Store,
  User,
  X,
  XCircle
} from "lucide-react";

export interface ReceiptOrderItem {
  name: string;
  quantity: number;
  price: number;
  options?: string;
  image?: string;
}

export interface ReceiptOrderData {
  id: string | number;
  date?: string;
  createdAt?: string;
  status?: string;
  rawStatus?: string;
  delivery_status?: string;
  restaurantName?: string;
  restaurantLogo?: string;
  restaurantAddress?: string;
  customerName?: string;
  customerPhone?: string;
  neighborhood?: string;
  address?: string;
  courierName?: string;
  pickupVerificationCode?: string;
  paymentMethod?: string;
  instructions?: string;
  items?: ReceiptOrderItem[];
  subtotal?: number;
  deliveryFee?: number;
  delivery_fee?: number;
  discount?: number;
  total?: number;
}

interface OrderReceiptModalProps {
  order: ReceiptOrderData | null;
  onClose: () => void;
  /** Audience mode: "restaurant" highlights food subtotal & PIN; "customer" highlights full total & delivery fee */
  viewerRole?: "restaurant" | "customer";
  /** Optional fallback restaurant name/logo when viewing from RestaurantDashboard */
  restaurantFallback?: {
    name?: string;
    logo?: string;
    address?: string;
  };
  /** Optional image resolver (e.g., matching dish image from menu) */
  resolveItemImage?: (item: ReceiptOrderItem) => string;
  /** Leave undefined for now; pass a handler later when PDF generation is ready */
  onDownloadPdf?: (order: ReceiptOrderData) => void;
}

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  order,
  onClose,
  viewerRole = "customer",
  restaurantFallback,
  resolveItemImage,
  onDownloadPdf
}) => {
  if (!order) return null;

  const items = Array.isArray(order.items) ? order.items : [];

  const computedSubtotal =
    typeof order.subtotal === "number"
      ? order.subtotal
      : items.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1), 0);

  const deliveryFee = Number(order.deliveryFee ?? order.delivery_fee ?? 0);
  const discount = Number(order.discount ?? 0);
  const computedTotal =
    typeof order.total === "number"
      ? order.total
      : Math.max(0, computedSubtotal + deliveryFee - discount);

  const restaurantTitle =
    order.restaurantName || restaurantFallback?.name || "Établissement Foodi";
  const restaurantLogo = order.restaurantLogo || restaurantFallback?.logo;
  const restaurantAddr = order.restaurantAddress || restaurantFallback?.address;

  const rawSt = String(order.rawStatus ?? order.status ?? "").toLowerCase().trim();
  const frontSt = String(order.status ?? "").toLowerCase().trim();
  const delivSt = String(order.delivery_status ?? "").toLowerCase().trim();

  const isCancelled =
    rawSt === "cancelled" || rawSt === "rejected" || frontSt === "cancelled";
  const isDelivered =
    rawSt === "completed" ||
    rawSt === "delivered" ||
    frontSt === "delivered" ||
    delivSt === "delivered";

  const statusConfig = isCancelled
    ? {
        label: "Annulée / Refusée",
        badgeClass: "bg-red-50 text-red-600 border-red-200",
        Icon: XCircle
      }
    : isDelivered
    ? {
        label: "Livrée",
        badgeClass: "bg-emerald-50 text-[#12A150] border-emerald-200",
        Icon: CheckCircle2
      }
    : {
        label: "En cours",
        badgeClass: "bg-[#FFF3EA] text-[#FF5A00] border-[#FF5A00]/25",
        Icon: Clock
      };

  const StatusIcon = statusConfig.Icon;
  const pdfEnabled = typeof onDownloadPdf === "function";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#0B1020]/10 animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 py-4 bg-[#FAF8F5] border-b border-[#0B1020]/8 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm text-[#0B1020] leading-tight">
                Reçu de commande
              </h3>
              <p className="font-mono text-[11px] font-bold text-[#7A8194] truncate">
                #{order.id} {order.date || order.createdAt ? `• ${order.date || order.createdAt}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white hover:bg-[#0B1020]/5 border border-[#0B1020]/8 flex items-center justify-center text-[#7A8194] hover:text-[#0B1020] cursor-pointer shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Brand + Status Strip */}
          <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#0B1020]/8 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {restaurantLogo ? (
                  <img
                    src={restaurantLogo}
                    alt={restaurantTitle}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Store className="w-4 h-4 text-[#FF5A00]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-black text-sm text-[#0B1020] truncate">{restaurantTitle}</p>
                {restaurantAddr && (
                  <p className="text-[11px] text-[#7A8194] truncate">{restaurantAddr}</p>
                )}
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 ${statusConfig.badgeClass}`}
            >
              <StatusIcon className="w-3 h-3" />
              <span>{statusConfig.label}</span>
            </span>
          </div>

          {/* Customer, Address & Courier Info */}
          <div className="p-3.5 rounded-2xl bg-white border border-[#0B1020]/8 space-y-2">
            {order.customerName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-semibold">
                  <User className="w-3.5 h-3.5 text-[#FF5A00]" />
                  <span>Client</span>
                </span>
                <span className="font-black text-[#0B1020]">{order.customerName}</span>
              </div>
            )}

            {order.customerPhone && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-semibold">
                  <Phone className="w-3.5 h-3.5 text-[#FF5A00]" />
                  <span>Téléphone</span>
                </span>
                <span className="font-bold text-[#0B1020]">{order.customerPhone}</span>
              </div>
            )}

            {(order.address || order.neighborhood) && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-semibold shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-[#FF5A00]" />
                  <span>Adresse</span>
                </span>
                <span className="font-bold text-[#0B1020] text-right">
                  {order.address || order.neighborhood}
                </span>
              </div>
            )}

            {order.courierName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-semibold">
                  <Bike className="w-3.5 h-3.5 text-[#12A150]" />
                  <span>Livreur</span>
                </span>
                <span className="font-bold text-[#0B1020]">{order.courierName}</span>
              </div>
            )}

            {order.paymentMethod && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-semibold">
                  <FileText className="w-3.5 h-3.5 text-[#7A8194]" />
                  <span>Paiement</span>
                </span>
                <span className="font-bold text-[#0B1020] uppercase">{order.paymentMethod}</span>
              </div>
            )}

            {order.pickupVerificationCode && !isCancelled && !isDelivered && (
              <div className="pt-2 mt-1 border-t border-dashed border-[#0B1020]/10 flex items-center justify-between">
                <span className="text-[#7A8194] flex items-center gap-1.5 font-bold">
                  <KeyRound className="w-3.5 h-3.5 text-[#12A150]" />
                  <span>Code PIN remise</span>
                </span>
                <span className="font-mono font-black text-sm tracking-widest bg-emerald-50 text-[#12A150] px-2.5 py-0.5 rounded-lg border border-emerald-200">
                  {order.pickupVerificationCode}
                </span>
              </div>
            )}
          </div>

          {/* Ordered Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                Articles commandés ({items.length})
              </span>
            </div>

            <div className="rounded-2xl border border-[#0B1020]/8 divide-y divide-[#0B1020]/6 overflow-hidden">
              {items.length === 0 ? (
                <p className="p-4 text-center text-[#7A8194]">Aucun article détaillé.</p>
              ) : (
                items.map((it, idx) => {
                  const imgSrc = resolveItemImage ? resolveItemImage(it) : it.image;
                  return (
                    <div
                      key={idx}
                      className="p-2.5 bg-white flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {imgSrc && (
                          <img
                            src={imgSrc}
                            alt={it.name}
                            className="w-9 h-9 rounded-xl object-cover border border-[#0B1020]/8 bg-[#FAF8F5] shrink-0"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = "none";
                            }}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0B1020] truncate">
                            <span className="text-[#FF5A00] font-black">{it.quantity}x</span>{" "}
                            {it.name}
                          </p>
                          {it.options && (
                            <p className="text-[10px] text-[#7A8194] truncate">{it.options}</p>
                          )}
                        </div>
                      </div>
                      <span className="font-black text-[#0B1020] shrink-0">
                        {(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(2)} DH
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Customer Note */}
          {order.instructions && (
            <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-950">
              <strong className="font-black">Note :</strong> {order.instructions}
            </div>
          )}

          {/* Price Breakdown */}
          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-dashed border-[#0B1020]/15 space-y-2">
            <div className="flex items-center justify-between text-[#7A8194] font-bold">
              <span>Sous-total plats</span>
              <span className="text-[#0B1020]">{computedSubtotal.toFixed(2)} DH</span>
            </div>

            {viewerRole === "customer" && (
              <div className="flex items-center justify-between text-[#7A8194] font-bold">
                <span>Frais de livraison</span>
                <span className="text-[#0B1020]">
                  {deliveryFee === 0 ? "Gratuit" : `${deliveryFee.toFixed(2)} DH`}
                </span>
              </div>
            )}

            {discount > 0 && (
              <div className="flex items-center justify-between text-[#12A150] font-bold">
                <span>Réduction</span>
                <span>-{discount.toFixed(2)} DH</span>
              </div>
            )}

            <div className="pt-2 border-t border-[#0B1020]/10 flex items-center justify-between">
              <span className="font-black uppercase text-[#0B1020]">
                {viewerRole === "restaurant" ? "Total part restaurant" : "Total payé"}
              </span>
              <span className="text-lg font-black text-[#FF5A00]">
                {(viewerRole === "restaurant" ? computedSubtotal : computedTotal).toFixed(2)} DH
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions: Disabled PDF Download Placeholder + Close */}
        <div className="px-5 py-3.5 bg-white border-t border-[#0B1020]/8 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!pdfEnabled}
            onClick={() => pdfEnabled && onDownloadPdf(order)}
            title={
              pdfEnabled
                ? "Télécharger le reçu au format PDF"
                : "L'export PDF sera activé prochainement"
            }
            className={`flex-1 py-2.5 px-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 border transition-colors ${
              pdfEnabled
                ? "bg-[#FFF3EA] text-[#FF5A00] border-[#FF5A00]/25 hover:bg-[#FF5A00] hover:text-white cursor-pointer"
                : "bg-[#FAF8F5] text-[#94A3B8] border-[#0B1020]/10 cursor-not-allowed"
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Télécharger PDF</span>
            {!pdfEnabled && (
              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#0B1020]/6 text-[#7A8194] font-extrabold">
                Bientôt
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl bg-[#0B1020] hover:bg-[#1c243b] text-white text-xs font-black cursor-pointer transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};