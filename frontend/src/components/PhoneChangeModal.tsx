import React, { useState, useEffect } from "react";
import { Phone, X, Check } from "lucide-react";
import { PhoneCountryInput } from "./PhoneCountryInput";

interface PhoneChangeModalProps {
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