import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { AuthLayoutShell } from "../components/AuthLayoutShell";
import { apiResetPassword } from "../services/api";

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    if (!token || !email) {
      setError("Lien de réinitialisation invalide ou incomplet.");
      return;
    }
    if (password.length < 6) {
      setError("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiResetPassword({ email, token, password });
      setSuccessMsg(res.message || "Mot de passe réinitialisé avec succès.");
      setTimeout(() => navigate("/login", { replace: true }), 2000);
    } catch (err: any) {
      setError(
        err?.message ||
          "Ce lien de réinitialisation a expiré (validité 5 minutes) ou a déjà été utilisé."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayoutShell pageType="login" backHref="/login">
      <div className="space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-black text-[#0B1020]">Nouveau mot de passe</h1>
          <p className="text-xs text-[#7A8194] font-medium mt-1">
            Lien sécurisé valide 5 minutes (usage unique)
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {successMsg ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMsg} Redirection...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPwd ? "text" : "password"}
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nouveau mot de passe (min. 6 caractères)"
                className="w-full pl-10 pr-11 py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white text-xs sm:text-sm font-semibold text-[#0B1020] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#7A8194] cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPwd ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirmer le nouveau mot de passe"
                className="w-full pl-10 pr-4 py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white text-xs sm:text-sm font-semibold text-[#0B1020] outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="foodi-btn-primary w-full py-3.5 rounded-2xl text-xs sm:text-sm font-black shadow-lg shadow-[#FF5A00]/25 cursor-pointer"
            >
              {isSubmitting ? "Enregistrement..." : "Réinitialiser le mot de passe"}
            </button>
          </form>
        )}

        <div className="text-center text-xs">
          <Link to="/login" className="font-black text-[#FF5A00] hover:underline">
            Retour à la connexion
          </Link>
        </div>
      </div>
    </AuthLayoutShell>
  );
};

export default ResetPasswordPage;