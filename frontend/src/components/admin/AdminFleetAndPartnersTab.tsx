import React from "react";
import { Bike, FileSpreadsheet, Plus, Star, Store } from "lucide-react";
import { AdminCourier, AdminRestaurant, PlatformPricingSettings } from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  handleAdminImageError,
  DEFAULT_AVATAR,
  DEFAULT_RESTAURANT_LOGO
} from "../../utils/adminImageUtils";

interface AdminFleetAndPartnersTabProps {
  tab: "livreurs" | "restaurants";
  couriers: AdminCourier[];
  restaurants: AdminRestaurant[];
  filteredCouriers: AdminCourier[];
  filteredRestaurants: AdminRestaurant[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onOpenAddModal: () => void;
  onExportCsv: (scope: "couriers" | "restaurants") => void;
  onViewDriverDossier: (id: string) => void;
  onViewRestaurantDossier: (id: string) => void;
  pricingSettings: PlatformPricingSettings;
}

export const AdminFleetAndPartnersTab: React.FC<AdminFleetAndPartnersTabProps> = ({
  tab,
  couriers,
  restaurants,
  filteredCouriers,
  filteredRestaurants,
  statusFilter,
  onStatusFilterChange,
  onOpenAddModal,
  onExportCsv,
  onViewDriverDossier,
  onViewRestaurantDossier,
  pricingSettings,
}) => {
  const renderStatusBadge = (status: string) => {
    const s = String(status || "").toLowerCase();
    if (s === "active" || s === "approved") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
          Actif
        </span>
      );
    }
    if (s === "pending") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300/40">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          En attente
        </span>
      );
    }
    if (s === "suspended") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-600 border border-red-200">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
          Suspendu
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-gray-100 text-[#7A8194]">
        {status}
      </span>
    );
  };

  if (tab === "livreurs") {
    return (
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
        {/* Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "all", label: `Tous (${couriers.length})` },
              { id: "active", label: "Actifs" },
              { id: "pending", label: "En attente" },
              { id: "suspended", label: "Suspendus" },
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExportCsv("couriers")}
              className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
              <span>Exporter CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-3.5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nouveau coursier</span>
            </button>
          </div>
        </div>

        {/* Couriers Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                <th className="py-3 px-3">Livreur</th>
                <th className="py-3 px-3">Disponibilité</th>
                <th className="py-3 px-3">Véhicule</th>
                <th className="py-3 px-3">Courses</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1020]/6">
              {filteredCouriers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveAdminImageUrl(c.photoUrl, DEFAULT_AVATAR)}
                        alt={c.fullName}
                        onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
                        className="w-9 h-9 rounded-xl object-cover border border-[#0B1020]/8"
                      />
                      <div>
                        <p className="font-black text-[#0B1020]">{c.fullName}</p>
                        <p className="text-[11px] text-[#7A8194]">
                          {c.phone} • CIN {c.cin || "—"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                        c.isOnline
                          ? "bg-emerald-50 text-[#12A150]"
                          : "bg-neutral-100 text-[#7A8194]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          c.isOnline ? "bg-[#12A150]" : "bg-gray-400"
                        }`}
                      />
                      {c.isOnline ? "En ligne" : "Hors ligne"}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#0B1020]">
                    {c.vehicleBrand} {c.vehicleModel} ({c.vehiclePlate || "—"})
                  </td>
                  <td className="py-3 px-3 font-bold text-[#0B1020]">
                    {c.totalDeliveries}{" "}
                    <span className="text-[#FF5A00] font-black">
                      ({c.rating.toFixed(1)}★)
                    </span>
                  </td>
                  <td className="py-3 px-3">{renderStatusBadge(c.status)}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onViewDriverDossier(c.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black cursor-pointer transition-colors"
                    >
                      Dossier
                    </button>
                  </td>
                </tr>
              ))}
              {filteredCouriers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#7A8194] font-bold">
                    Aucun livreur trouvé avec ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // tab === "restaurants"
  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: "all", label: `Tous (${restaurants.length})` },
            { id: "active", label: "Actifs" },
            { id: "pending", label: "En attente" },
            { id: "suspended", label: "Suspendus" },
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onExportCsv("restaurants")}
            className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
            <span>Exporter CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-3.5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau restaurant</span>
          </button>
        </div>
      </div>

      {/* Restaurants Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
              <th className="py-3 px-3">Établissement</th>
              <th className="py-3 px-3">Gérant & Contact</th>
              <th className="py-3 px-3">RC / ICE</th>
              <th className="py-3 px-3">Succursales</th>
              <th className="py-3 px-3">Commissions & Frais</th>
              <th className="py-3 px-3">Statut</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0B1020]/6">
            {filteredRestaurants.map((r) => (
              <tr key={r.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={resolveAdminImageUrl(r.logo, DEFAULT_RESTAURANT_LOGO)}
                      alt={r.name}
                      onError={(e) => handleAdminImageError(e, DEFAULT_RESTAURANT_LOGO)}
                      className="w-9 h-9 rounded-xl object-cover border border-[#0B1020]/8"
                    />
                    <div>
                      <p className="font-black text-[#0B1020]">{r.name}</p>
                      <p className="text-[11px] text-[#7A8194]">
                        {r.cuisine} • {r.neighborhood}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <p className="font-bold text-[#0B1020]">{r.managerName}</p>
                  <p className="text-[11px] text-[#7A8194]">{r.phone}</p>
                </td>
                <td className="py-3 px-3 font-semibold text-[#0B1020]">
                  {r.rcNumber || "—"} / {r.iceNumber || "—"}
                </td>
                <td className="py-3 px-3 font-bold text-[#0B1020]">
                  {r.branches.length} point{r.branches.length > 1 ? "s" : ""}
                </td>
                <td className="py-3 px-3">
                  <span className="font-bold text-[#0B1020]">{r.commissionRate}%</span>
                  <p className="text-[10px] text-[#7A8194]">
                    {r.deliveryPricingMode === "km"
                      ? `${pricingSettings.pricePerKm} DH/km`
                      : `${r.customDeliveryFee} DH fixe`}
                  </p>
                </td>
                <td className="py-3 px-3">{renderStatusBadge(r.status)}</td>
                <td className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => onViewRestaurantDossier(r.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black cursor-pointer transition-colors"
                  >
                    Dossier
                  </button>
                </td>
              </tr>
            ))}
            {filteredRestaurants.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-[#7A8194] font-bold">
                  Aucun restaurant partenaire trouvé avec ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
