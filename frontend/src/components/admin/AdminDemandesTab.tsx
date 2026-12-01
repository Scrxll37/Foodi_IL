import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  FolderOpen,
  IdCard
} from "lucide-react";
import { AdminCourier, AdminRestaurant } from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  fetchProtectedAdminImage,
  revokeAdminBlobUrls,
  handleAdminImageError,
  DEFAULT_AVATAR,
  DEFAULT_RESTAURANT_LOGO
} from "../../utils/adminImageUtils";

interface AdminDemandesTabProps {
  type: "drivers" | "restaurants";
  pendingCouriers: AdminCourier[];
  pendingRestaurants: AdminRestaurant[];
  onViewDriverDossier: (id: string) => void;
  onViewRestaurantDossier: (id: string) => void;
}

const SecureCardImage: React.FC<{
  rawUrl?: string;
  fallback: string;
  alt: string;
  className?: string;
}> = ({ rawUrl, fallback, alt, className }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    setBlobUrl(null);

    if (!rawUrl) return;

    (async () => {
      try {
        const fetched = await fetchProtectedAdminImage(rawUrl);
        if (fetched) {
          if (fetched.startsWith("blob:")) createdUrls.push(fetched);
          if (!cancelled) setBlobUrl(fetched);
        }
      } catch {
        // Fallback handled below
      }
    })();

    return () => {
      cancelled = true;
      revokeAdminBlobUrls(createdUrls);
    };
  }, [rawUrl]);

  const src = blobUrl || resolveAdminImageUrl(rawUrl, fallback);

  return (
    <img
      src={src}
      alt={alt}
      onError={(e) => handleAdminImageError(e, fallback)}
      className={className}
    />
  );
};

export const AdminDemandesTab: React.FC<AdminDemandesTabProps> = ({
  type,
  pendingCouriers,
  pendingRestaurants,
  onViewDriverDossier,
  onViewRestaurantDossier,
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
        <div className="pb-3 border-b border-[#0B1020]/8">
          <h2 className="font-black text-base flex items-center gap-2">
            <IdCard className="w-5 h-5 text-[#FF5A00]" />
            <span>Candidatures Livreurs à Examiner ({pendingCouriers.length})</span>
          </h2>
          <p className="text-xs text-[#7A8194]">
            Ouvrez un dossier pour examiner les pièces KYC du candidat
          </p>
        </div>

        {pendingCouriers.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#12A150]" />
            <p className="text-sm font-black text-[#0B1020]">
              Toutes les candidatures de livreurs ont été traitées.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pendingCouriers.map((c) => {
              const courierPhoto =
                c.photoUrl ||
                (c as any).photo_url ||
                (c as any).avatar_path ||
                (c as any).avatarUrl;

              return (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    {renderStatusBadge(c.status)}
                    <span className="text-[11px] font-bold text-[#7A8194]">{c.appliedDate}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <SecureCardImage
                      rawUrl={courierPhoto}
                      fallback={DEFAULT_AVATAR}
                      alt={c.fullName}
                      className="w-12 h-12 rounded-2xl object-cover border border-[#0B1020]/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-black text-sm text-[#0B1020] truncate">{c.fullName}</p>
                      <p className="text-xs text-[#7A8194] truncate">{c.phone}</p>
                      <p className="text-[11px] text-[#7A8194] truncate">
                        {c.email || "Email non renseigné"}
                      </p>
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

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onViewDriverDossier(c.id)}
                      className="w-full py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[#FF5A00]" />
                      <span>Dossier</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
      <div className="pb-3 border-b border-[#0B1020]/8">
        <h2 className="font-black text-base flex items-center gap-2">
          <FileCheck2 className="w-5 h-5 text-[#FF5A00]" />
          <span>Demandes d'Adhésion Restaurants ({pendingRestaurants.length})</span>
        </h2>
        <p className="text-xs text-[#7A8194]">
          Ouvrez un dossier pour consulter les informations de l'établissement
        </p>
      </div>

      {pendingRestaurants.length === 0 ? (
        <div className="py-14 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 mx-auto text-[#12A150]" />
          <p className="text-sm font-black text-[#0B1020]">
            Toutes les demandes de restaurants ont été traitées.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pendingRestaurants.map((r) => {
            const restLogo =
              r.logo ||
              (r as any).logo_path ||
              (r as any).cover ||
              (r as any).cover_image_path;

            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-3"
              >
                <div className="flex items-center justify-between">
                  {renderStatusBadge(r.status)}
                  <span className="text-[11px] font-bold text-[#7A8194]">{r.appliedDate}</span>
                </div>

                <div className="flex items-center gap-3">
                  <SecureCardImage
                    rawUrl={restLogo}
                    fallback={DEFAULT_RESTAURANT_LOGO}
                    alt={r.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-[#0B1020]/10 shrink-0"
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

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onViewRestaurantDossier(r.id)}
                    className="w-full py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[#FF5A00]" />
                    <span>Dossier</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};