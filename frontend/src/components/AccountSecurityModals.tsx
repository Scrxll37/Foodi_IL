import React, { useState, useEffect, useCallback } from "react";
import {
  Mail,
  ShieldCheck,
  X,
  Check,
  ArrowRight,
  RotateCcw,
  Phone,
  Lock,
  Eye,
  EyeOff
} from "lucide-react";
import { OtpInput } from "./OtpInput";
import { PhoneCountryInput } from "./PhoneCountryInput";
import { apiFetch } from "../services/api";

/* =========================================================
   1. EMAIL CHANGE MODAL (OTP via backend/storage/EmailSender)
========================================================= */
export interface EmailChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentEmail?: string;
  userId?: string | number;
  onSuccess: (newEmail: string) => Promise<void> | void;
}

export const EmailChangeModal: React.FC<EmailChangeModalProps> = ({
  isOpen,
  onClose,
  currentEmail,
  userId,
  onSuccess
}) => {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [newEmail, setNewEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setStep("email");
      setNewEmail("");
      setOtp("");
      setError("");
      setLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendOtp = async () => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Veuillez saisir une adresse e-mail valide.");
      return;
    }
    if (currentEmail && trimmed === currentEmail.trim().toLowerCase()) {
      setError("Cette adresse e-mail est déjà associée à votre compte.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await apiFetch("/auth/email/send-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          current_email: currentEmail,
          new_email: trimmed,
          type: "email_change"
        })
      });
      setOtp("");
      setStep("otp");
      setCooldown(30);
    } catch (err: any) {
      setError(err?.message || "Impossible d'envoyer le code de vérification.");
    } finally {
      setLoading(false);
    }
  };

  const submitVerify = useCallback(
    async (codeToVerify: string) => {
      if (codeToVerify.length < 6) {
        setError("Veuillez saisir le code à 6 chiffres reçu par e-mail.");
        return;
      }

      setError("");
      setLoading(true);
      try {
        const trimmed = newEmail.trim().toLowerCase();
        await apiFetch("/auth/email/verify-otp", {
          method: "POST",
          body: JSON.stringify({
            user_id: userId,
            current_email: currentEmail,
            new_email: trimmed,
            code: codeToVerify
          })
        });
        await onSuccess(trimmed);
        onClose();
      } catch (err: any) {
        setError(err?.message || "Code invalide ou expiré.");
      } finally {
        setLoading(false);
      }
    },
    [newEmail, userId, currentEmail, onSuccess, onClose]
  );

  const handleVerifyForm = (e: React.FormEvent) => {
    e.preventDefault();
    submitVerify(otp);
  };

  if (!isOpen) return null;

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
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#0B1020]">Modifier l'adresse e-mail</h3>
            <p className="text-xs text-[#7A8194]">
              {step === "email"
                ? "Un code à 6 chiffres sera envoyé par e-mail"
                : `Code envoyé à ${newEmail.trim()}`}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
            {error}
          </div>
        )}

        {step === "email" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendOtp();
            }}
            className="space-y-4 text-xs"
          >
            {currentEmail && (
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center justify-between">
                <span className="text-[#7A8194] font-semibold">Actuelle</span>
                <span className="font-extrabold text-[#0B1020]">{currentEmail}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-extrabold text-[#0B1020] block">Nouvelle adresse e-mail</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nouveau.mail@exemple.com"
                autoFocus
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/15 outline-none font-semibold"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#FF5A00] hover:bg-[#e55000] text-white font-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? "Envoi en cours..." : "Envoyer le code"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyForm} className="space-y-5 text-xs">
            <OtpInput
              value={otp}
              onChange={(v) => {
                setOtp(v);
                if (error) setError("");
              }}
              onComplete={submitVerify}
              hasError={Boolean(error)}
              disabled={loading}
            />

            <div className="flex items-center justify-between text-[11px] text-[#7A8194]">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setOtp("");
                  setError("");
                }}
                className="font-bold text-[#0B1020] hover:text-[#FF5A00] cursor-pointer"
              >
                Changer d'adresse
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={sendOtp}
                className="inline-flex items-center gap-1 font-bold text-[#FF5A00] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{cooldown > 0 ? `Renvoyer (${cooldown}s)` : "Renvoyer le code"}</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full py-3 rounded-xl bg-[#0B1020] hover:bg-black text-white font-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{loading ? "Vérification..." : "Valider la nouvelle adresse"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

/* =========================================================
   2. PHONE CHANGE MODAL (Uses PhoneCountryInput)
========================================================= */
export interface PhoneChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPhone?: string;
  onSuccess: (fullPhone: string) => Promise<void> | void;
}

const parsePhone = (raw?: string): { code: string; local: string } => {
  if (!raw) return { code: "+212", local: "" };
  const cleaned = raw.trim();
  const match = cleaned.match(/^(\+\d{1,4})\s*(.*)$/);
  if (match) {
    return { code: match[1], local: match[2].replace(/^0+/, "") };
  }
  return { code: "+212", local: cleaned.replace(/^0+/, "") };
};

export const PhoneChangeModal: React.FC<PhoneChangeModalProps> = ({
  isOpen,
  onClose,
  currentPhone,
  onSuccess
}) => {
  const [countryCode, setCountryCode] = useState("+212");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const parsed = parsePhone(currentPhone);
      setCountryCode(parsed.code);
      setPhoneNumber(parsed.local);
      setError("");
      setSaving(false);
    }
  }, [isOpen, currentPhone]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = phoneNumber.replace(/\D/g, "");
    if (digitsOnly.length < 8) {
      setError("Veuillez saisir un numéro de téléphone valide.");
      return;
    }

    const formattedPhone = `${countryCode} ${phoneNumber.trim()}`;
    setError("");
    setSaving(true);
    try {
      await onSuccess(formattedPhone);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Erreur lors de la mise à jour du numéro.");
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
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#0B1020]">Modifier le téléphone</h3>
            <p className="text-xs text-[#7A8194]">
              Utilisé pour le suivi de commande et le livreur
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-extrabold text-[#0B1020] block">Numéro de téléphone</label>
            <PhoneCountryInput
              countryCode={countryCode}
              onCountryCodeChange={setCountryCode}
              phoneNumber={phoneNumber}
              onPhoneNumberChange={setPhoneNumber}
              required
              autoFocus
              error={error}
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
              <span>{saving ? "Enregistrement..." : "Enregistrer"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* =========================================================
   3. PASSWORD CHANGE MODAL (Calls /auth/change-password)
========================================================= */
export interface PasswordChangeModalProps {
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
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          current_password: currentPassword || undefined,
          new_password: newPassword
        })
      });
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