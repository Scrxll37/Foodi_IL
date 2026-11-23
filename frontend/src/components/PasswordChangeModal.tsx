import React, { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, X, Check } from "lucide-react";
import { apiUpdateProfile } from "../services/api";

interface PasswordChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | number;
  onSuccess?: () => void;
}

export const PasswordChangeModal: React.FC<PasswordChangeModalProps> = ({
  isOpen,
  onClose,
  userId,
  onSuccess
}) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError("");
      setSaving(false);
      setShowPasswords(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError("Le nouveau mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      await apiUpdateProfile({
        id: userId,
        current_password: currentPassword || undefined,
        password: newPassword
      } as any);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Impossible de modifier le mot de passe.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1020]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#0B1020]/8 space-y-5 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#0B1020]">Modifier le mot de passe</h3>
            <p className="text-xs text-[#7A8194]">Choisissez un mot de passe sécurisé</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <label className="font-extrabold text-[#0B1020] block">Mot de passe actuel</label>
            <input
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/15 outline-none font-semibold"
            />
          </div>

          <div className="space-y-1">
            <label className="font-extrabold text-[#0B1020] block">Nouveau mot de passe</label>
            <div className="relative">
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="Au moins 6 caractères"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[#0B1020]/15 focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/15 outline-none font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-extrabold text-[#0B1020] block">
              Confirmer le nouveau mot de passe
            </label>
            <input
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="Répétez le mot de passe"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/15 outline-none font-semibold"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl border border-[#0B1020]/15 font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="py-2.5 px-5 rounded-xl bg-[#FF5A00] hover:bg-[#e55000] text-white font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? "Mise à jour..." : "Enregistrer"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};