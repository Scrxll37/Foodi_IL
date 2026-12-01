import React, { useEffect, useState } from "react";
import {
  Ban,
  Calendar,
  Check,
  Globe,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  Shield,
  User,
  UserCheck,
  UserCircle2,
  X
} from "lucide-react";
import { AdminUserAccount, UpdateUserProfilePayload } from "../../types/adminTypes";
import {
  resolveAdminImageUrl,
  handleAdminImageError,
  DEFAULT_AVATAR
} from "../../utils/adminImageUtils";
import { resetAdminUserPassword, updateAdminUserProfile } from "../../services/api";

interface AdminUserDossierProps {
  user: AdminUserAccount;
  onBack: () => void;
  onOpenResetPasswordModal: (user: AdminUserAccount) => void;
  onOpenBanModal: (user: AdminUserAccount) => void;
  onSaveProfile?: (user: AdminUserAccount, payload: UpdateUserProfilePayload) => Promise<void> | void;
  onQuickResetPassword?: (user: AdminUserAccount, newPassword: string) => Promise<void> | void;
  onZoomImage?: (zoom: { title: string; url: string }) => void;
}

export const AdminUserDossier: React.FC<AdminUserDossierProps> = ({
  user,
  onBack,
  onOpenResetPasswordModal,
  onOpenBanModal,
  onSaveProfile,
  onQuickResetPassword,
  onZoomImage
}) => {
  const [imageBroken, setImageBroken] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  const [form, setForm] = useState<UpdateUserProfilePayload>({
    name: user.name || "",
    email: user.email || "",
    phone: user.phone || "",
    role: String(user.role || "client").toLowerCase()
  });

  const [quickPassword, setQuickPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setForm({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      role: String(user.role || "client").toLowerCase()
    });
    setIsEditing(false);
    setQuickPassword("");
    setFeedbackMsg(null);
  }, [user]);

  const isBanned = Boolean(
    user.isBanned || user.status === "banned" || user.status === "suspended"
  );
  const roleNormalized = String(form.role || user.role || "client").toLowerCase();
  const isAdmin = roleNormalized === "admin";

  const avatarUrl = imageBroken
    ? DEFAULT_AVATAR
    : resolveAdminImageUrl(user.avatarUrl, DEFAULT_AVATAR);

  const renderRoleBadge = () => {
    switch (roleNormalized) {
      case "admin":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#0B1020] text-white">
            <Shield className="w-3 h-3 text-[#FF5A00]" />
            Admin
          </span>
        );
      case "driver":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-50 text-blue-600 border border-blue-200">
            Livreur
          </span>
        );
      case "restaurant":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300">
            Restaurant / Gérant
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#FAF8F5] text-[#3B4256] border border-[#0B1020]/10">
            Client
          </span>
        );
    }
  };

  const handleCancelEdit = () => {
    setForm({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      role: String(user.role || "client").toLowerCase()
    });
    setIsEditing(false);
    setFeedbackMsg(null);
  };

  const handleSaveProfileClick = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      setFeedbackMsg({
        text: "Le nom et l'adresse email sont obligatoires.",
        tone: "error"
      });
      return;
    }

    setSavingProfile(true);
    setFeedbackMsg(null);
    try {
      const payload: UpdateUserProfilePayload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role
      };

      if (onSaveProfile) {
        await onSaveProfile(user, payload);
      } else {
        await updateAdminUserProfile(user.id, payload);
      }

      setIsEditing(false);
      setFeedbackMsg({
        text: "Informations du compte mises à jour.",
        tone: "success"
      });
    } catch (err: any) {
      setFeedbackMsg({
        text: err?.message || "Impossible de mettre à jour l'utilisateur.",
        tone: "error"
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleQuickPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quickPassword.length < 6) {
      setFeedbackMsg({
        text: "Le nouveau mot de passe doit contenir au moins 6 caractères.",
        tone: "error"
      });
      return;
    }

    setSavingPassword(true);
    setFeedbackMsg(null);
    try {
      if (onQuickResetPassword) {
        await onQuickResetPassword(user, quickPassword);
      } else {
        await resetAdminUserPassword(user.id, quickPassword);
      }

      setQuickPassword("");
      setFeedbackMsg({
        text: "Mot de passe modifié avec succès.",
        tone: "success"
      });
    } catch (err: any) {
      setFeedbackMsg({
        text: err?.message || "Erreur lors de la réinitialisation du mot de passe.",
        tone: "error"
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
    isEditing
      ? "border-[#0B1020]/20 bg-white text-[#0B1020] focus:outline-none focus:border-[#FF5A00]"
      : "border-[#0B1020]/8 bg-[#FAF8F5] text-[#0B1020]/85 cursor-not-allowed"
  }`;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (onZoomImage) {
                onZoomImage({
                  title: `Avatar • ${form.name || user.name}`,
                  url: avatarUrl
                });
              }
            }}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-[#0B1020]/10 bg-[#FAF8F5] shrink-0 cursor-pointer"
          >
            <img
              src={avatarUrl}
              alt={form.name || user.name}
              onError={(e) => {
                setImageBroken(true);
                handleAdminImageError(e, DEFAULT_AVATAR);
              }}
              className="w-full h-full object-cover"
            />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-black text-lg sm:text-xl text-[#0B1020] truncate">
                {form.name || user.name}
              </h2>
              {renderRoleBadge()}
              {isBanned ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-600 border border-red-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  Banni
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
                  Actif
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A8194] mt-1 truncate">
              {form.email || user.email} • ID Compte: #{user.id}
            </p>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors"
          >
            Retour
          </button>

          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setFeedbackMsg(null);
                setIsEditing(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Modifier infos</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={savingProfile}
                onClick={handleCancelEdit}
                className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#0B1020] text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>Annuler</span>
              </button>
              <button
                type="button"
                disabled={savingProfile}
                onClick={handleSaveProfileClick}
                className="px-4 py-2 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingProfile ? "Enregistrement..." : "Enregistrer"}</span>
              </button>
            </>
          )}

          {!isAdmin && (
            <button
              type="button"
              onClick={() => onOpenBanModal(user)}
              className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isBanned
                  ? "bg-emerald-50 hover:bg-emerald-100 text-[#12A150] border border-[#12A150]/20"
                  : "bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
              }`}
            >
              {isBanned ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Débannir</span>
                </>
              ) : (
                <>
                  <Ban className="w-3.5 h-3.5" />
                  <span>Bannir</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold ${
            feedbackMsg.tone === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-[#12A150]"
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Dossier Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Editable Account Info & Activity */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
              <UserCircle2 className="w-4 h-4 text-[#FF5A00]" />
              <span>Informations du Compte</span>
            </h3>
            <span className="text-[11px] font-bold text-[#7A8194]">
              {isEditing ? "Édition activée" : "Lecture seule"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                <User className="w-3.5 h-3.5" />
                Nom complet
              </label>
              <input
                type="text"
                disabled={!isEditing}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                <Mail className="w-3.5 h-3.5" />
                Adresse Email
              </label>
              <input
                type="email"
                disabled={!isEditing}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                <Phone className="w-3.5 h-3.5" />
                Téléphone
              </label>
              <input
                type="text"
                disabled={!isEditing}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                <Shield className="w-3.5 h-3.5" />
                Rôle du compte
              </label>
              <select
                disabled={!isEditing}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className={inputClass}
              >
                <option value="client">Client</option>
                <option value="driver">Livreur</option>
                <option value="restaurant">Restaurant / Gérant</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1">
              <span className="text-[11px] font-bold text-[#7A8194] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Créé le
              </span>
              <p className="font-black text-[#0B1020]">{user.createdAt || "—"}</p>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1">
              <span className="text-[11px] font-bold text-[#7A8194] flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" />
                Dernière Connexion
              </span>
              <p className="font-black text-[#0B1020]">
                {user.lastLoginAt || "—"}
                {user.lastLoginIp && (
                  <span className="block text-[10px] font-mono text-[#7A8194] mt-0.5">
                    IP: {user.lastLoginIp}
                  </span>
                )}
              </p>
            </div>
          </div>

          {isBanned && user.banReason && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700">
              <span className="font-black block mb-0.5">Motif de suspension / bannissement :</span>
              <span>{user.banReason}</span>
            </div>
          )}
        </div>

        {/* Right: Password Change & Security Controls */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
          <h3 className="font-black text-sm text-[#0B1020] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#FF5A00]" />
            <span>Mot de Passe & Sécurité</span>
          </h3>

          <form
            onSubmit={handleQuickPasswordSubmit}
            className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="user-new-password" className="font-black text-[#0B1020]">
                Changer le mot de passe
              </label>
              <button
                type="button"
                onClick={() => onOpenResetPasswordModal(user)}
                className="text-[11px] font-black text-[#FF5A00] hover:underline cursor-pointer"
              >
                Ouvrir fenêtre
              </button>
            </div>
            <input
              id="user-new-password"
              type="password"
              minLength={6}
              placeholder="Nouveau mot de passe (min. 6 car.)"
              value={quickPassword}
              onChange={(e) => setQuickPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#0B1020]/15 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
            />
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2 rounded-xl bg-[#0B1020] hover:bg-[#1a223c] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
            >
              {savingPassword ? "Mise à jour..." : "Mettre à jour le mot de passe"}
            </button>
          </form>

          {!isAdmin && (
            <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-black text-[#0B1020]">État d'accès à la plateforme</p>
                <p className="text-[11px] text-[#7A8194]">
                  {isBanned
                    ? "Ce compte est actuellement bloqué"
                    : "Ce compte peut se connecter normalement"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenBanModal(user)}
                className={`px-3 py-2 rounded-xl font-black text-[11px] cursor-pointer transition-colors shrink-0 ${
                  isBanned
                    ? "bg-emerald-50 hover:bg-emerald-100 text-[#12A150] border border-[#12A150]/20"
                    : "bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
                }`}
              >
                {isBanned ? "Débannir" : "Bannir"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};