import React, { useState } from "react";
import { Download, FileText, MapPin, Receipt, Store, Truck, User, X } from "lucide-react";

interface OrderReceiptModalProps {
  order: any | null;
  onClose: () => void;
  viewerRole?: "restaurant" | "customer" | "courier" | "admin";
  restaurantFallback?: {
    name?: string;
    logo?: string;
    address?: string;
  };
  resolveItemImage?: (item: any) => string;
}

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  order,
  onClose,
  restaurantFallback,
  resolveItemImage
}) => {
  const [exporting, setExporting] = useState(false);

  if (!order) return null;

  const restaurantName =
    order.restaurantName || order.restaurant?.name || restaurantFallback?.name || "Restaurant Foodi";
  const restaurantAddress =
    order.restaurantAddress || order.restaurant?.address || restaurantFallback?.address || "";
  const items = Array.isArray(order.items) ? order.items : [];
  const subtotal = Number(
    order.subtotal ??
      items.reduce((acc: number, it: any) => acc + Number(it.price || 0) * Number(it.quantity || 1), 0)
  );
  const deliveryFee = Number(order.deliveryFee ?? order.delivery_fee ?? 0);
  const total = Number(order.total ?? subtotal + deliveryFee);

  const rawStatus = String(order.rawStatus ?? order.status ?? "").toLowerCase();
  const statusLabel =
    rawStatus === "cancelled" || rawStatus === "rejected"
      ? "Annulée / Refusée"
      : rawStatus === "completed" || rawStatus === "delivered"
      ? "Livrée"
      : rawStatus === "ready_for_pickup" || rawStatus === "ready"
      ? "Prête pour remise"
      : "En cours";

  const handleExportReceiptPdf = async () => {
    if (exporting) return;
    setExporting(true);

    try {
      const token = localStorage.getItem("token") || localStorage.getItem("auth_token") || "";
      const apiBase = (import.meta as any).env?.VITE_API_URL || "/api";

      const response = await fetch(`${apiBase}/restaurant/reports/receipt-pdf`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/pdf",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          orderId: String(order.id),
          date: String(order.date || ""),
          statusLabel,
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

      if (!response.ok) throw new Error("Erreur export reçu PDF");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `recu-foodi-${String(order.id)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#0B1020]/10 text-[#0B1020] flex flex-col max-h-[90vh]">
        {/* Header with Foodi Logo */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#0B1020]/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="Foodi" className="w-9 h-9 object-contain" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-base tracking-tight text-[#0B1020]">
                  Foodi <span className="text-[#FF5A00]">Reçu</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FFF3EA] text-[#FF5A00]">
                  #{order.id}
                </span>
              </div>
              <p className="text-[11px] text-[#7A8194] font-semibold">
                {order.date || "Commande Foodi"} • {statusLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportReceiptPdf}
              disabled={exporting}
              className="px-3 py-1.5 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? "PDF..." : "Exporter PDF"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] hover:bg-[#0B1020]/5 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-[#7A8194] flex items-center gap-1">
                <Store className="w-3 h-3 text-[#FF5A00]" />
                <span>Établissement</span>
              </span>
              <p className="font-black text-[#0B1020]">{restaurantName}</p>
              {restaurantAddress && (
                <p className="text-[11px] text-[#7A8194]">{restaurantAddress}</p>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-[#7A8194] flex items-center gap-1">
                <User className="w-3 h-3 text-[#FF5A00]" />
                <span>Client</span>
              </span>
              <p className="font-black text-[#0B1020]">{order.customerName || "Client Foodi"}</p>
              {order.neighborhood && (
                <p className="text-[11px] text-[#7A8194] flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{order.neighborhood}</span>
                </p>
              )}
              {order.courierName && (
                <p className="text-[11px] text-[#12A150] font-bold flex items-center gap-1">
                  <Truck className="w-3 h-3 shrink-0" />
                  <span>Livreur : {order.courierName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-[#FF5A00]" />
              <span>Articles commandés ({items.length})</span>
            </h4>

            <div className="divide-y divide-[#0B1020]/6 border border-[#0B1020]/8 rounded-2xl overflow-hidden">
              {items.map((it: any, idx: number) => (
                <div
                  key={idx}
                  className="p-3 flex items-center justify-between gap-3 bg-white hover:bg-[#FAF8F5]/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {resolveItemImage && (
                      <img
                        src={resolveItemImage(it)}
                        alt={it.name}
                        className="w-9 h-9 rounded-lg object-cover border border-[#0B1020]/8 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-black text-[#0B1020] truncate">
                        <span className="text-[#FF5A00]">{it.quantity}x</span> {it.name}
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
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-2">
            <div className="flex items-center justify-between text-[#7A8194] font-bold">
              <span>Sous-total plats</span>
              <span className="text-[#0B1020]">{subtotal.toFixed(2)} DH</span>
            </div>
            {deliveryFee > 0 && (
              <div className="flex items-center justify-between text-[#7A8194] font-bold">
                <span>Frais de livraison</span>
                <span className="text-[#0B1020]">{deliveryFee.toFixed(2)} DH</span>
              </div>
            )}
            <div className="pt-2 border-t border-[#0B1020]/10 flex items-center justify-between">
              <span className="font-black text-sm text-[#0B1020]">Total</span>
              <span className="font-black text-base text-[#FF5A00]">{total.toFixed(2)} DH</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#FAF8F5] border-t border-[#0B1020]/8 flex items-center justify-between text-[11px] text-[#7A8194] font-bold">
          <span className="inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[#FF5A00]" />
            <span>Ticket Foodi</span>
          </span>
          <span className="font-black text-[#0B1020]/70">dev by faical</span>
        </div>
      </div>
    </div>
  );
};

export default OrderReceiptModal;