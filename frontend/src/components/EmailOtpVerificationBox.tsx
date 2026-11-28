import React, { useState, useEffect } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { OtpInput } from "./OtpInput";
import { apiFetch } from "../services/api";

interface EmailOtpVerificationBoxProps {
  userId?: string | number;
  name: string;
  email: string;
  type: "driver_application" | "restaurant_application";
  verified: boolean;
  onVerified: () => void;
  onError: (msg: string) => void;
  autoSendKey?: boolean;
}

export const EmailOtpVerificationBox: React.FC<EmailOtpVerificationBoxProps> = ({
  userId,
  name,
  email,
  type,
  verified,
  onVerified,
  onError,
  autoSendKey
}) => {
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  const sendOtp = async () => {
    if (otpLoading || otpCooldown > 0 || verified) return;
    setOtpLoading(true);
    onError("");

    try {
      await apiFetch("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          new_email: email.trim().toLowerCase(),
          type
        })
      });
      setOtpSent(true);
      setOtpCode("");
      setOtpCooldown(30);
    } catch (err: any) {
      onError(err?.message || "Impossible d'envoyer le code de vérification par e-mail.");
    } finally {
      setOtpLoading(false);
    }
  };

  useEffect(() => {
    if (autoSendKey && !otpSent && !verified) {
      sendOtp();
    }
  }, [autoSendKey]);

  const verifyOtp = async (code: string) => {
    if (otpLoading || code.length < 6) return;
    setOtpLoading(true);
    onError("");

    try {
      const res: any = await apiFetch("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          email: email.trim().toLowerCase(),
          new_email: email.trim().toLowerCase(),
          code
        })
      });

      if (res?.success) {
        onVerified();
        onError("");
      } else {
        setOtpCode("");
        onError(res?.message || "Code OTP incorrect. Veuillez réessayer.");
      }
    } catch (err: any) {
      setOtpCode("");
      onError(err?.message || "Code de vérification invalide ou expiré.");
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              verified ? "bg-emerald-50 text-[#12A150]" : "bg-[#FFF3EA] text-[#FF5A00]"
            }`}
          >
            {verified ? <CheckCircle2 className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-xs font-black text-[#0B1020]">{email.trim()}</p>
            <p className="text-[11px] text-[#7A8194] font-semibold">
              {verified
                ? "Adresse e-mail vérifiée avec succès"
                : "Code de sécurité à 6 chiffres envoyé à cette adresse"}
            </p>
          </div>
        </div>

        {verified ? (
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-[#12A150] border border-emerald-200 text-[11px] font-black">
            Vérifié ✓
          </span>
        ) : (
          <button
            type="button"
            onClick={sendOtp}
            disabled={otpLoading || otpCooldown > 0}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black transition-colors disabled:opacity-50 cursor-pointer"
          >
            {otpLoading
              ? "Envoi..."
              : otpCooldown > 0
              ? `Renvoyer (${otpCooldown}s)`
              : otpSent
              ? "Renvoyer le code"
              : "Envoyer le code"}
          </button>
        )}
      </div>

      {!verified && (
        <div className="max-w-xs mx-auto pt-2 text-center space-y-3">
          <OtpInput
            value={otpCode}
            onChange={(val) => {
              setOtpCode(val);
              onError("");
            }}
            onComplete={verifyOtp}
            disabled={otpLoading}
          />
          <button
            type="button"
            disabled={otpLoading || otpCode.length < 6}
            onClick={() => verifyOtp(otpCode)}
            className="foodi-btn-primary w-full py-2.5 rounded-xl text-xs font-black disabled:opacity-55 cursor-pointer"
          >
            {otpLoading ? "Vérification..." : "Valider le code OTP"}
          </button>
        </div>
      )}
    </div>
  );
};