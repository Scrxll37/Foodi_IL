import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Store,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Send,
  Loader2,
  FileText,
  UploadCloud,
  Check,
  X,
  Image as ImageIcon,
  ShieldCheck,
  Mail,
  Download,
  Clock,
  Landmark,
  Sparkles,
  MapPin,
  Phone,
  Building2
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { HomeHeader } from "../components/HomeHeader";
import { Footer } from "../components/Footer";
import { Loader } from "../components/Loader";
import { OtpInput } from "../components/OtpInput";
import {
  apiApplyRestaurant,
  apiFetch,
  checkApplicationStatus,
  fetchHomeData,
  fetchRestaurants
} from "../services/api";

export const RestaurantApplyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useApp();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  const [neighborhoodOptions, setNeighborhoodOptions] = useState<string[]>([]);
  const [cuisineOptions, setCuisineOptions] = useState<string[]>([]);
  const [existingRestaurants, setExistingRestaurants] = useState<any[]>([]);

  // Step 1: Établissement & Opérations
  const [restaurantName, setRestaurantName] = useState("");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [openingHours, setOpeningHours] = useState("11:00 - 23:30");
  const [avgPrepMinutes, setAvgPrepMinutes] = useState<number>(20);
  const [description, setDescription] = useState("");

  // Step 2: Responsable & Légal Maroc
  const [managerName, setManagerName] = useState(user.name || "");
  const [managerCin, setManagerCin] = useState("");
  const [managerPhone, setManagerPhone] = useState(user.phone || "");
  const [rcNumber, setRcNumber] = useState("");
  const [iceNumber, setIceNumber] = useState("");
  const [ibanRib, setIbanRib] = useState("");

  // Step 3: Visuels & Menu
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [facadePreview, setFacadePreview] = useState<string>("");
  const [menuPreview, setMenuPreview] = useState<string>("");

  // Step 4: Vérification Email OTP
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Submission & PDF Receipt
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [applicationRef, setApplicationRef] = useState<string>("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [checkingExisting, setCheckingExisting] = useState(true);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [existingRestaurantStatus, setExistingRestaurantStatus] = useState<string | null>(null);
  const [existingRestaurantData, setExistingRestaurantData] = useState<any>(null);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (!user.isLoggedIn) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`, { replace: true });
      return;
    }

    if (user.name && !managerName) setManagerName(user.name);
    if (user.phone) {
      if (!phone) setPhone(user.phone);
      if (!managerPhone) setManagerPhone(user.phone);
    }
    if (user.email && !email) setEmail(user.email);

    let mounted = true;

    Promise.all([
      user.id ? checkApplicationStatus(user.id) : Promise.resolve(null),
      fetchHomeData().catch(() => null),
      fetchRestaurants().catch(() => [])
    ])
      .then(([statusRes, homeData, dbRestaurants]) => {
        if (!mounted) return;

        if (statusRes?.hasRestaurantApplication) {
          setAlreadyApplied(true);
          setExistingRestaurantStatus(statusRes.restaurantStatus);
          setExistingRestaurantData(statusRes.restaurantData);
        }

        if (Array.isArray(dbRestaurants)) {
          setExistingRestaurants(dbRestaurants);
        }

        const dbNeighborhoods = (homeData?.neighborhoods || [])
          .map((n: any) => (typeof n === "string" ? n : n.name))
          .filter(Boolean);
        setNeighborhoodOptions(dbNeighborhoods);
        if (dbNeighborhoods.length > 0) {
          setNeighborhood((prev) => prev || dbNeighborhoods[0]);
        }

        const dbCuisines = (homeData?.categories || [])
          .map((c: any) => (typeof c === "string" ? c : c.name))
          .filter(Boolean);
        setCuisineOptions(dbCuisines);
        if (dbCuisines.length > 0) {
          setCuisine((prev) => prev || dbCuisines[0]);
        }
      })
      .finally(() => {
        if (mounted) setCheckingExisting(false);
      });

    return () => {
      mounted = false;
    };
  }, [user.isLoggedIn, user.id, user.name, user.phone, user.email, navigate, location.pathname]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    const validExtensions = /\.(png|jpe?g|webp)$/i;
    if (!validMimes.includes(file.type) || !validExtensions.test(file.name)) {
      setErrorMessage("Seules les photos au format PNG, JPG ou WEBP sont acceptées.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("La taille maximale par photo est de 5 Mo.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setter(reader.result as string);
      setErrorMessage("");
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = (): boolean => {
    const cleanName = restaurantName.trim();
    if (!cleanName || cleanName.length < 2) {
      setErrorMessage("Veuillez renseigner le nom officiel de votre établissement.");
      return false;
    }

    const duplicateInDb = existingRestaurants.some(
      (r: any) =>
        String(r.name || "").toLowerCase().trim() === cleanName.toLowerCase() &&
        String(r.neighborhood || "").toLowerCase().trim() === neighborhood.toLowerCase().trim()
    );
    if (duplicateInDb) {
      setErrorMessage(
        `Un établissement nommé "${cleanName}" existe déjà dans le quartier ${neighborhood}.`
      );
      return false;
    }

    if (!cuisine.trim()) {
      setErrorMessage("Veuillez sélectionner le type de cuisine principale.");
      return false;
    }
    if (!neighborhood.trim()) {
      setErrorMessage("Veuillez sélectionner votre quartier à Agadir.");
      return false;
    }
    if (!address.trim() || address.trim().length < 6) {
      setErrorMessage("Veuillez renseigner l'adresse complète (rue, n°, immeuble).");
      return false;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 9) {
      setErrorMessage("Veuillez renseigner un numéro de téléphone marocain valide.");
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Veuillez renseigner une adresse e-mail professionnelle valide.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!managerName.trim() || managerName.trim().length < 3) {
      setErrorMessage("Veuillez renseigner le nom complet du gérant.");
      return false;
    }
    if (!/^[A-Za-z]{1,2}\d{5,7}$/.test(managerCin.trim())) {
      setErrorMessage("Veuillez saisir un numéro de CIN valide (ex: JM123456).");
      return false;
    }
    if (!managerPhone.trim() || managerPhone.replace(/\D/g, "").length < 9) {
      setErrorMessage("Veuillez renseigner le téléphone portable direct du responsable.");
      return false;
    }
    if (!rcNumber.trim() || rcNumber.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre numéro de Registre du Commerce (RC).");
      return false;
    }
    const cleanIce = iceNumber.replace(/\s+/g, "");
    if (!/^\d{15}$/.test(cleanIce)) {
      setErrorMessage("Le numéro ICE doit comporter exactement 15 chiffres.");
      return false;
    }
    if (ibanRib.trim() && ibanRib.replace(/\s+/g, "").length < 24) {
      setErrorMessage("Le RIB bancaire marocain doit contenir 24 chiffres.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const validateStep3 = (): boolean => {
    if (!logoPreview) {
      setErrorMessage("Veuillez téléverser le logo officiel de votre restaurant.");
      return false;
    }
    if (!facadePreview) {
      setErrorMessage("Veuillez téléverser la photo de la façade ou de la salle.");
      return false;
    }
    if (!menuPreview) {
      setErrorMessage("Veuillez téléverser une photo ou carte de votre menu.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const handleSendVerificationOtp = async () => {
    if (otpLoading || otpCooldown > 0) return;
    setOtpLoading(true);
    setErrorMessage("");

    try {
      await apiFetch("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: user.id,
          name: managerName.trim(),
          email: email.trim().toLowerCase(),
          new_email: email.trim().toLowerCase(),
          type: "restaurant_application"
        })
      });
      setOtpSent(true);
      setOtpCode("");
      setOtpCooldown(30);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Impossible d'envoyer le code de vérification par e-mail."
      );
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtpCode = async (code: string) => {
    if (otpLoading || code.length < 6) return;
    setOtpLoading(true);
    setErrorMessage("");

    try {
      const res: any = await apiFetch("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: user.id,
          email: email.trim().toLowerCase(),
          new_email: email.trim().toLowerCase(),
          code
        })
      });

      if (res?.success) {
        setEmailVerified(true);
        setErrorMessage("");
      } else {
        setOtpCode("");
        setErrorMessage(res?.message || "Code OTP incorrect. Veuillez réessayer.");
      }
    } catch (err: any) {
      setOtpCode("");
      setErrorMessage(err?.message || "Code de vérification invalide ou expiré.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleNext = async () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
    } else if (currentStep === 3 && validateStep3()) {
      setCurrentStep(4);
      if (!otpSent && !emailVerified) {
        await handleSendVerificationOtp();
      }
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
      setErrorMessage("");
    }
  };

  const handleDownloadApplicationPdf = async (refOverride?: string) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);

    try {
      const token = localStorage.getItem("token") || localStorage.getItem("auth_token") || "";
      const apiBase = (import.meta as any).env?.VITE_API_URL || "/api";
      const refCode = refOverride || applicationRef || `FD-${Date.now().toString().slice(-6)}`;

      const response = await fetch(`${apiBase}/restaurant/reports/application-pdf`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/pdf",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          reference: refCode,
          restaurantName: restaurantName.trim(),
          cuisine: cuisine.trim(),
          neighborhood: neighborhood.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim(),
          openingHours: openingHours.trim(),
          avgPrepMinutes,
          managerName: managerName.trim(),
          managerCin: managerCin.trim().toUpperCase(),
          managerPhone: managerPhone.trim(),
          rcNumber: rcNumber.trim(),
          iceNumber: iceNumber.replace(/\s+/g, ""),
          ibanRib: ibanRib.replace(/\s+/g, "")
        })
      });

      if (!response.ok) throw new Error("Erreur génération récépissé PDF");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `recepisse-foodi-${restaurantName
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }
    if (!validateStep2()) {
      setCurrentStep(2);
      return;
    }
    if (!validateStep3()) {
      setCurrentStep(3);
      return;
    }
    if (!emailVerified) {
      setCurrentStep(4);
      setErrorMessage("Veuillez vérifier votre adresse e-mail via le code OTP avant l'envoi.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const generatedRef = `FD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const res = await apiApplyRestaurant({
        user_id: user.id,
        name: restaurantName.trim(),
        manager_name: managerName.trim(),
        manager_cin: managerCin.trim().toUpperCase(),
        phone_number: (phone || managerPhone).trim(),
        manager_phone: managerPhone.trim(),
        email: email.trim().toLowerCase(),
        address: address.trim(),
        neighborhood: neighborhood.trim(),
        cuisine: cuisine.trim(),
        opening_hours: openingHours.trim(),
        avg_prep_minutes: avgPrepMinutes,
        rc_number: rcNumber.trim(),
        ice_number: iceNumber.replace(/\s+/g, ""),
        iban_rib: ibanRib.replace(/\s+/g, "") || undefined,
        description: description.trim() || undefined,
        logo_path: logoPreview,
        cover_image_path: facadePreview,
        menu_image_path: menuPreview
      } as any);

      if (res.success) {
        const finalRef = (res as any)?.reference || generatedRef;
        setApplicationRef(finalRef);
        setIsSuccess(true);
      } else {
        setErrorMessage(res.message || "Une erreur est survenue lors de l'envoi.");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Impossible de joindre le serveur. Réessayez.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderUploadBox = (
    label: string,
    sublabel: string,
    preview: string,
    onSet: (val: string) => void
  ) => {
    return (
      <div className="space-y-1.5">
        <label className="block text-xs font-black text-[#0B1020]">{label}</label>
        {preview ? (
          <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-emerald-200 flex items-center justify-between gap-3 transition-all">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={preview}
                alt="Aperçu"
                className="w-14 h-14 rounded-xl object-cover border border-[#0B1020]/10 bg-white shrink-0"
              />
              <div className="min-w-0">
                <span className="text-xs font-black text-[#0B1020] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#12A150] shrink-0" />
                  <span className="truncate">Fichier chargé</span>
                </span>
                <span className="text-[11px] text-[#7A8194] font-semibold block mt-0.5">
                  Format validé
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSet("")}
              className="w-8 h-8 rounded-xl bg-white hover:bg-red-50 text-red-500 border border-[#0B1020]/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              title="Supprimer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <label className="group flex flex-col items-center justify-center text-center p-5 rounded-2xl bg-[#FAF8F5] hover:bg-[#FFF3EA]/50 border-2 border-dashed border-[#0B1020]/15 hover:border-[#FF5A00] transition-all cursor-pointer min-h-[138px]">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#0B1020]/8 group-hover:border-[#FF5A00]/30 flex items-center justify-center mb-2.5 shadow-2xs transition-colors">
              <UploadCloud className="w-5 h-5 text-[#FF5A00]" />
            </div>
            <span className="text-xs font-black text-[#0B1020] group-hover:text-[#FF5A00] transition-colors">
              {sublabel}
            </span>
            <span className="text-[11px] text-[#7A8194] font-medium mt-1">
              PNG, JPG ou WEBP • Max 5 Mo
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFileUpload(e, onSet)}
            />
          </label>
        )}
      </div>
    );
  };

  if (checkingExisting) {
    return <Loader fullScreen message="Vérification de votre dossier partenaire..." />;
  }

  const inputClass =
    "w-full px-4 py-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/10 text-xs font-bold text-[#0B1020] placeholder:text-[#7A8194]/70 focus:outline-none focus:bg-white focus:border-[#FF5A00] transition-all";

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col font-sans text-[#0B1020]">
      <style>{`
        @keyframes stepFade {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .apply-step-anim {
          animation: stepFade 0.2s ease-out both;
        }
      `}</style>

      <HomeHeader showBackButton />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-bold text-[#7A8194]">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 hover:text-[#FF5A00] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Accueil</span>
          </Link>
          <span>/</span>
          <span className="text-[#0B1020] font-black">Devenir Restaurant Partenaire</span>
        </nav>

        {/* Hero Banner matching Home & Dashboard theme */}
        <section className="relative rounded-3xl overflow-hidden bg-[#0B1020] border border-[#0B1020]/10 shadow-sm min-h-[210px] sm:min-h-[240px] flex items-end">
          <img
            src="/images/banners/rest.png"
            alt="Partenariat restaurant Foodi"
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1020]/95 via-[#0B1020]/75 to-[#0B1020]/30" />

          <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5A00] text-white text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Programme Partenaire Agadir</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              Développez votre restaurant avec Foodi
            </h1>
            <p className="text-xs sm:text-sm text-white/80 font-medium leading-relaxed">
              Rejoignez les meilleures tables d'Agadir. Tableau de bord en temps réel, suivi des
              livreurs par code PIN et visibilité auprès de milliers de gourmands.
            </p>
          </div>
        </section>

        {/* Stepper Bar */}
        {!alreadyApplied && !isSuccess && (
          <div className="bg-white rounded-3xl p-3 sm:p-4 border border-[#0B1020]/8 shadow-2xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { step: 1, title: "Établissement", sub: "Coordonnées & horaires", icon: Store },
                { step: 2, title: "Responsable & Légal", sub: "CIN, RC & ICE", icon: FileText },
                { step: 3, title: "Photos & Carte", sub: "Logo, façade & menu", icon: ImageIcon },
                { step: 4, title: "Vérification E-mail", sub: "Code OTP & dépôt", icon: ShieldCheck }
              ].map((s) => {
                const Icon = s.icon;
                const isActive = currentStep === s.step;
                const isDone = currentStep > s.step;
                return (
                  <div
                    key={s.step}
                    className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                      isActive
                        ? "bg-[#0B1020] text-white border-[#0B1020] shadow-xs"
                        : isDone
                        ? "bg-emerald-50/70 text-[#0B1020] border-emerald-200"
                        : "bg-[#FAF8F5] text-[#7A8194] border-[#0B1020]/6"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${
                        isActive
                          ? "bg-[#FF5A00] text-white"
                          : isDone
                          ? "bg-[#12A150] text-white"
                          : "bg-white text-[#0B1020] border border-[#0B1020]/10"
                      }`}
                    >
                      {isDone ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`text-xs font-black block truncate ${
                          isActive ? "text-white" : "text-[#0B1020]"
                        }`}
                      >
                        {s.step}. {s.title}
                      </span>
                      <span
                        className={`text-[10px] block truncate ${
                          isActive ? "text-white/70" : "text-[#7A8194]"
                        }`}
                      >
                        {s.sub}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Existing Application State */}
        {alreadyApplied ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#0B1020]/8 text-center max-w-2xl mx-auto space-y-4 shadow-2xs">
            <div
              className={`w-16 h-16 rounded-3xl mx-auto flex items-center justify-center ${
                existingRestaurantStatus === "approved"
                  ? "bg-emerald-50 text-[#12A150]"
                  : existingRestaurantStatus === "rejected"
                  ? "bg-red-50 text-red-600"
                  : "bg-[#FFF3EA] text-[#FF5A00]"
              }`}
            >
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black text-[#0B1020]">
                Candidature partenaire déjà enregistrée
              </h2>
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black border ${
                    existingRestaurantStatus === "approved"
                      ? "bg-emerald-50 text-[#12A150] border-emerald-200"
                      : existingRestaurantStatus === "rejected"
                      ? "bg-red-50 text-red-600 border-red-200"
                      : "bg-[#FFF3EA] text-[#FF5A00] border-[#FF5A00]/20"
                  }`}
                >
                  {existingRestaurantStatus === "approved"
                    ? "Statut : Restaurant validé et actif"
                    : existingRestaurantStatus === "rejected"
                    ? "Statut : Demande non retenue"
                    : "Statut : En cours d'examen par l'administration"}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#7A8194] max-w-md mx-auto leading-relaxed">
              Une seule demande de restaurant par compte est autorisée. Votre dossier{" "}
              {existingRestaurantData?.name ? (
                <>
                  pour <strong className="text-[#0B1020]">{existingRestaurantData.name}</strong>
                </>
              ) : null}{" "}
              est déjà associé à ce compte.
            </p>

            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              <Link
                to="/"
                className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2"
              >
                <span>Retour à l'accueil</span>
              </Link>
              {existingRestaurantStatus === "approved" && (
                <Link
                  to="/restaurant-dashboard"
                  className="px-6 py-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black transition-colors"
                >
                  Accéder à l'espace restaurant
                </Link>
              )}
            </div>
          </div>
        ) : isSuccess ? (
          /* Success + PDF Receipt Download State */
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#0B1020]/8 text-center max-w-2xl mx-auto space-y-5 shadow-2xs apply-step-anim">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-[#12A150] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black text-[#0B1020]">
                Dossier transmis & e-mail vérifié
              </h2>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFF3EA] text-[#FF5A00] text-xs font-black">
                Réf. Dossier : {applicationRef} • En attente de validation
              </span>
            </div>

            <p className="text-xs sm:text-sm text-[#7A8194] max-w-lg mx-auto leading-relaxed">
              Merci <strong className="text-[#0B1020]">{managerName}</strong>. Votre candidature
              pour <strong className="text-[#0B1020]">{restaurantName}</strong> ({neighborhood}) a
              bien été enregistrée après vérification de{" "}
              <strong className="text-[#0B1020]">{email}</strong>. Conservez votre récépissé
              officiel ci-dessous.
            </p>

            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => handleDownloadApplicationPdf()}
                disabled={downloadingPdf}
                className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloadingPdf
                    ? "Génération du récépissé..."
                    : "Télécharger le récépissé PDF"}
                </span>
              </button>
              <Link
                to="/"
                className="px-6 py-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-[#0B1020] text-xs font-black transition-colors"
              >
                Retour à l'accueil
              </Link>
            </div>
          </div>
        ) : (
          /* Main Multi-Step Form Layout */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-8 bg-white rounded-3xl p-5 sm:p-7 border border-[#0B1020]/8 shadow-2xs space-y-6"
            >
              {errorMessage && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* STEP 1 */}
              {currentStep === 1 && (
                <div key="step-1" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <Store className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 1 : Coordonnées & Service</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Renseignez les informations d'identification et horaires de votre restaurant.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Nom de l'établissement *
                      </label>
                      <input
                        type="text"
                        value={restaurantName}
                        onChange={(e) => setRestaurantName(e.target.value)}
                        placeholder="Ex: Dar Tajine Agadir"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Type de cuisine principale *
                      </label>
                      {cuisineOptions.length > 0 ? (
                        <select
                          value={cuisine}
                          onChange={(e) => setCuisine(e.target.value)}
                          className={`${inputClass} cursor-pointer`}
                        >
                          {cuisineOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={cuisine}
                          onChange={(e) => setCuisine(e.target.value)}
                          placeholder="Spécialité culinaire"
                          required
                          className={inputClass}
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Quartier à Agadir *
                      </label>
                      {neighborhoodOptions.length > 0 ? (
                        <select
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className={`${inputClass} cursor-pointer`}
                        >
                          {neighborhoodOptions.map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          placeholder="Quartier"
                          required
                          className={inputClass}
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Adresse complète *
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Numéro, rue, avenue..."
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Téléphone du restaurant *
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+212 5 28 XX XX XX"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        E-mail professionnel (vérifié à l'étape 4) *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailVerified) {
                            setEmailVerified(false);
                            setOtpSent(false);
                          }
                        }}
                        placeholder="contact@votre-restaurant.ma"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#0B1020] mb-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#FF5A00]" />
                        <span>Horaires d'ouverture *</span>
                      </label>
                      <input
                        type="text"
                        value={openingHours}
                        onChange={(e) => setOpeningHours(e.target.value)}
                        placeholder="Ex: 11:00 - 23:30"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Temps moyen de préparation (min) *
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={90}
                        value={avgPrepMinutes}
                        onChange={(e) => setAvgPrepMinutes(Number(e.target.value) || 20)}
                        required
                        className={inputClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Description courte ou spécialités
                      </label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Présentez brièvement vos plats signatures, votre univers culinaire..."
                        className={`${inputClass} resize-none`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2 */}
              {currentStep === 2 && (
                <div key="step-2" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <FileText className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 2 : Responsable & Conformité Juridique</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Informations obligatoires du gérant et identifiants légaux marocains.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Nom complet du gérant *
                      </label>
                      <input
                        type="text"
                        value={managerName}
                        onChange={(e) => setManagerName(e.target.value)}
                        placeholder="Nom et prénom du gérant"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro CIN du gérant *
                      </label>
                      <input
                        type="text"
                        value={managerCin}
                        onChange={(e) => setManagerCin(e.target.value.toUpperCase())}
                        placeholder="Ex: JM123456"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Téléphone portable direct *
                      </label>
                      <input
                        type="tel"
                        value={managerPhone}
                        onChange={(e) => setManagerPhone(e.target.value)}
                        placeholder="+212 6 XX XX XX XX"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro RC (Registre du Commerce) *
                      </label>
                      <input
                        type="text"
                        value={rcNumber}
                        onChange={(e) => setRcNumber(e.target.value)}
                        placeholder="Numéro RC"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro ICE (15 chiffres) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={15}
                        value={iceNumber}
                        onChange={(e) => setIceNumber(e.target.value.replace(/\D/g, ""))}
                        placeholder="001234567000089"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#0B1020] mb-1.5">
                        <Landmark className="w-3.5 h-3.5 text-[#FF5A00]" />
                        <span>RIB Bancaire 24 chiffres (optionnel)</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={24}
                        value={ibanRib}
                        onChange={(e) => setIbanRib(e.target.value.replace(/\D/g, ""))}
                        placeholder="24 chiffres pour reversements"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {currentStep === 3 && (
                <div key="step-3" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 3 : Visuels & Carte du Restaurant</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Téléversez votre logo, devanture et carte pour valider la vitrine de votre restaurant.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {renderUploadBox(
                      "Logo officiel *",
                      "Importer le logo",
                      logoPreview,
                      setLogoPreview
                    )}

                    {renderUploadBox(
                      "Façade / Salle *",
                      "Importer la photo",
                      facadePreview,
                      setFacadePreview
                    )}

                    {renderUploadBox(
                      "Carte / Menu *",
                      "Importer le menu",
                      menuPreview,
                      setMenuPreview
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4 */}
              {currentStep === 4 && (
                <div key="step-4" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 4 : Vérification E-mail & Récapitulatif</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Validez l'adresse e-mail professionnelle de l'établissement avant le dépôt officiel.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            emailVerified
                              ? "bg-emerald-50 text-[#12A150]"
                              : "bg-[#FFF3EA] text-[#FF5A00]"
                          }`}
                        >
                          {emailVerified ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            <Mail className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-black text-[#0B1020]">{email.trim()}</p>
                          <p className="text-[11px] text-[#7A8194] font-semibold">
                            {emailVerified
                              ? "Adresse e-mail vérifiée avec succès"
                              : "Code de sécurité à 6 chiffres envoyé à cette adresse"}
                          </p>
                        </div>
                      </div>

                      {emailVerified ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-50 text-[#12A150] border border-emerald-200 text-[11px] font-black">
                          Vérifié ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSendVerificationOtp}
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

                    {!emailVerified && (
                      <div className="max-w-xs mx-auto pt-2 text-center space-y-3">
                        <OtpInput
                          value={otpCode}
                          onChange={(val) => {
                            setOtpCode(val);
                            if (errorMessage) setErrorMessage("");
                          }}
                          onComplete={handleVerifyOtpCode}
                          hasError={Boolean(errorMessage)}
                          disabled={otpLoading}
                        />
                        <button
                          type="button"
                          disabled={otpLoading || otpCode.length < 6}
                          onClick={() => handleVerifyOtpCode(otpCode)}
                          className="foodi-btn-primary w-full py-2.5 rounded-xl text-xs font-black disabled:opacity-55 cursor-pointer"
                        >
                          {otpLoading ? "Vérification..." : "Valider le code OTP"}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Summary Card */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Établissement
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {restaurantName} ({cuisine})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Localisation
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {neighborhood} — {address}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Gérant & CIN
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {managerName} ({managerCin})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        RC / ICE
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {rcNumber} / {iceNumber}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="pt-4 border-t border-[#0B1020]/8 flex items-center justify-between gap-3">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="px-5 py-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-[#0B1020] text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Précédent</span>
                  </button>
                ) : (
                  <div />
                )}

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Étape suivante</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting || !emailVerified}
                    className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2 disabled:opacity-55 cursor-pointer shadow-xs"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Envoi du dossier...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Transmettre mon dossier</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>

            {/* Right Sidebar: Live Preview & Partner Perks */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
              {/* Live Vitrine Preview */}
              <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                    Aperçu vitrine Foodi
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFF3EA] text-[#FF5A00] text-[10px] font-black">
                    Étape {currentStep}/4
                  </span>
                </div>

                <div className="rounded-2xl overflow-hidden border border-[#0B1020]/8 bg-[#FAF8F5]">
                  <div className="h-28 bg-[#0B1020]/10 relative">
                    {facadePreview ? (
                      <img
                        src={facadePreview}
                        alt="Façade"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] font-bold text-[#7A8194]">
                        Photo de couverture
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 relative">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#0B1020]/10 p-1 flex items-center justify-center -mt-9 mb-2 shadow-xs overflow-hidden">
                      {logoPreview ? (
                        <img
                          src={logoPreview}
                          alt="Logo"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Store className="w-5 h-5 text-[#FF5A00]" />
                      )}
                    </div>
                    <h3 className="font-black text-sm text-[#0B1020] truncate">
                      {restaurantName.trim() || "Nom de votre restaurant"}
                    </h3>
                    <p className="text-[11px] text-[#7A8194] font-semibold mt-0.5 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-[#FF5A00] shrink-0" />
                      <span>
                        {neighborhood || "Agadir"} • {cuisine || "Cuisine"}
                      </span>
                    </p>
                    <div className="mt-2.5 pt-2.5 border-t border-[#0B1020]/6 flex items-center justify-between text-[11px] font-bold text-[#7A8194]">
                      <span>Prép. ~{avgPrepMinutes} min</span>
                      <span>{openingHours || "11:00 - 23:30"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Partner Benefits Card */}
              <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 shadow-2xs space-y-3.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0B1020]">
                  Inclus dans l'espace partenaire
                </h3>
                <ul className="space-y-2.5 text-xs text-[#3B4256] font-medium">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Réception des commandes en direct et remise sécurisée par code PIN.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Gestion multi-branches (Siège & succursales) et rapports PDF.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Validation administrative sous 24 à 48h après vérification e-mail.</span>
                  </li>
                </ul>
                {phone && (
                  <div className="pt-2 border-t border-[#0B1020]/6 flex items-center gap-2 text-[11px] font-bold text-[#7A8194]">
                    <Phone className="w-3.5 h-3.5 text-[#FF5A00]" />
                    <span>Contact dossier : {phone}</span>
                  </div>
                )}
                {rcNumber && (
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#7A8194]">
                    <Building2 className="w-3.5 h-3.5 text-[#FF5A00]" />
                    <span>RC : {rcNumber}</span>
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default RestaurantApplyPage;