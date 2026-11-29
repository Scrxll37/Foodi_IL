import React from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Bike,
  ChevronRight,
  Coins,
  FileCheck2,
  FileSpreadsheet,
  IdCard,
  Phone,
  ShoppingBag,
  Star,
  Wallet
} from "lucide-react";
import { AdminCourier, AdminRestaurant, AdminTab } from "../../types/adminTypes";
import { resolveAdminImageUrl, handleAdminImageError, DEFAULT_AVATAR } from "../../utils/adminImageUtils";

interface AdminOverviewTabProps {
  totalRevenue: number;
  totalFoodiCommission: number;
  onlineCouriersCount: number;
  totalCouriersCount: number;
  totalOrdersCount: number;
  pendingCouriers: AdminCourier[];
  pendingRestaurants: AdminRestaurant[];
  couriers: AdminCourier[];
  onSelectTab: (tab: AdminTab) => void;
  onViewDriverDossier: (driverId: string) => void;
  onExportSummaryCsv: () => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  totalRevenue,
  totalFoodiCommission,
  onlineCouriersCount,
  totalCouriersCount,
  totalOrdersCount,
  pendingCouriers,
  pendingRestaurants,
  couriers,
  onSelectTab,
  onViewDriverDossier,
  onExportSummaryCsv,
}) => {
  return (
    <div className="space-y-6">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: CA Brut */}
        <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#7A8194] uppercase tracking-wider">
              Volume d'Affaires Brut
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-[#0B1020]">
              {totalRevenue.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} <span className="text-xs font-bold text-[#7A8194]">DH</span>
            </span>
            <p className="text-[11px] text-[#7A8194] mt-1 flex items-center gap-1">
              <span className="text-[#12A150] font-bold">Flux total</span> commandes livrées
            </p>
          </div>
        </div>

        {/* KPI 2: Commissions Foodi */}
        <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#7A8194] uppercase tracking-wider">
              Commissions Foodi
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#E8F8EE] text-[#12A150] flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-[#12A150]">
              {totalFoodiCommission.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} <span className="text-xs font-bold text-[#7A8194]">DH</span>
            </span>
            <p className="text-[11px] text-[#7A8194] mt-1 flex items-center gap-1">
              <span className="font-bold text-[#0B1020]">Revenu plateforme</span> net
            </p>
          </div>
        </div>

        {/* KPI 3: Flotte en Direct */}
        <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#7A8194] uppercase tracking-wider">
              Flotte en Direct
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#EAF2FF] text-[#1D6AE5] flex items-center justify-center">
              <Bike className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-[#0B1020]">
              {onlineCouriersCount} <span className="text-xs font-bold text-[#7A8194]">/ {totalCouriersCount} actifs</span>
            </span>
            <p className="text-[11px] text-[#7A8194] mt-1 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#12A150] animate-pulse" />
              <span>Disponibles à Agadir</span>
            </p>
          </div>
        </div>

        {/* KPI 4: Commandes enregistrées */}
        <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#7A8194] uppercase tracking-wider">
              Commandes Totales
            </span>
            <div className="w-9 h-9 rounded-2xl bg-[#FAF8F5] text-[#0B1020] flex items-center justify-center border border-[#0B1020]/8">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-[#0B1020]">
              {totalOrdersCount}
            </span>
            <p className="text-[11px] text-[#7A8194] mt-1 flex items-center gap-1">
              <span>Supervision temps réel</span>
            </p>
          </div>
        </div>
      </div>

      {/* Pending Application Alert Cards */}
      {(pendingCouriers.length > 0 || pendingRestaurants.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendingCouriers.length > 0 && (
            <div className="p-4 rounded-3xl bg-[#FFF8F2] border border-[#FF5A00]/20 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FF5A00] text-white flex items-center justify-center shrink-0">
                  <IdCard className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-[#0B1020]">
                    {pendingCouriers.length} candidature{pendingCouriers.length > 1 ? "s" : ""} livreur{pendingCouriers.length > 1 ? "s" : ""}
                  </h4>
                  <p className="text-xs text-[#7A8194]">
                    Dossiers KYC en attente de vérification
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("dossiers_livreurs")}
                className="px-3.5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <span>Examiner</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {pendingRestaurants.length > 0 && (
            <div className="p-4 rounded-3xl bg-[#FFF8F2] border border-[#FF5A00]/20 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FF5A00] text-white flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-[#0B1020]">
                    {pendingRestaurants.length} demande{pendingRestaurants.length > 1 ? "s" : ""} restaurant{pendingRestaurants.length > 1 ? "s" : ""}
                  </h4>
                  <p className="text-xs text-[#7A8194]">
                    Nouveaux établissements partenaires
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("dossiers_restaurants")}
                className="px-3.5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <span>Examiner</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Live Fleet Preview */}
      <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-black text-base">Flotte de Coursiers en Direct</h2>
            <p className="text-xs text-[#7A8194]">
              Suivi GPS et statut de disponibilité à Agadir
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportSummaryCsv}
              className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
              <span>Export Synthèse CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab("livreurs")}
              className="px-3 py-1.5 rounded-xl bg-[#0B1020] text-white text-xs font-black cursor-pointer hover:bg-[#1a2238] transition-colors"
            >
              Voir tout ({couriers.length})
            </button>
          </div>
        </div>

        {couriers.length === 0 ? (
          <div className="py-12 text-center text-[#7A8194] text-xs font-bold">
            Aucun livreur enregistré pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {couriers.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={resolveAdminImageUrl(c.photoUrl, DEFAULT_AVATAR)}
                      alt={c.fullName}
                      onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
                      className="w-10 h-10 rounded-xl object-cover border border-[#0B1020]/10"
                    />
                    <span
                      className={`w-2.5 h-2.5 rounded-full absolute -top-1 -right-1 border-2 border-white ${
                        c.isOnline ? "bg-[#12A150]" : "bg-gray-400"
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-black text-xs text-[#0B1020] truncate">
                      {c.fullName}
                    </h4>
                    <p className="text-[11px] text-[#7A8194] truncate">
                      {c.vehicleBrand} {c.vehicleModel} • {c.vehiclePlate || "N/A"}
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-[#7A8194]">
                      <span className="flex items-center gap-0.5 text-[#FF5A00] font-black">
                        <Star className="w-3 h-3 fill-current" />
                        {c.rating.toFixed(1)}
                      </span>
                      <span>•</span>
                      <span>{c.totalDeliveries} courses</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onViewDriverDossier(c.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black transition-colors cursor-pointer shrink-0"
                >
                  Dossier
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
