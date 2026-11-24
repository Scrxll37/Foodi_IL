import React, { useState, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { AuthLayoutShell } from "../components/AuthLayoutShell";
import { OtpInput } from "../components/OtpInput";
import { apiLogin, apiForgotPassword } from "../services/api";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/";
  const { login } = useApp();

  const [view, setView] = useState<"login" | "otp" | "forgot">("login");
  const [authMode, setAuthMode] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);

  // OTP challenge state (30+ days inactive or new IP + device)
  const [otpEmail, setOtpEmail] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [otpCode, setOtpCode] = useState("");

  // Forgot password state (5-min reset link)
  const [resetEmail, setResetEmail] = useState("");
  const [resetSentMsg, setResetSentMsg] = useState("");

  const [clientError, setClientError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const completeLoginSuccess = useCallback(
    (res: any, fallbackIdentifier: string) => {
      if (res.token) {
        localStorage.setItem("token", res.token);
      }

      login(res.user.email || fallbackIdentifier, {
        ...res.user,
        remember
      });

      let dest = "/";
      if (res.user.role === "admin") {
        dest = "/admin";
      } else if (res.user.role === "driver") {
        dest = "/driver";
      } else if (res.user.role === "restaurant") {
        dest = "/restaurant-dashboard";
      } else {
        const isSpecialPartnerOrDriver =
          redirectPath.startsWith("/postuler-coursier") ||
          redirectPath.startsWith("/devenir-partenaire") ||
          redirectPath.startsWith("/apply-driver") ||
          redirectPath.startsWith("/apply-restaurant");

        const hasSavedAddress = Boolean(
          (res.user as any).address?.street || (res.user as any).hasAddress
        );

        if (!hasSavedAddress && !isSpecialPartnerOrDriver) {
          dest = "/myaddress?complete=1";
        } else {
          const isClientTarget =
            redirectPath &&
            !redirectPath.includes("admin") &&
            (isSpecialPartnerOrDriver ||
              (!redirectPath.includes("driver") &&
                !redirectPath.includes("restaurant") &&
                !redirectPath.includes("partner")));

          dest = isClientTarget ? redirectPath : "/";
        }
      }

      navigate(dest, { replace: true });
    },
    [login, remember, redirectPath, navigate]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setClientError("");

    if (authMode === "email") {
      const cleanEmail = email.trim();
      if (!cleanEmail) {
        setClientError("Veuillez saisir votre adresse email.");
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        setClientError("Format d'adresse email invalide.");
        return;
      }
    } else {
      const cleanPhone = phone.trim();
      if (!cleanPhone || cleanPhone.length < 8) {
        setClientError("Veuillez saisir un numéro de téléphone valide.");
        return;
      }
    }

    if (!password || password.length < 6) {
      setClientError("Le mot de passe doit comporter au moins 6 caractères.");
      return;
    }

    setIsSubmitting(true);
    const identifier = authMode === "email" ? email.trim() : phone.trim();

    try {
      const res = await apiLogin({
        identifier,
        password
      });

      if (res.requires_otp) {
        setOtpEmail(res.email || email.trim());
        setOtpMessage(
          res.message ||
            "Vérification de sécurité requise. Saisissez le code envoyé à votre e-mail."
        );
        setOtpCode("");
        setView("otp");
        return;
      }

      if (res.success && res.user) {
        completeLoginSuccess(res, identifier);
      } else {
        setClientError(res.message || "Identifiant ou mot de passe incorrect.");
      }
    } catch (err: any) {
      if (err?.locked || err?.status === 429) {
        navigate("/?locked=register", { replace: true });
        return;
      }
      setClientError(
        err?.message || "Erreur de connexion au serveur. Vérifiez vos identifiants."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLoginOtp = useCallback(
    async (codeToVerify: string) => {
      if (isSubmitting || codeToVerify.length < 6) return;
      setIsSubmitting(true);
      setClientError("");

      const identifier = authMode === "email" ? email.trim() : phone.trim();

      try {
        const res = await apiLogin({
          identifier,
          password,
          otp_code: codeToVerify
        });

        if (res.success && res.user) {
          completeLoginSuccess(res, identifier);
        } else {
          setOtpCode("");
          setClientError(res.message || "Code de sécurité incorrect.");
        }
      } catch (err: any) {
        if (err?.locked || err?.status === 429) {
          navigate("/?locked=register", { replace: true });
          return;
        }
        setOtpCode("");
        setClientError(err?.message || "Code de sécurité incorrect ou expiré.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, authMode, email, phone, password, completeLoginSuccess, navigate]
  );

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setClientError("");
    setResetSentMsg("");

    const cleanResetEmail = resetEmail.trim().toLowerCase();
    if (!cleanResetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanResetEmail)) {
      setClientError("Veuillez saisir une adresse email valide.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiForgotPassword(cleanResetEmail);
      setResetSentMsg(
        res.message ||
          "Si un compte existe avec cet e-mail, un lien de réinitialisation valide 5 minutes a été envoyé."
      );
    } catch (err: any) {
      if (err?.locked || err?.status === 429) {
        navigate("/?locked=register", { replace: true });
        return;
      }
      setClientError(err?.message || "Impossible d'envoyer le lien de réinitialisation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayoutShell pageType="login" backHref="/">
      <div className="space-y-6 relative">
        {isSubmitting && (
          <div className="absolute inset-0 bg-white/92 backdrop-blur-xs rounded-3xl flex flex-col items-center justify-center gap-3 z-50 animate-in fade-in duration-200">
            <div className="w-14 h-14 rounded-2xl bg-[#FFF3EA] flex items-center justify-center shadow-lg border border-[#FF5A00]/20">
              <img
                src="/images/logo.png"
                alt="Foodi"
                className="w-8 h-8 object-contain animate-bounce"
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-black text-[#FF5A00]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Vérification en cours...</span>
            </div>
          </div>
        )}

        {/* VIEW 1: STANDARD LOGIN */}
        {view === "login" && (
          <>
            <div className="text-center">
              <Link to="/" className="inline-block mb-3">
                <img
                  src="/images/logohor.png"
                  alt="Foodi"
                  className="h-8 sm:h-9 mx-auto object-contain"
                />
              </Link>
              <h1 className="text-2xl sm:text-3xl font-black text-[#0B1020] tracking-tight">
                Bienvenue
              </h1>
              <p className="text-xs sm:text-sm text-[#7A8194] font-medium mt-1">
                Connectez-vous à votre compte
              </p>
            </div>

            <div className="bg-[#F1F3F6] p-1 rounded-2xl flex max-w-full text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("email");
                  setClientError("");
                }}
                className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer ${
                  authMode === "email"
                    ? "bg-white text-[#0B1020] font-black shadow-xs"
                    : "text-[#7A8194] hover:text-[#0B1020]"
                }`}
              >
                Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("phone");
                  setClientError("");
                }}
                className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer ${
                  authMode === "phone"
                    ? "bg-white text-[#0B1020] font-black shadow-xs"
                    : "text-[#7A8194] hover:text-[#0B1020]"
                }`}
              >
                Téléphone
              </button>
            </div>

            {clientError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{clientError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {authMode === "email" ? (
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setClientError("");
                    }}
                    placeholder="votre@email.com"
                    className="w-full pl-10 pr-4 py-3 sm:py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white focus:ring-3 focus:ring-[#FF5A00]/15 text-xs sm:text-sm font-semibold text-[#0B1020] placeholder:text-[#7A8194]/70 outline-none transition-all"
                  />
                </div>
              ) : (
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setClientError("");
                    }}
                    placeholder="+212 6 XX XX XX XX"
                    className="w-full pl-10 pr-4 py-3 sm:py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white focus:ring-3 focus:ring-[#FF5A00]/15 text-xs sm:text-sm font-semibold text-[#0B1020] placeholder:text-[#7A8194]/70 outline-none transition-all"
                  />
                </div>
              )}

              <div className="relative">
                <Lock className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setClientError("");
                  }}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 sm:py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white focus:ring-3 focus:ring-[#FF5A00]/15 text-xs sm:text-sm font-semibold text-[#0B1020] placeholder:text-[#7A8194]/70 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] transition-colors cursor-pointer"
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-4 h-4 rounded text-[#FF5A00] accent-[#FF5A00] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#3B4256]">Se souvenir de moi</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email.trim());
                    setClientError("");
                    setResetSentMsg("");
                    setView("forgot");
                  }}
                  className="text-xs font-semibold text-[#7A8194] hover:text-[#FF5A00] transition-colors cursor-pointer"
                >
                  Mot de passe oublié ?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="foodi-btn-primary w-full py-3.5 sm:py-4 rounded-2xl text-xs sm:text-sm font-black shadow-lg shadow-[#FF5A00]/25 hover:shadow-xl hover:shadow-[#FF5A00]/35 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-75 disabled:cursor-not-allowed"
              >
                <span>Connexion</span>
              </button>
            </form>

            <div className="text-center text-xs text-[#7A8194] font-medium pt-1">
              Vous n'avez pas de compte ?{" "}
              <Link
                to={
                  redirectPath !== "/"
                    ? `/register?redirect=${encodeURIComponent(redirectPath)}`
                    : "/register"
                }
                className="font-black text-[#FF5A00] hover:underline ml-1"
              >
                S'inscrire
              </Link>
            </div>
          </>
        )}

        {/* VIEW 2: 30-DAY INACTIVITY / NEW DEVICE OTP CHALLENGE */}
        {view === "otp" && (
          <div className="space-y-4">
            <div className="text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center mx-auto mb-3">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-[#0B1020]">Vérification de sécurité</h2>
              <p className="text-xs text-[#7A8194] font-medium mt-1">{otpMessage}</p>
              {otpEmail && (
                <p className="text-xs font-black text-[#0B1020] mt-1">{otpEmail}</p>
              )}
            </div>

            {clientError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{clientError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitLoginOtp(otpCode);
              }}
              className="space-y-4"
            >
              <OtpInput
                value={otpCode}
                onChange={(val) => {
                  setOtpCode(val);
                  if (clientError) setClientError("");
                }}
                onComplete={submitLoginOtp}
                hasError={Boolean(clientError)}
                disabled={isSubmitting}
              />

              <button
                type="submit"
                disabled={isSubmitting || otpCode.length < 6}
                className="foodi-btn-primary w-full py-3.5 rounded-2xl text-xs sm:text-sm font-black shadow-lg shadow-[#FF5A00]/25 cursor-pointer disabled:opacity-60"
              >
                Confirmer et se connecter
              </button>

              <button
                type="button"
                onClick={() => {
                  setView("login");
                  setOtpCode("");
                  setClientError("");
                }}
                className="w-full py-2 text-xs font-bold text-[#7A8194] hover:text-[#0B1020] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour à la connexion</span>
              </button>
            </form>
          </div>
        )}

        {/* VIEW 3: FORGOT PASSWORD (5-MIN RESET LINK) */}
        {view === "forgot" && (
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="text-xl font-black text-[#0B1020]">Mot de passe oublié</h2>
              <p className="text-xs text-[#7A8194] font-medium mt-1">
                Recevez un lien sécurisé par e-mail (valide pendant 5 minutes).
              </p>
            </div>

            {clientError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{clientError}</span>
              </div>
            )}

            {resetSentMsg && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{resetSentMsg}</span>
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoFocus
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    setClientError("");
                  }}
                  placeholder="votre@email.com"
                  className="w-full pl-10 pr-4 py-3 sm:py-3.5 rounded-2xl bg-[#F0F4F8] border border-transparent focus:border-[#FF5A00] focus:bg-white focus:ring-3 focus:ring-[#FF5A00]/15 text-xs sm:text-sm font-semibold text-[#0B1020] placeholder:text-[#7A8194]/70 outline-none transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="foodi-btn-primary w-full py-3.5 rounded-2xl text-xs sm:text-sm font-black shadow-lg shadow-[#FF5A00]/25 cursor-pointer"
              >
                Envoyer le lien (5 min)
              </button>

              <button
                type="button"
                onClick={() => {
                  setView("login");
                  setClientError("");
                  setResetSentMsg("");
                }}
                className="w-full py-2 text-xs font-bold text-[#7A8194] hover:text-[#0B1020] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour à la connexion</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </AuthLayoutShell>
  );
};

export default LoginPage;