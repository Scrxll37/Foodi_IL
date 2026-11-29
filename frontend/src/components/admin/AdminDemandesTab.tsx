import React from "react";
import {
  CheckCircle2,
  FileCheck2,
  IdCard,
  Plus,
  Store,
  UserCheck,
  UserX
} from "lucide-react";
import { AdminCourier, AdminRestaurant } from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  handleAdminImageError,
  DEFAULT_AVATAR,
  DEFAULT_RESTAURANT_LOGO
} from "../../utils/adminImageUtils";

interface AdminDemandesTabProps {
  type: "drivers" | "restaurants";
  pendingCouriers: AdminCourier[];
  pendingRestaurants: AdminRestaurant[];
  onOpenAddModal: () => void;
  onViewDriverDossier: (id: string) => void;
  onViewRestaurantDossier: (id: string) => void;
  onUpdateCourierStatus: (id: string, status: "active" | "rejected") => void;
  onUpdateRestaurantStatus: (id: string, status: "active" | "rejected") => void;
}

export const AdminDemandesTab: React.FC<AdminDemandesTabProps> = ({
  type,
  pendingCouriers,
  pendingRestaurants,
  onOpenAddModal,
  onViewDriverDossier,
  onViewRestaurantDossier,
  onUpdateCourierStatus,
  onUpdateRestaurantStatus,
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

  if (type === "drivers") {
    return (
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
          <div>
            <h2 className="font-black text-base flex items-center gap-2">
              <IdCard className="w-5 h-5 text-[#FF5A00]" />
              <span>Candidatures Livreurs à Examiner ({pendingCouriers.length})</span>
            </h2>
            <p className="text-xs text-[#7A8194]">
              Contrôlez les pièces KYC avant activation sur la flotte Foodi Agadir
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau candidat</span>
          </button>
        </div>

        {pendingCouriers.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#12A150]" />
            <p className="text-sm font-black text-[#0B1020]">
              Toutes les candidatures de livreurs ont été traitées.
            </p>
            <p className="text-xs text-[#7A8194]">
              Les nouveaux candidats apparaîtront automatiquement ici dès soumission.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pendingCouriers.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-3"
              >
                <div className="flex items-center justify-between">
                  {renderStatusBadge(c.status)}
                  <span className="text-[11px] font-bold text-[#7A8194]">{c.appliedDate}</span>
                </div>

                <div className="flex items-center gap-3">
                  <img
                    src={resolveAdminImageUrl(c.photoUrl, DEFAULT_AVATAR)}
                    alt={c.fullName}
                    onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
                    className="w-12 h-12 rounded-2xl object-cover border border-[#0B1020]/10"
                  />
                  <div className="min-w-0">
                    <p className="font-black text-sm text-[#0B1020] truncate">{c.fullName}</p>
                    <p className="text-xs text-[#7A8194] truncate">{c.phone}</p>
                    <p className="text-[11px] text-[#7A8194] truncate">{c.email || "Email non renseigné"}</p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white border border-[#0B1020]/6 text-xs space-y-1">
                  <p>
                    CIN : <strong>{c.cin || "Non renseigné"}</strong>
                  </p>
                  <p>
                    Véhicule :{" "}
                    <strong>
                      {c.vehicleBrand} {c.vehicleModel} ({c.vehiclePlate || "—"})
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onViewDriverDossier(c.id)}
                    className="flex-1 py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black transition-colors cursor-pointer"
                  >
                    Dossier KYC
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCourierStatus(c.id, "rejected")}
                    className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black transition-colors cursor-pointer"
                  >
                    Refuser
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCourierStatus(c.id, "active")}
                    className="px-3 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black transition-colors cursor-pointer"
                  >
                    Valider
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Type === "restaurants"
  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
        <div>
          <h2 className="font-black text-base flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-[#FF5A00]" />
            <span>Demandes d'Adhésion Restaurants ({pendingRestaurants.length})</span>
          </h2>
          <p className="text-xs text-[#7A8194]">
            Validez les nouveaux établissements partenaires à Agadir
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau restaurant</span>
        </button>
      </div>

      {pendingRestaurants.length === 0 ? (
        <div className="py-14 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 mx-auto text-[#12A150]" />
          <p className="text-sm font-black text-[#0B1020]">
            Toutes les demandes de restaurants ont été traitées.
          </p>
          <p className="text-xs text-[#7A8194]">
            Les nouveaux dossiers de gérants apparaîtront automatiquement dès soumission.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pendingRestaurants.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-3"
            >
              <div className="flex items-center justify-between">
                {renderStatusBadge(r.status)}
                <span className="text-[11px] font-bold text-[#7A8194]">{r.appliedDate}</span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={resolveAdminImageUrl(r.logo, DEFAULT_RESTAURANT_LOGO)}
                  alt={r.name}
                  onError={(e) => handleAdminImageError(e, DEFAULT_RESTAURANT_LOGO)}
                  className="w-12 h-12 rounded-2xl object-cover border border-[#0B1020]/10"
                />
                <div className="min-w-0">
                  <p className="font-black text-sm text-[#0B1020] truncate">{r.name}</p>
                  <p className="text-xs text-[#7A8194] truncate">
                    Gérant : <strong>{r.managerName}</strong>
                  </p>
                  <p className="text-[11px] text-[#7A8194] truncate">{r.phone}</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-[#0B1020]/6 text-xs space-y-1">
                <p>
                  Quartier : <strong>{r.neighborhood}</strong>
                </p>
                <p>
                  Spécialité : <strong>{r.cuisine}</strong>
                </p>
                <p>
                  RC / ICE :{" "}
                  <strong>
                    {r.rcNumber || "—"} / {r.iceNumber || "—"}
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onViewRestaurantDossier(r.id)}
                  className="flex-1 py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black transition-colors cursor-pointer"
                >
                  Dossier Partenaire
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRestaurantStatus(r.id, "rejected")}
                  className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black transition-colors cursor-pointer"
                >
                  Refuser
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRestaurantStatus(r.id, "active")}
                  className="px-3 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black transition-colors cursor-pointer"
                >
                  Valider
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
