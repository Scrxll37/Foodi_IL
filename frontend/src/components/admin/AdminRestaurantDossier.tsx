import React, { useEffect, useState } from "react";
import {
  Building2,
  Clock,
  FileText,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Store,
  UserCheck,
  X,
  ZoomIn
} from "lucide-react";
import {
  AdminRestaurant,
  CreateBranchPayload,
  CuisineTypeItem,
  PlatformPricingSettings,
  RestaurantBranch,
  RestaurantEditForm,
} from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  handleAdminImageError,
  DEFAULT_RESTAURANT_LOGO,
  DEFAULT_RESTAURANT_COVER,
  DEFAULT_DOCUMENT_FALLBACK
} from "../../utils/adminImageUtils";
import { formatInscriptionDate } from "../../utils/formatters";
import { createAdminRestaurantBranch, fetchAdminCuisineTypes } from "../../services/api";
import { CreateBranchModal } from "./CreateBranchModal";

interface AdminRestaurantDossierProps {
  dossier: AdminRestaurant;
  editForm: RestaurantEditForm;
  setEditForm: React.Dispatch<React.SetStateAction<any>>;
  onSave: () => Promise<void> | void;
  savingAction: boolean;
  onUpdateStatus: (id: string, status: "active" | "suspended" | "rejected") => void;
  onBack: () => void;
  onZoomImage: (zoom: { title: string; url: string }) => void;
  pricingSettings: PlatformPricingSettings;
  cuisineTypes?: CuisineTypeItem[];
  onOpenRestaurantAccount?: (dossier: AdminRestaurant, branch?: RestaurantBranch) => void;
  onCreateBranch?: (dossier: AdminRestaurant, payload: CreateBranchPayload) => Promise<void> | void;
}

const DEFAULT_CUISINE_TYPES: CuisineTypeItem[] = [
  { id: 1, name: "Marocain", slug: "marocain" },
  { id: 2, name: "Burger & Fast-Food", slug: "burger-fast-food" },
  { id: 3, name: "Pizza & Italien", slug: "pizza-italien" },
  { id: 4, name: "Tacos & Street Food", slug: "tacos-street-food" },
  { id: 5, name: "Fruits de Mer & Poisson", slug: "fruits-de-mer-poisson" },
  { id: 6, name: "Asiatique & Sushi", slug: "asiatique-sushi" },
  { id: 7, name: "Pâtisserie & Café", slug: "patisserie-cafe" }
];

export const AdminRestaurantDossier: React.FC<AdminRestaurantDossierProps> = ({
  dossier,
  editForm,
  setEditForm,
  onSave,
  savingAction,
  onUpdateStatus,
  onBack,
  onZoomImage,
  pricingSettings,
  cuisineTypes,
  onOpenRestaurantAccount,
  onCreateBranch
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isAddBranchOpen, setIsAddBranchOpen] = useState<boolean>(false);
  const [creatingBranch, setCreatingBranch] = useState<boolean>(false);
  const [dbCuisines, setDbCuisines] = useState<CuisineTypeItem[]>([]);

  useEffect(() => {
    if (Array.isArray(cuisineTypes) && cuisineTypes.length > 0) return;

    let active = true;
    fetchAdminCuisineTypes()
      .then((list) => {
        if (active && list.length > 0) {
          setDbCuisines(list);
        }
      })
      .catch(() => {
        // Keep fallback options if endpoint is not yet added
      });

    return () => {
      active = false;
    };
  }, [cuisineTypes]);

  const availableCuisines: CuisineTypeItem[] =
    Array.isArray(cuisineTypes) && cuisineTypes.length > 0
      ? cuisineTypes
      : dbCuisines.length > 0
      ? dbCuisines
      : DEFAULT_CUISINE_TYPES;

  const selectedCuisineName = (editForm.cuisine || dossier.cuisine || "").trim();
  const matchedCuisine = availableCuisines.find(
    (c) =>
      c.name.toLowerCase() === selectedCuisineName.toLowerCase() ||
      (c.slug && c.slug.toLowerCase() === selectedCuisineName.toLowerCase())
  );

  const handleCancelEdit = () => {
    setEditForm({
      name: dossier.name,
      managerName: dossier.managerName,
      managerCin: dossier.managerCin || "",
      managerPhone: dossier.managerPhone || dossier.phone,
      phone: dossier.phone,
      email: dossier.email,
      cuisine: dossier.cuisine,
      description: dossier.description || "",
      neighborhood: dossier.neighborhood,
      city: dossier.city || "Agadir",
      address: dossier.address,
      lat: dossier.lat,
      lng: dossier.lng,
      rcNumber: dossier.rcNumber,
      iceNumber: dossier.iceNumber,
      patenteNumber: dossier.patenteNumber || "",
      ibanRib: dossier.ibanRib || "",
      openingHours: dossier.openingHours || "11:00 - 23:00",
      commissionRate: dossier.commissionRate,
      deliveryPricingMode: dossier.deliveryPricingMode,
      customDeliveryFee: dossier.customDeliveryFee,
      avgPrepMinutes: dossier.avgPrepMinutes || 20,
      status: dossier.status
    });
    setIsEditing(false);
  };

  const handleSaveClick = async () => {
    await onSave();
    setIsEditing(false);
  };

  const handleCreateBranchSubmit = async (payload: CreateBranchPayload) => {
    setCreatingBranch(true);
    try {
      if (onCreateBranch) {
        await onCreateBranch(dossier, payload);
      } else {
        await createAdminRestaurantBranch(dossier.id, payload);
      }
      setIsAddBranchOpen(false);
    } finally {
      setCreatingBranch(false);
    }
  };

  const renderStatusBadge = (status: string) => {
    const s = String(status || "").toLowerCase();
    if (s === "active" || s === "approved") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
          Partenaire Actif
        </span>
      );
    }
    if (s === "pending") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300/40">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          En attente de validation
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

  const inputClass = `w-full px-3 py-2 rounded-xl border font-bold transition-colors ${
    isEditing
      ? "border-[#0B1020]/20 bg-white text-[#0B1020] focus:outline-none focus:border-[#FF5A00]"
      : "border-[#0B1020]/8 bg-[#FAF8F5] text-[#0B1020]/85 cursor-not-allowed"
  }`;

  const restaurantLogoUrl = resolveAdminImageUrl(dossier.logo, DEFAULT_RESTAURANT_LOGO);
  const restaurantCoverUrl = resolveAdminImageUrl(dossier.cover, DEFAULT_RESTAURANT_COVER);
  const lat = editForm.lat ?? dossier.lat ?? 30.4278;
  const lng = editForm.lng ?? dossier.lng ?? -9.5981;
  const formattedAppliedDate = formatInscriptionDate(dossier.appliedDate);
  const branches = Array.isArray(dossier.branches) ? dossier.branches : [];

  return (
    <div className="space-y-6">
      {/* Banner & Logo Visual Header */}
      <div className="relative rounded-3xl overflow-hidden bg-white border border-[#0B1020]/8 shadow-xs">
        <div className="h-44 sm:h-56 w-full relative bg-[#0B1020]/10 overflow-hidden">
          <img
            src={restaurantCoverUrl}
            alt={dossier.name}
            onError={(e) => handleAdminImageError(e, DEFAULT_RESTAURANT_COVER)}
            className="w-full h-full object-cover cursor-pointer hover:scale-102 transition-transform duration-300"
            onClick={() =>
              onZoomImage({
                title: `Bannière • ${dossier.name}`,
                url: restaurantCoverUrl
              })
            }
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          <button
            type="button"
            onClick={() =>
              onZoomImage({
                title: `Bannière • ${dossier.name}`,
                url: restaurantCoverUrl
              })
            }
            className="absolute top-4 right-4 p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer backdrop-blur-xs transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Agrandir la bannière</span>
          </button>
        </div>

        {/* Floating Identity Strip */}
        <div className="p-5 sm:p-6 flex flex-wrap items-end justify-between gap-4 -mt-12 sm:-mt-16 relative z-10">
          <div className="flex items-end gap-4 min-w-0">
            <div
              onClick={() =>
                onZoomImage({
                  title: `Logo • ${dossier.name}`,
                  url: restaurantLogoUrl
                })
              }
              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white p-1 border-2 border-white shadow-md cursor-pointer shrink-0 group overflow-hidden"
            >
              <img
                src={restaurantLogoUrl}
                alt={dossier.name}
                onError={(e) => handleAdminImageError(e, DEFAULT_RESTAURANT_LOGO)}
                className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform"
              />
              <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3 h-3" />
              </span>
            </div>

            <div className="min-w-0 pb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-black text-lg sm:text-xl text-[#0B1020] truncate">
                  {dossier.name}
                </h2>
                {renderStatusBadge(editForm.status)}
                <span className="text-xs font-bold text-[#7A8194]">Réf: {dossier.id}</span>
              </div>
              <p className="text-xs text-[#7A8194] mt-0.5 truncate">
                Cuisine {selectedCuisineName || "—"} • {editForm.neighborhood || dossier.neighborhood}, Agadir • Inscrit le {formattedAppliedDate}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors"
            >
              Retour
            </button>

            {editForm.status === "pending" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStatus(dossier.id, "rejected");
                    setEditForm((prev: any) => (prev ? { ...prev, status: "rejected" } : null));
                  }}
                  className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black cursor-pointer transition-colors"
                >
                  Refuser
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStatus(dossier.id, "active");
                    setEditForm((prev: any) => (prev ? { ...prev, status: "active" } : null));
                  }}
                  className="px-4 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black cursor-pointer transition-colors"
                >
                  Valider le partenaire
                </button>
              </>
            )}

            {editForm.status === "active" && (
              <button
                type="button"
                onClick={() => {
                  onUpdateStatus(dossier.id, "suspended");
                  setEditForm((prev: any) => (prev ? { ...prev, status: "suspended" } : null));
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-black cursor-pointer transition-colors"
              >
                Suspendre
              </button>
            )}

            {editForm.status === "suspended" && (
              <button
                type="button"
                onClick={() => {
                  onUpdateStatus(dossier.id, "active");
                  setEditForm((prev: any) => (prev ? { ...prev, status: "active" } : null));
                }}
                className="px-3.5 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black cursor-pointer transition-colors"
              >
                Réactiver
              </button>
            )}

            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 rounded-xl bg-[#0B1020] hover:bg-[#1a223c] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Modifier le dossier</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleCancelEdit}
                  className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#0B1020] text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Annuler</span>
                </button>
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleSaveClick}
                  className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
                >
                  {savingAction ? "Enregistrement..." : "Enregistrer les modifications"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Section 1: Gérant / Owner Identity */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FF5A00]" />
                <span>Identité du Gérant & Contacts</span>
              </h3>
              <span className="text-[11px] font-bold text-[#7A8194]">
                {isEditing ? "Mode édition actif" : "Lecture seule"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Nom complet du gérant</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.managerName}
                  onChange={(e) => setEditForm({ ...editForm, managerName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">CIN du gérant</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  placeholder="Ex: JM123456"
                  value={editForm.managerCin || ""}
                  onChange={(e) => setEditForm({ ...editForm, managerCin: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Téléphone direct / Gérant</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Email de contact & login</label>
                <input
                  type="email"
                  disabled={!isEditing}
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Establishment & Legal Details */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
            <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#FF5A00]" />
              <span>Établissement & Informations Juridiques</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Nom de l'établissement</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Type de cuisine</label>
                <select
                  disabled={!isEditing}
                  value={selectedCuisineName}
                  onChange={(e) => setEditForm({ ...editForm, cuisine: e.target.value })}
                  className={inputClass}
                >
                  {!matchedCuisine && selectedCuisineName && (
                    <option value={selectedCuisineName}>{selectedCuisineName}</option>
                  )}
                  <option value="">Sélectionner un type de cuisine</option>
                  {availableCuisines.map((c) => (
                    <option key={String(c.id)} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#7A8194] block mb-1">Description / Bio</label>
                <textarea
                  rows={2}
                  disabled={!isEditing}
                  value={editForm.description || ""}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className={inputClass}
                  placeholder="Présentation du restaurant pour les clients Foodi..."
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Registre de Commerce (RC)</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.rcNumber}
                  onChange={(e) => setEditForm({ ...editForm, rcNumber: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Identifiant Commun (ICE - 15 chiffres)</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.iceNumber}
                  onChange={(e) => setEditForm({ ...editForm, iceNumber: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">N° Patente / Tax ID (optionnel)</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.patenteNumber || ""}
                  onChange={(e) => setEditForm({ ...editForm, patenteNumber: e.target.value })}
                  className={inputClass}
                  placeholder="Ex: 4829104"
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">RIB Bancaire (24 chiffres)</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.ibanRib || ""}
                  onChange={(e) => setEditForm({ ...editForm, ibanRib: e.target.value })}
                  className={inputClass}
                  placeholder="Ex: 011780000012345678901234"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Operations & Commercial Terms */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
            <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FF5A00]" />
              <span>Opérations & Conditions Commerciales</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Horaires d'ouverture</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.openingHours || "11:00 - 23:00"}
                  onChange={(e) => setEditForm({ ...editForm, openingHours: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Temps moyen de préparation (min)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={editForm.avgPrepMinutes || 20}
                  onChange={(e) => setEditForm({ ...editForm, avgPrepMinutes: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Taux de Commission Foodi (%)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={editForm.commissionRate}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      commissionRate: Number(e.target.value)
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Mode de livraison</label>
                <select
                  disabled={!isEditing}
                  value={editForm.deliveryPricingMode}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      deliveryPricingMode: e.target.value as any
                    })
                  }
                  className={inputClass}
                >
                  <option value="km">Tarif au Km ({pricingSettings.pricePerKm} DH/km)</option>
                  <option value="fixed">Frais Fixe Partenaire</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Frais de livraison fixe (DH)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={editForm.customDeliveryFee}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      customDeliveryFee: Number(e.target.value)
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Statut du Partenaire</label>
                <select
                  disabled={!isEditing}
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      status: e.target.value as any
                    })
                  }
                  className={inputClass}
                >
                  <option value="active">Actif</option>
                  <option value="pending">En attente</option>
                  <option value="suspended">Suspendu</option>
                  <option value="rejected">Refusé</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Location & GPS */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
            <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF5A00]" />
              <span>Adresse & Localisation GPS</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Adresse complète</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={editForm.address || ""}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Quartier</label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={editForm.neighborhood || ""}
                    onChange={(e) => setEditForm({ ...editForm, neighborhood: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Ville</label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={editForm.city || "Agadir"}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    disabled={!isEditing}
                    value={lat}
                    onChange={(e) => setEditForm({ ...editForm, lat: parseFloat(e.target.value) })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    disabled={!isEditing}
                    value={lng}
                    onChange={(e) => setEditForm({ ...editForm, lng: parseFloat(e.target.value) })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Legal Document Attachment / Menu */}
          {dossier.menuPath && (
            <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-3">
              <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#FF5A00]" />
                <span>Document Légal / Menu Attaché</span>
              </h3>
              <div
                onClick={() =>
                  onZoomImage({
                    title: `Document Partenaire • ${dossier.name}`,
                    url: resolveAdminImageUrl(dossier.menuPath, DEFAULT_DOCUMENT_FALLBACK)
                  })
                }
                className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 flex items-center justify-between cursor-pointer hover:border-[#FF5A00]/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-black text-xs text-[#0B1020]">Menu & Pièce Partenaire</p>
                    <p className="text-[11px] text-[#7A8194]">Cliquer pour prévisualiser</p>
                  </div>
                </div>
                <ZoomIn className="w-4 h-4 text-[#7A8194]" />
              </div>
            </div>
          )}

          {/* Branches / Points de Vente */}
          <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
                <Store className="w-4 h-4 text-[#FF5A00]" />
                <span>Points de Vente ({branches.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddBranchOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nouveau local</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {branches.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[#0B1020] font-black truncate">{b.name}</strong>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white text-[#7A8194] border border-[#0B1020]/8 shrink-0">
                      {b.neighborhood}
                    </span>
                  </div>
                  <p className="text-[#7A8194] text-[11px] truncate">{b.address}</p>
                  <div className="flex items-center justify-between pt-1 text-[11px] gap-2">
                    <span className="text-[#7A8194] truncate">{b.phone || dossier.phone}</span>
                    {onOpenRestaurantAccount && (
                      <button
                        type="button"
                        onClick={() => onOpenRestaurantAccount(dossier, b)}
                        className="px-2.5 py-1 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/12 text-[11px] font-black text-[#0B1020] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      >
                        <UserCheck className="w-3 h-3 text-[#FF5A00]" />
                        <span>Gérant</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Create Branch Modal */}
      <CreateBranchModal
        isOpen={isAddBranchOpen}
        onClose={() => setIsAddBranchOpen(false)}
        restaurantName={dossier.name}
        restaurantId={dossier.id}
        defaultPhone={dossier.phone}
        defaultOpeningHours={editForm.openingHours || dossier.openingHours || "11:00 - 23:30"}
        initialLat={lat}
        initialLng={lng}
        saving={creatingBranch}
        onSubmit={handleCreateBranchSubmit}
      />
    </div>
  );
};