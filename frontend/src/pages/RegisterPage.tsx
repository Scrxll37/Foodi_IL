import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { AuthLayoutShell } from "../components/AuthLayoutShell";
import { PhoneCountryInput, validatePhoneByCountry } from "../components/PhoneCountryInput";
import { OtpInput } from "../components/OtpInput";
import { apiFetch, apiRegister, setAuthToken } from "../services/api";

const MAX_OTP_ATTEMPTS = 3;

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/";
  const { login } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+212");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [honeypot, setHoneypot] = useState("");
  const [otp, setOtp] = useState("");
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redirect to index immediately if locked out for 10 minutes
  useEffect(() => {
    const lockUntil = Number(localStorage.getItem("foodi_reg_lock_until") || 0);
    if (lockUntil > Date.now()) {
      navigate("/?locked=register", { replace: true });
    }
  }, [navigate]);

  const triggerLockoutRedirect = useCallback(() => {
    localStorage.setItem("foodi_reg_lock_until", String(Date.now() + 10 * 60 * 1000));
    navigate("/?locked=register", { replace: true });
  }, [navigate]);

  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    const trimmedName = name.trim();
    const cleanEmail = email.trim();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (!trimmedName || trimmedName.length < 3) {
      errs.name = "Veuillez renseigner votre nom complet (au moins 3 caractères).";
    }

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      errs.email = "Veuillez renseigner une adresse email valide.";
    }

    const phoneError = validatePhoneByCountry(countryCode, phone);
    if (phoneError) {
      errs.phone = phoneError;
    }

    setClientErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};

    if (!password || password.length < 6) {
      errs.password = "Le mot de passe doit comporter au moins 6 caractères.";
    }

    if (!passwordConfirmation) {
      errs.password_confirmation = "Veuillez confirmer votre mot de passe.";
    } else if (password !== passwordConfirmation) {
      errs.password_confirmation = "Les mots de passe ne correspondent pas.";
    }

    setClientErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNextToStep2 = () => {
    if (validateStep1()) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleNextToStep3 = () => {
    if (validateStep2()) {
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Step 3 -> Send OTP email before inserting the account
  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSubmitting || honeypot) return;

    if (!agreed) {
      setClientErrors((prev) => ({
        ...prev,
        agreed: "Veuillez accepter les conditions d'utilisation."
      }));
      return;
    }

    setIsSubmitting(true);
    setClientErrors({});

    try {
      await apiFetch("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          type: "register"
        })
      });

      setOtp("");
      setOtpAttempts(0);
      setStep(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      if (err?.locked || err?.status === 429) {
        triggerLockoutRedirect();
        return;
      }
      setClientErrors({
        general: err?.message || "Impossible d'envoyer le code de vérification par e-mail."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 4 -> Verify OTP + insert user in MySQL + log in
  const submitRegisterWithOtp = useCallback(
    async (codeToVerify: string) => {
      if (isSubmitting || codeToVerify.length < 6) return;

      if (otpAttempts >= MAX_OTP_ATTEMPTS) {
        setClientErrors({
          otp: "Nombre maximal de tentatives atteint (3/3)."
        });
        return;
      }

      setIsSubmitting(true);
      setClientErrors({});

      const fullPhone = `${countryCode} ${phone.trim()}`;

      try {
        const res: any = await apiRegister({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: fullPhone,
          password,
          code: codeToVerify
        });

        if (res.success && res.user) {
          localStorage.removeItem("foodi_reg_lock_until");
          setAuthToken(res.token);
          login(res.user.email || email.trim(), {
            id: res.user.id,
            name: res.user.name,
            email: res.user.email,
            phone: res.user.phone || fullPhone,
            role: res.user.role || "client"
          });

          const nextUrl =
            redirectPath && redirectPath !== "/"
              ? `/myaddress?complete=1&redirect=${encodeURIComponent(redirectPath)}`
              : "/myaddress?complete=1";
          navigate(nextUrl, { replace: true });
        } else {
          const nextAttempts = otpAttempts + 1;
          const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
          setOtpAttempts(nextAttempts);
          setOtp("");
          setClientErrors({
            otp:
              remaining > 0
                ? `${res.message || "Code invalide."} (${remaining} tentative${remaining > 1 ? "s" : ""} restante${remaining > 1 ? "s" : ""})`
                : "Nombre maximal de tentatives atteint (3/3)."
          });
        }
      } catch (err: any) {
        if (err?.locked || err?.status === 429) {
          triggerLockoutRedirect();
          return;
        }
        const nextAttempts = otpAttempts + 1;
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
        setOtpAttempts(nextAttempts);
        setOtp("");
        setClientErrors({
          otp:
            remaining > 0
              ? `${err?.message || "Code invalide."} (${remaining} tentative${remaining > 1 ? "s" : ""} restante${remaining > 1 ? "s" : ""})`
              : "Nombre maximal de tentatives atteint (3/3)."
        });
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      otpAttempts,
      countryCode,
      phone,
      name,
      email,
      password,
      login,
      redirectPath,
      navigate,
      triggerLockoutRedirect
    ]
  );

  const handleVerifyForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setClientErrors({ otp: "Veuillez saisir le code complet à 6 chiffres." });
      return;
    }
    submitRegisterWithOtp(otp);
  };

  return (
    <AuthLayoutShell pageType="register" backHref="/">
      <div className="auth-steps-bar">
        <div className="auth-step-node">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`auth-step-pill ${step === 1 ? "active" : step > 1 ? "completed" : "inactive"}`}
          >
            {step > 1 ? <i className="fa-solid fa-check" /> : "1"}
          </button>
          <span className="auth-step-label">Profil</span>
        </div>

        <div className={`auth-step-line ${step > 1 ? "completed" : ""}`} />

        <div className="auth-step-node">
          <button
            type="button"
            onClick={() => {
              if (validateStep1()) setStep(2);
            }}
            className={`auth-step-pill ${step === 2 ? "active" : step > 2 ? "completed" : "inactive"}`}
          >
            {step > 2 ? <i className="fa-solid fa-check" /> : "2"}
          </button>
          <span className="auth-step-label">Sécurité</span>
        </div>

        <div className={`auth-step-line ${step > 2 ? "completed" : ""}`} />

        <div className="auth-step-node">
          <button
            type="button"
            onClick={() => {
              if (validateStep1() && validateStep2()) setStep(3);
            }}
            className={`auth-step-pill ${step === 3 ? "active" : step > 3 ? "completed" : "inactive"}`}
          >
            {step > 3 ? <i className="fa-solid fa-check" /> : "3"}
          </button>
          <span className="auth-step-label">Confirmer</span>
        </div>

        <div className={`auth-step-line ${step > 3 ? "completed" : ""}`} />

        <div className="auth-step-node">
          <button
            type="button"
            disabled
            className={`auth-step-pill ${step === 4 ? "active" : "inactive"}`}
            style={{ cursor: "default" }}
          >
            4
          </button>
          <span className="auth-step-label">Code OTP</span>
        </div>
      </div>

      {step === 1 && (
        <div className="auth-slide-in">
          <div className="auth-header">
            <h1 className="auth-title">
              Créer un compte{" "}
              <i className="fa-solid fa-user-plus" style={{ color: "#F25C05", marginLeft: "6px" }} />
            </h1>
            <p className="auth-subtitle">Étape 1 : Vos coordonnées de profil</p>
          </div>

          <div className="auth-form">
            <div className="auth-field-group">
              <label htmlFor="name" className="auth-label">
                Nom et prénom
              </label>
              <div
                className="auth-input-container"
                data-filled={Boolean(name)}
                style={{ borderColor: clientErrors.name ? "#EF4444" : undefined }}
              >
                <i className="fa-solid fa-user auth-input-icon" />
                <input
                  id="name"
                  type="text"
                  required
                  autoFocus
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (clientErrors.name) setClientErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  placeholder="Nom et prénom"
                  className="auth-input-element"
                />
              </div>
              {clientErrors.name && (
                <p
                  style={{
                    marginTop: "5px",
                    fontSize: "0.75rem",
                    color: "#EF4444",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{clientErrors.name}</span>
                </p>
              )}
            </div>

            <div className="auth-field-group">
              <label htmlFor="email" className="auth-label">
                Adresse Email
              </label>
              <div
                className="auth-input-container"
                data-filled={Boolean(email)}
                style={{ borderColor: clientErrors.email ? "#EF4444" : undefined }}
              >
                <i className="fa-solid fa-envelope auth-input-icon" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (clientErrors.email) setClientErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  placeholder="votre@email.com"
                  className="auth-input-element"
                />
              </div>
              {clientErrors.email && (
                <p
                  style={{
                    marginTop: "5px",
                    fontSize: "0.75rem",
                    color: "#EF4444",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{clientErrors.email}</span>
                </p>
              )}
            </div>

            <div className="auth-field-group">
              <label className="auth-label">Numéro de téléphone</label>
              <PhoneCountryInput
                countryCode={countryCode}
                onCountryCodeChange={(code) => {
                  setCountryCode(code);
                  if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: "" }));
                }}
                phoneNumber={phone}
                onPhoneNumberChange={(val) => {
                  setPhone(val);
                  if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: "" }));
                }}
                error={clientErrors.phone}
              />
              {clientErrors.phone && (
                <p
                  style={{
                    marginTop: "5px",
                    fontSize: "0.75rem",
                    color: "#EF4444",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{clientErrors.phone}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextToStep2}
              className="auth-action-btn"
              style={{ marginTop: "0.5rem" }}
            >
              <span>Continuer</span>
              <i className="fa-solid fa-arrow-right" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="auth-slide-in">
          <div className="auth-header">
            <h1 className="auth-title">
              Sécurité du compte{" "}
              <i className="fa-solid fa-lock" style={{ color: "#F25C05", marginLeft: "6px" }} />
            </h1>
            <p className="auth-subtitle">Étape 2 : Votre mot de passe de connexion</p>
          </div>

          <div className="auth-form">
            <div className="auth-field-group">
              <label htmlFor="password" className="auth-label">
                Mot de passe
              </label>
              <div
                className="auth-input-container"
                data-filled={Boolean(password)}
                style={{ borderColor: clientErrors.password ? "#EF4444" : undefined }}
              >
                <i className="fa-solid fa-lock auth-input-icon" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoFocus
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (clientErrors.password)
                      setClientErrors((prev) => ({ ...prev, password: "" }));
                  }}
                  placeholder="Au moins 6 caractères"
                  className="auth-input-element has-right-toggle"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="auth-toggle-btn"
                  tabIndex={-1}
                  title={showPassword ? "Masquer" : "Afficher"}
                >
                  <i className={showPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"} />
                </button>
              </div>
              {clientErrors.password && (
                <p
                  style={{
                    marginTop: "5px",
                    fontSize: "0.75rem",
                    color: "#EF4444",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{clientErrors.password}</span>
                </p>
              )}
            </div>

            <div className="auth-field-group">
              <label htmlFor="password_confirmation" className="auth-label">
                Confirmer le mot de passe
              </label>
              <div
                className="auth-input-container"
                data-filled={Boolean(passwordConfirmation)}
                style={{ borderColor: clientErrors.password_confirmation ? "#EF4444" : undefined }}
              >
                <i className="fa-solid fa-shield-halved auth-input-icon" />
                <input
                  id="password_confirmation"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={passwordConfirmation}
                  onChange={(e) => {
                    setPasswordConfirmation(e.target.value);
                    if (clientErrors.password_confirmation) {
                      setClientErrors((prev) => ({ ...prev, password_confirmation: "" }));
                    }
                  }}
                  placeholder="Retapez votre mot de passe"
                  className="auth-input-element has-right-toggle"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="auth-toggle-btn"
                  tabIndex={-1}
                  title={showConfirmPassword ? "Masquer" : "Afficher"}
                >
                  <i className={showConfirmPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"} />
                </button>
              </div>
              {clientErrors.password_confirmation && (
                <p
                  style={{
                    marginTop: "5px",
                    fontSize: "0.75rem",
                    color: "#EF4444",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{clientErrors.password_confirmation}</span>
                </p>
              )}
            </div>

            <div className="auth-step-actions">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="auth-secondary-btn"
                style={{ flex: 1 }}
              >
                <i className="fa-solid fa-arrow-left" />
                <span>Retour</span>
              </button>
              <button
                type="button"
                onClick={handleNextToStep3}
                className="auth-action-btn"
                style={{ flex: 2 }}
              >
                <span>Continuer</span>
                <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="auth-slide-in">
          <div className="auth-header">
            <h1 className="auth-title">
              Confirmation{" "}
              <i className="fa-solid fa-paper-plane" style={{ color: "#F25C05", marginLeft: "6px" }} />
            </h1>
            <p className="auth-subtitle">Étape 3 : Vérifiez vos informations avant validation</p>
          </div>

          <form onSubmit={handleSendOtp} className="auth-form">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              style={{ position: "absolute", left: "-9999px", opacity: 0 }}
              aria-hidden="true"
            />

            <div className="auth-summary-card">
              <div className="auth-summary-row">
                <span className="auth-summary-key">Nom complet</span>
                <span className="auth-summary-val">{name.trim()}</span>
              </div>
              <div className="auth-summary-row">
                <span className="auth-summary-key">Adresse email</span>
                <span className="auth-summary-val">{email.trim()}</span>
              </div>
              <div className="auth-summary-row">
                <span className="auth-summary-key">Téléphone</span>
                <span className="auth-summary-val">
                  {countryCode} {phone.trim()}
                </span>
              </div>
              <div className="auth-summary-row">
                <span className="auth-summary-key">Mot de passe</span>
                <span className="auth-summary-val" style={{ letterSpacing: "0.15em" }}>
                  ••••••••
                </span>
              </div>
            </div>

            <div className="auth-checkbox-row" style={{ marginTop: "14px" }}>
              <div
                className={`auth-custom-checkbox ${agreed ? "checked" : ""}`}
                onClick={() => {
                  setAgreed(!agreed);
                  if (clientErrors.agreed) setClientErrors((prev) => ({ ...prev, agreed: "" }));
                }}
              >
                {agreed && <i className="fa-solid fa-check" />}
              </div>
              <span className="auth-checkbox-label">
                <span
                  onClick={() => {
                    setAgreed(!agreed);
                    if (clientErrors.agreed) setClientErrors((prev) => ({ ...prev, agreed: "" }));
                  }}
                  style={{ cursor: "pointer" }}
                >
                  J'accepte les conditions d'utilisation et la politique de confidentialité de Foodi
                </span>
              </span>
            </div>
            {clientErrors.agreed && (
              <p
                style={{
                  marginTop: "2px",
                  fontSize: "0.75rem",
                  color: "#EF4444",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: "5px"
                }}
              >
                <i className="fa-solid fa-circle-exclamation" />
                <span>{clientErrors.agreed}</span>
              </p>
            )}

            {clientErrors.general && (
              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 14px",
                  borderRadius: "12px",
                  backgroundColor: "#FEF2F2",
                  border: "1px solid #FECACA",
                  color: "#B91C1C",
                  fontSize: "0.8125rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
              >
                <i className="fa-solid fa-circle-exclamation" />
                <span>{clientErrors.general}</span>
              </div>
            )}

            <div className="auth-step-actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="auth-secondary-btn"
                style={{ flex: 1 }}
              >
                <i className="fa-solid fa-arrow-left" />
                <span>Modifier</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !agreed}
                className="auth-action-btn"
                style={{
                  flex: 2,
                  opacity: agreed ? 1 : 0.6,
                  cursor: agreed ? "pointer" : "not-allowed"
                }}
              >
                <span>{isSubmitting ? "Envoi du code..." : "Recevoir le code par e-mail"}</span>
                <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </form>
        </div>
      )}

      {step === 4 && (
        <div className="auth-slide-in">
          <div className="auth-header">
            <h1 className="auth-title">
              Vérification Email{" "}
              <i className="fa-solid fa-envelope-open-text" style={{ color: "#F25C05", marginLeft: "6px" }} />
            </h1>
            <p className="auth-subtitle">
              Entrez le code à 6 chiffres envoyé à <strong>{email.trim()}</strong> (valide 5 min)
            </p>
          </div>

          <form onSubmit={handleVerifyForm} className="auth-form">
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (clientErrors.otp) setClientErrors((prev) => ({ ...prev, otp: "" }));
              }}
              onComplete={submitRegisterWithOtp}
              hasError={Boolean(clientErrors.otp)}
              disabled={isSubmitting || otpAttempts >= MAX_OTP_ATTEMPTS}
            />

            {clientErrors.otp && (
              <div
                style={{
                  marginTop: "12px",
                  padding: "10px 14px",
                  borderRadius: "12px",
                  backgroundColor: "#FEF2F2",
                  border: "1px solid #FECACA",
                  color: "#B91C1C",
                  fontSize: "0.8125rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
              >
                <i className="fa-solid fa-circle-exclamation" />
                <span>{clientErrors.otp}</span>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-start",
                alignItems: "center",
                marginTop: "14px",
                fontSize: "0.8125rem"
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setOtp("");
                  setOtpAttempts(0);
                  setClientErrors({});
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: "#6B7280",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Modifier l'adresse email
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || otp.length < 6 || otpAttempts >= MAX_OTP_ATTEMPTS}
              className="auth-action-btn"
              style={{
                marginTop: "1rem",
                opacity: otp.length < 6 || otpAttempts >= MAX_OTP_ATTEMPTS ? 0.6 : 1,
                cursor: otp.length < 6 || otpAttempts >= MAX_OTP_ATTEMPTS ? "not-allowed" : "pointer"
              }}
            >
              <span>{isSubmitting ? "Création du compte..." : "Valider et créer mon compte"}</span>
              <i className="fa-solid fa-check" />
            </button>
          </form>
        </div>
      )}

      <div className="auth-footer">
        Vous avez déjà un compte ?{" "}
        <Link
          to={redirectPath !== "/" ? `/login?redirect=${encodeURIComponent(redirectPath)}` : "/login"}
          className="auth-footer-link"
        >
          Se connecter
        </Link>
      </div>
    </AuthLayoutShell>
  );
};