import React, { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, ShieldAlert, UserCheck, X } from "lucide-react";
import { AdminUserAccount } from "../../types/adminTypes";

/* -------------------------------------------------------------
 * 1. Add Driver Modal
 * ------------------------------------------------------------- */
interface AddDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  form: {
    fullName: string;
    phone: string;
    email: string;
    cin: string;
    vehicleBrand: string;
    vehicleModel: string;
    vehiclePlate: string;
    licenseNumber: string;
  };
  setForm: React.Dispatch<React.SetStateAction<any>>;
  onSubmit: () => void;
}

export const AddDriverModal: React.FC<AddDriverModalProps> = ({
  isOpen,
  onClose,
  form,
  setForm,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
          <h3 className="font-black text-base text-[#0B1020]">Ajouter une Candidature Livreur</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Nom complet *</label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Téléphone *</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">CIN *</label>
            <input
              type="text"
              value={form.cin}
              onChange={(e) => setForm({ ...form, cin: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">E-mail</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Marque véhicule</label>
            <input
              type="text"
              value={form.vehicleBrand}
              onChange={(e) => setForm({ ...form, vehicleBrand: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Plaque / Matricule</label>
            <input
              type="text"
              value={form.vehiclePlate}
              onChange={(e) => setForm({ ...form, vehiclePlate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[#0B1020]/8">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className="px-5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white font-black cursor-pointer transition-colors"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
 * 2. Add Restaurant Modal
 * ------------------------------------------------------------- */
interface AddRestaurantModalProps {
  isOpen: boolean;
  onClose: () => void;
  form: {
    name: string;
    managerName: string;
    phone: string;
    email: string;
    cuisine: string;
    neighborhood: string;
    address: string;
    rcNumber: string;
    iceNumber: string;
    commissionRate: number;
    deliveryPricingMode: "km" | "fixed";
    customDeliveryFee: number;
    avgPrepMinutes: number;
  };
  setForm: React.Dispatch<React.SetStateAction<any>>;
  onSubmit: () => void;
}

export const AddRestaurantModal: React.FC<AddRestaurantModalProps> = ({
  isOpen,
  onClose,
  form,
  setForm,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
          <h3 className="font-black text-base text-[#0B1020]">Ajouter une Demande Restaurant</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Nom établissement *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Nom du gérant *</label>
            <input
              type="text"
              value={form.managerName}
              onChange={(e) => setForm({ ...form, managerName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Téléphone *</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Quartier Agadir</label>
            <input
              type="text"
              value={form.neighborhood}
              onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Spécialité / Cuisine</label>
            <input
              type="text"
              value={form.cuisine}
              onChange={(e) => setForm({ ...form, cuisine: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Commission (%)</label>
            <input
              type="number"
              value={form.commissionRate}
              onChange={(e) =>
                setForm({
                  ...form,
                  commissionRate: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[#0B1020]/8">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className="px-5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white font-black cursor-pointer transition-colors"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
 * 3. Reset Password Modal (for AdminUsersTab)
 * ------------------------------------------------------------- */
interface ResetPasswordModalProps {
  user: AdminUserAccount | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (newPassword: string) => Promise<void>;
  loading: boolean;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  user,
  isOpen,
  onClose,
  onSubmit,
  loading,
}) => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    try {
      await onSubmit(password);
      setPassword("");
      setConfirmPassword("");
      onClose();
    } catch (err: any) {
      setError(err?.message || "Erreur lors de la mise à jour du mot de passe.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-sm text-[#0B1020]">Changer le mot de passe</h3>
              <p className="text-[11px] text-[#7A8194]">Pour {user.name} ({user.email})</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
              {error}
            </div>
          )}

          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Nouveau mot de passe</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Minimum 6 caractères"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 pr-10 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8194] hover:text-[#0B1020]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Confirmer le mot de passe</label>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Répétez le mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#0B1020]/8">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-[#0B1020] hover:bg-[#1a2238] text-white font-black cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Mettre à jour</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
 * 4. Ban / Unban Confirmation Modal (for AdminUsersTab)
 * ------------------------------------------------------------- */
interface BanConfirmModalProps {
  user: AdminUserAccount | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (user: AdminUserAccount, isBanning: boolean, reason?: string) => Promise<void>;
  loading: boolean;
}

export const BanConfirmModal: React.FC<BanConfirmModalProps> = ({
  user,
  isOpen,
  onClose,
  onConfirm,
  loading,
}) => {
  const [reason, setReason] = useState("");

  if (!isOpen || !user) return null;

  const isCurrentlyBanned = user.isBanned || user.status === "banned" || user.status === "suspended";
  const actionIsBan = !isCurrentlyBanned;

  const handleConfirm = async () => {
    await onConfirm(user, actionIsBan, reason);
    setReason("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
          <div className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                actionIsBan ? "bg-red-50 text-red-600" : "bg-emerald-50 text-[#12A150]"
              }`}
            >
              {actionIsBan ? <ShieldAlert className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-black text-sm text-[#0B1020]">
                {actionIsBan ? "Bannir cet utilisateur" : "Débannir cet utilisateur"}
              </h3>
              <p className="text-[11px] text-[#7A8194]">
                {user.name} ({user.email})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[#3B4256] leading-relaxed">
          {actionIsBan ? (
            <>
              Êtes-vous sûr de vouloir <strong>bannir</strong> ce compte ? L'utilisateur sera
              immédiatement déconnecté et ne pourra plus se connecter à l'application.
            </>
          ) : (
            <>
              Êtes-vous sûr de vouloir <strong>débannir</strong> ce compte ? L'accès à la plateforme
              sera immédiatement rétabli pour l'utilisateur.
            </>
          )}
        </p>

        {actionIsBan && (
          <div>
            <label className="font-bold text-[#7A8194] block mb-1">
              Raison du bannissement (facultatif)
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Fraude, non-respect des conditions, réclamations clients..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/12 font-bold focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[#0B1020]/8">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className={`px-5 py-2 rounded-xl font-black text-white cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5 ${
              actionIsBan
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#12A150] hover:bg-[#0f8a44]"
            }`}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{actionIsBan ? "Confirmer le bannissement" : "Débannir le compte"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
 * 5. KYC / Image Zoom Lightbox Modal
 * ------------------------------------------------------------- */
interface ImageLightboxModalProps {
  zoomImage: { title: string; url: string } | null;
  onClose: () => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  zoomImage,
  onClose,
}) => {
  if (!zoomImage) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer transition-colors"
      >
        <X className="w-5 h-5" />
      </button>
      <img
        src={zoomImage.url}
        alt={zoomImage.title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl border border-white/10"
      />
      <p className="mt-3 text-xs font-black text-white bg-black/70 px-4 py-1.5 rounded-full border border-white/10">
        {zoomImage.title}
      </p>
    </div>
  );
};
