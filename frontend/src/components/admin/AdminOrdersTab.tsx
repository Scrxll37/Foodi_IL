import React from "react";
import { FileSpreadsheet, FileText, MapPin, ShoppingBag } from "lucide-react";

interface AdminOrdersTabProps {
  ordersList: any[];
  filteredOrders: any[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onExportCsv: () => void;
  onOpenReceipt: (order: any) => void;
  onViewOrder: (orderId: string) => void;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  ordersList,
  filteredOrders,
  statusFilter,
  onStatusFilterChange,
  onExportCsv,
  onOpenReceipt,
  onViewOrder,
}) => {
  const renderStatusBadge = (status: string) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("livré") || s === "delivered") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
          Livrée
        </span>
      );
    }
    if (s.includes("cours") || s === "delivering" || s === "preparing" || s === "picked_up") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-50 text-blue-600 border border-blue-200">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          En cours
        </span>
      );
    }
    if (s.includes("annul") || s === "cancelled") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-600 border border-red-200">
          Annulée
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300/40">
        {status}
      </span>
    );
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: "all", label: `Toutes (${ordersList.length})` },
            { id: "pending", label: "En cours" },
            { id: "completed", label: "Livrées" },
            { id: "cancelled", label: "Annulées" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onStatusFilterChange(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                statusFilter === f.id
                  ? "bg-[#0B1020] text-white"
                  : "bg-[#FAF8F5] text-[#3B4256] hover:bg-[#0B1020]/5"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
          <span>Exporter Commandes CSV</span>
        </button>
      </div>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#7A8194] font-bold">
          Aucune commande trouvée pour ces critères.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                <th className="py-3 px-3">Commande</th>
                <th className="py-3 px-3">Restaurant</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Livreur</th>
                <th className="py-3 px-3">Total TTC</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1020]/6">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                  <td className="py-3 px-3">
                    <span className="font-mono font-black block text-[#0B1020]">#{o.id}</span>
                    <span className="text-[10px] text-[#7A8194]">{o.date}</span>
                  </td>
                  <td className="py-3 px-3 font-bold text-[#0B1020]">{o.restaurantName}</td>
                  <td className="py-3 px-3 text-[#0B1020]">{o.customerName || "Client Foodi"}</td>
                  <td className="py-3 px-3 text-[#7A8194] font-semibold">
                    {o.courierName || "En attente"}
                  </td>
                  <td className="py-3 px-3 font-black text-[#0B1020]">{o.total} DH</td>
                  <td className="py-3 px-3">{renderStatusBadge(o.status)}</td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(o)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FFF3EA] hover:bg-[#FF5A00] hover:text-white text-[#FF5A00] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Reçu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewOrder(String(o.id))}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black cursor-pointer transition-colors"
                      >
                        Carte & Détails
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
