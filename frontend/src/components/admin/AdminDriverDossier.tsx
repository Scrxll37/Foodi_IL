import React, { useEffect, useState } from "react";
import {
  ExternalLink,
  IdCard,
  ShieldCheck,
  ZoomIn
} from "lucide-react";
import { AdminCourier, DriverEditForm } from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  fetchProtectedAdminImage,
  revokeAdminBlobUrls,
  handleAdminImageError,
  DEFAULT_AVATAR,
  DEFAULT_DOCUMENT_FALLBACK
} from "../../utils/adminImageUtils";

interface AdminDriverDossierProps {
  dossier: AdminCourier;
  editForm: DriverEditForm;
  setEditForm: React.Dispatch<React.SetStateAction<any>>;
  onSave: () => void;
  savingAction: boolean;
  onUpdateStatus: (id: string, status: "active" | "suspended" | "rejected") => void | Promise<void>;
  onBack: () => void;
  onZoomImage: (zoom: { title: string; url: string }) => void;
}

const normalizeStatus = (value?: string): "active" | "pending" | "suspended" | "rejected" => {
  const s = String(value || "").toLowerCase();
  if (s === "active" || s === "approved") return "active";
  if (s === "suspended") return "suspended";
  if (s === "rejected") return "rejected";
  return "pending";
};

export const AdminDriverDossier: React.FC<AdminDriverDossierProps> = ({
  dossier,
  editForm,
  setEditForm,
  onSave,
  savingAction,
  onUpdateStatus,
  onBack,
  onZoomImage,
}) => {
  const [blobAvatarUrl, setBlobAvatarUrl] = useState<string | null>(null);
  const [blobDocs, setBlobDocs] = useState<Record<string, string>>({});
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmedStatus, setConfirmedStatus] = useState<"active" | "pending" | "suspended" | "rejected" | null>(null);

  const docList = [
    { label: "CIN Recto", url: dossier.documents?.cinPhotoUrl },
    { label: "CIN Verso", url: dossier.documents?.cinBackUrl },
    { label: "Permis de conduire", url: dossier.documents?.licensePhotoUrl },
    { label: "Carte Grise", url: dossier.documents?.registrationCardUrl },
    { label: "Attestation Assurance", url: dossier.documents?.insuranceUrl },
    { label: "Photo Moto", url: dossier.documents?.vehiclePhotoUrl },
  ].filter((d) => Boolean(d.url));

  useEffect(() => {
    setConfirmedStatus(null);
  }, [dossier.id]);

  useEffect(() => {
    const propStatus = normalizeStatus(dossier.status);
    if (confirmedStatus && propStatus === confirmedStatus) {
      setConfirmedStatus(null);
    }
    const targetStatus = confirmedStatus ?? propStatus;
    setEditForm((prev: any) =>
      prev && prev.status !== targetStatus ? { ...prev, status: targetStatus } : prev
    );
  }, [dossier.id, dossier.status, confirmedStatus, setEditForm]);

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    setBlobAvatarUrl(null);
    setBlobDocs({});

    async function loadSecureMedia() {
      if (dossier.photoUrl) {
        try {
          const avatarObjUrl = await fetchProtectedAdminImage(dossier.photoUrl);
          if (avatarObjUrl) {
            if (avatarObjUrl.startsWith("blob:")) createdUrls.push(avatarObjUrl);
            if (!cancelled) setBlobAvatarUrl(avatarObjUrl);
          }
        } catch {}
      }

      const nextDocs: Record<string, string> = {};
      await Promise.all(
        docList.map(async (doc) => {
          if (!doc.url) return;
          try {
            const docObjUrl = await fetchProtectedAdminImage(doc.url);
            if (docObjUrl) {
              if (docObjUrl.startsWith("blob:")) createdUrls.push(docObjUrl);
              nextDocs[doc.label] = docObjUrl;
            }
          } catch {}
        })
      );

      if (!cancelled) {
        setBlobDocs(nextDocs);
      } else {
        revokeAdminBlobUrls(createdUrls);
      }
    }

    loadSecureMedia();

    return () => {
      cancelled = true;
      revokeAdminBlobUrls(createdUrls);
    };
  }, [
    dossier.id,
    dossier.photoUrl,
    dossier.documents?.cinPhotoUrl,
    dossier.documents?.cinBackUrl,
    dossier.documents?.licensePhotoUrl,
    dossier.documents?.registrationCardUrl,
    dossier.documents?.insuranceUrl,
    dossier.documents?.vehiclePhotoUrl,
  ]);

  const handleStatusUpdate = async (nextStatus: "active" | "suspended" | "rejected") => {
    if (updatingStatus || savingAction) return;
    setUpdatingStatus(true);
    try {
      await onUpdateStatus(dossier.id, nextStatus);
      setConfirmedStatus(nextStatus);
      setEditForm((prev: any) => (prev ? { ...prev, status: nextStatus } : null));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const avatarSrc =
    blobAvatarUrl || resolveAdminImageUrl(dossier.photoUrl, DEFAULT_AVATAR);

  const cinIdentifier = (editForm.cin || dossier.cin || "").trim() || dossier.id;
  const numericRating =
    typeof dossier.rating === "number" && Number.isFinite(dossier.rating)
      ? dossier.rating
      : Number(dossier.rating);
  const hasRating = Number.isFinite(numericRating) && numericRating > 0;

  const currentStatus = confirmedStatus ?? normalizeStatus(editForm?.status || dossier.status);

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
    if (s === "rejected") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-600 border border-red-200">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
          Refusé
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-gray-100 text-[#7A8194]">
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Dossier Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <img
              key={`avatar-${dossier.id}-${avatarSrc}`}
              src={avatarSrc}
              alt={dossier.fullName}
              onClick={() =>
                onZoomImage({
                  title: `Photo : ${dossier.fullName}`,
                  url: avatarSrc,
                })
              }
              onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
              className="w-16 h-16 rounded-2xl object-cover border border-[#0B1020]/10 cursor-pointer"
            />
            <span
              className={`w-3.5 h-3.5 rounded-full absolute -top-1 -right-1 border-2 border-white ${
                dossier.isOnline ? "bg-[#12A150]" : "bg-gray-400"
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-black text-lg text-[#0B1020] truncate">
                {dossier.fullName}
              </h2>
              {renderStatusBadge(currentStatus)}
              <span className="text-xs font-bold text-[#7A8194]">CIN: {cinIdentifier}</span>
            </div>
            <p className="text-xs text-[#7A8194] mt-0.5">
              Candidature soumise le {dossier.appliedDate} • {dossier.phone}
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors"
          >
            Retour
          </button>

          {currentStatus === "pending" && (
            <>
              <button
                type="button"
                disabled={updatingStatus || savingAction}
                onClick={() => handleStatusUpdate("rejected")}
                className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
              >
                Refuser
              </button>
              <button
                type="button"
                disabled={updatingStatus || savingAction}
                onClick={() => handleStatusUpdate("active")}
                className="px-4 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
              >
                {updatingStatus ? "Validation..." : "Valider le dossier"}
              </button>
            </>
          )}

          {currentStatus === "active" && (
            <button
              type="button"
              disabled={updatingStatus || savingAction}
              onClick={() => handleStatusUpdate("suspended")}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
            >
              Suspendre
            </button>
          )}

          {currentStatus === "suspended" && (
            <button
              type="button"
              disabled={updatingStatus || savingAction}
              onClick={() => handleStatusUpdate("active")}
              className="px-3.5 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
            >
              Réactiver
            </button>
          )}

          <button
            type="button"
            disabled={savingAction || updatingStatus}
            onClick={onSave}
            className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
          >
            {savingAction ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-[#0B1020]/8">
          <span className="text-[10px] font-black uppercase text-[#7A8194] block">
            Courses reçues
          </span>
          <span className="text-xl font-black text-[#0B1020]">
            {dossier.assignedOrdersCount}
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#0B1020]/8">
          <span className="text-[10px] font-black uppercase text-[#7A8194] block">
            Livrées avec succès
          </span>
          <span className="text-xl font-black text-[#12A150]">
            {dossier.totalDeliveries}
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#0B1020]/8">
          <span className="text-[10px] font-black uppercase text-[#7A8194] block">
            Note réelle
          </span>
          <span className="text-xl font-black text-[#FF5A00]">
            {hasRating ? `${numericRating.toFixed(1)} ★` : "—"}
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#0B1020]/8 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-[#7A8194] block">
              Position GPS
            </span>
            <a
              href={`https://www.google.com/maps?q=${dossier.lat},${dossier.lng}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-black text-[#12A150] inline-flex items-center gap-1 mt-1 hover:underline"
            >
              <span>Ouvrir Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Editable Fields & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-4">
          <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
            <IdCard className="w-4 h-4 text-[#FF5A00]" />
            <span>Informations & Véhicule</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Nom complet</label>
              <input
                type="text"
                value={editForm.fullName}
                onChange={(e) =>
                  setEditForm({ ...editForm, fullName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Téléphone</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) =>
                  setEditForm({ ...editForm, phone: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">E-mail</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) =>
                  setEditForm({ ...editForm, email: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">CIN</label>
              <input
                type="text"
                value={editForm.cin}
                onChange={(e) =>
                  setEditForm({ ...editForm, cin: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Type véhicule</label>
              <select
                value={editForm.vehicleType}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    vehicleType: e.target.value as any,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
              >
                <option value="motorcycle">Moto / Scooter</option>
                <option value="bicycle">Vélo</option>
                <option value="car">Voiture</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Marque / Modèle</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Marque"
                  value={editForm.vehicleBrand}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      vehicleBrand: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
                />
                <input
                  type="text"
                  placeholder="Modèle"
                  value={editForm.vehicleModel}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      vehicleModel: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
                />
              </div>
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Plaque / Matricule</label>
              <input
                type="text"
                value={editForm.vehiclePlate}
                onChange={(e) =>
                  setEditForm({ ...editForm, vehiclePlate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">N° Permis</label>
              <input
                type="text"
                value={editForm.licenseNumber}
                onChange={(e) =>
                  setEditForm({ ...editForm, licenseNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-[#7A8194] block mb-1">Statut compte</label>
              <select
                value={currentStatus}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    status: e.target.value as any,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
              >
                <option value="active">Validé / Actif</option>
                <option value="pending">En attente</option>
                <option value="suspended">Suspendu</option>
                <option value="rejected">Refusé</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: KYC Documents Gallery */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#12A150]" />
              <span>Pièces Justificatives KYC</span>
            </h3>
            <span className="text-[11px] font-bold text-[#7A8194]">
              {docList.length} document{docList.length > 1 ? "s" : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {docList.map((doc) => {
              const resolvedUrl =
                blobDocs[doc.label] ||
                resolveAdminImageUrl(doc.url, DEFAULT_DOCUMENT_FALLBACK);
              return (
                <div
                  key={`${doc.label}-${doc.url}`}
                  onClick={() =>
                    onZoomImage({
                      title: `${doc.label} • ${dossier.fullName}`,
                      url: resolvedUrl,
                    })
                  }
                  className="p-2.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 cursor-pointer group space-y-2 hover:border-[#FF5A00]/40 transition-colors"
                >
                  <div className="relative h-24 rounded-xl overflow-hidden bg-white">
                    <img
                      src={resolvedUrl}
                      alt={doc.label}
                      onError={(e) => handleAdminImageError(e, DEFAULT_DOCUMENT_FALLBACK)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute bottom-1.5 right-1.5 p-1 rounded-lg bg-black/70 text-white">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <span className="text-[11px] font-black block text-center truncate">
                    {doc.label}
                  </span>
                </div>
              );
            })}

            {docList.length === 0 && (
              <p className="col-span-2 text-xs text-[#7A8194] py-8 text-center font-bold">
                Aucune pièce justificative numérisée attachée à ce dossier.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};