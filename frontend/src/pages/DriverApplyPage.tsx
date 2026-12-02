import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Bike,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Send,
  Loader2,
  User,
  FileText,
  UploadCloud,
  Check,
  X,
  Image as ImageIcon,
  ShieldCheck,
  Download,
  Sparkles,
  Phone,
  CreditCard
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { HomeHeader } from "../components/HomeHeader";
import { Footer } from "../components/Footer";
import { Loader } from "../components/Loader";
import { EmailOtpVerificationBox } from "../components/EmailOtpVerificationBox";
import {
  apiApplyDriver,
  checkApplicationStatus,
  downloadDriverApplicationPdf,
} from "../services/api";
import { downloadBlobFile } from "../utils/formatters";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

export const DriverApplyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useApp();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  const [fullName, setFullName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [cinNumber, setCinNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  const [avatarPreview, setAvatarPreview] = useState<string>("");
  const [cinPhotoPreview, setCinPhotoPreview] = useState<string>("");
  const [licensePhotoPreview, setLicensePhotoPreview] = useState<string>("");

  const vehicleType = "motorcycle" as const;
  const [vehicleBrand, setVehicleBrand] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [vehiclePhotoPreview, setVehiclePhotoPreview] = useState<string>("");
  const [regCardPreview, setRegCardPreview] = useState<string>("");

  const [emailVerified, setEmailVerified] = useState(false);
  const [triggerOtpAutoSend, setTriggerOtpAutoSend] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [applicationRef, setApplicationRef] = useState<string>("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [checkingExisting, setCheckingExisting] = useState(true);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [blockedByRestaurant, setBlockedByRestaurant] = useState(false);
  const [existingDriverStatus, setExistingDriverStatus] = useState<string | null>(null);
  const [existingDriverData, setExistingDriverData] = useState<any>(null);

  const submittingLockRef = useRef(false);

  useEffect(() => {
    if (!user.isLoggedIn) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`, { replace: true });
      return;
    }

    // Block immediately if user is already an approved driver or restaurant manager
    if (user.role === "driver") {
      setAlreadyApplied(true);
      setExistingDriverStatus("approved");
    } else if (user.role === "restaurant") {
      setBlockedByRestaurant(true);
    }

    if (user.name && !fullName) setFullName(user.name);
    if (user.phone && !phone) setPhone(user.phone);
    if (user.email && !email) setEmail(user.email);

    let mounted = true;

    if (user.id) {
      checkApplicationStatus(user.id)
        .then((res: any) => {
          if (!mounted) return;
          if (
            user.role === "restaurant" ||
            (res?.hasRestaurantApplication && res?.restaurantStatus !== "rejected")
          ) {
            setBlockedByRestaurant(true);
          }
          if (
            user.role === "driver" ||
            res?.hasDriverApplication ||
            res?.driverStatus === "approved" ||
            res?.driverStatus === "pending"
          ) {
            setAlreadyApplied(true);
            setExistingDriverStatus(
              user.role === "driver" ? "approved" : res.driverStatus || "pending"
            );
            setExistingDriverData(res.driverData || null);
            if (res.driverData?.reference) {
              setApplicationRef(res.driverData.reference);
            }
          }
        })
        .catch(() => {
          if (!mounted) return;
          if (user.role === "driver") {
            setAlreadyApplied(true);
            setExistingDriverStatus("approved");
          }
        })
        .finally(() => {
          if (mounted) setCheckingExisting(false);
        });
    } else {
      setCheckingExisting(false);
    }

    return () => {
      mounted = false;
    };
  }, [user.isLoggedIn, user.id, user.role, user.name, user.phone, user.email, navigate, location.pathname]);

  const verifyRealImageSignature = async (file: File): Promise<boolean> => {
    const buffer = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    return isPng || isJpg;
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validMimes = ["image/png", "image/jpeg"];
    const validExtensions = /\.(png|jpe?g)$/i;
    if (!validMimes.includes(file.type) || !validExtensions.test(file.name)) {
      setErrorMessage("Seules les images réelles au format PNG ou JPG/JPEG sont acceptées.");
      return;
    }

    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setErrorMessage("La taille maximale autorisée est de 1,5 Mo par image.");
      return;
    }

    const validSignature = await verifyRealImageSignature(file);
    if (!validSignature) {
      setErrorMessage("Fichier rejeté : signature binaire PNG/JPG invalide ou fichier corrompu.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        if (img.width < 100 || img.height < 100) {
          setErrorMessage("Résolution d'image trop faible (minimum 100x100 px).");
          return;
        }
        setter(result);
        setErrorMessage("");
      };
      img.onerror = () => {
        setErrorMessage("Fichier image invalide ou endommagé.");
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = (): boolean => {
    if (!fullName.trim() || fullName.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre nom complet.");
      return false;
    }
    if (phone.replace(/\D/g, "").length < 9) {
      setErrorMessage("Veuillez renseigner un numéro de téléphone marocain valide.");
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Veuillez renseigner une adresse e-mail valide.");
      return false;
    }
    if (!/^[A-Za-z]{1,2}\d{5,7}$/.test(cinNumber.trim())) {
      setErrorMessage("Veuillez saisir un numéro de CIN valide (ex: JC123456).");
      return false;
    }
    if (!licenseNumber.trim() || licenseNumber.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre numéro de permis de conduire.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!avatarPreview) {
      setErrorMessage("Veuillez téléverser votre photo de profil.");
      return false;
    }
    if (!cinPhotoPreview) {
      setErrorMessage("Veuillez téléverser la photo de votre CIN.");
      return false;
    }
    if (!licensePhotoPreview) {
      setErrorMessage("Veuillez téléverser la photo de votre permis de conduire.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const validateStep3 = (): boolean => {
    if (!vehicleBrand.trim() || vehicleBrand.trim().length < 2) {
      setErrorMessage("Veuillez renseigner la marque de la moto.");
      return false;
    }
    if (!vehicleModel.trim()) {
      setErrorMessage("Veuillez renseigner le modèle de la moto.");
      return false;
    }
    if (!licensePlate.trim() || licensePlate.trim().length < 3) {
      setErrorMessage("Veuillez renseigner la plaque d'immatriculation / matricule.");
      return false;
    }
    if (!vehiclePhotoPreview) {
      setErrorMessage("Veuillez téléverser la photo de votre moto.");
      return false;
    }
    if (!regCardPreview) {
      setErrorMessage("Veuillez téléverser la photo de la carte grise ou de l'assurance.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
    } else if (currentStep === 3 && validateStep3()) {
      setCurrentStep(4);
      if (!emailVerified) {
        setTriggerOtpAutoSend(true);
      }
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
      setErrorMessage("");
    }
  };

  const handleDownloadApplicationPdf = async (refOverride?: string, overrideData?: any) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);

    try {
      const refCode =
        refOverride || applicationRef || `DRV-${Date.now().toString().slice(-6)}`;

      const payloadName = overrideData?.full_name || fullName.trim();

      const blob = await downloadDriverApplicationPdf({
        reference: refCode,
        fullName: payloadName,
        phone: overrideData?.phone || phone.trim(),
        email: overrideData?.email || email.trim(),
        cinNumber: (overrideData?.cin_number || cinNumber).trim().toUpperCase(),
        licenseNumber: (overrideData?.license_number || licenseNumber).trim().toUpperCase(),
        vehicleBrand: (overrideData?.vehicle_brand || vehicleBrand).trim(),
        vehicleModel: (overrideData?.vehicle_model || vehicleModel).trim(),
        licensePlate: (overrideData?.license_plate || licensePlate).trim().toUpperCase()
      });

      downloadBlobFile(
        blob,
        `recepisse-coursier-${payloadName.toLowerCase().replace(/\s+/g, "-")}.pdf`
      );
    } catch {
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingLockRef.current || isSubmitting) return;

    if (user.role === "driver" || alreadyApplied) {
      setAlreadyApplied(true);
      setExistingDriverStatus(user.role === "driver" ? "approved" : existingDriverStatus || "pending");
      return;
    }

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

    submittingLockRef.current = true;
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const generatedRef = `DRV-${new Date().getFullYear()}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;

      const res: any = await apiApplyDriver({
        user_id: user.id,
        full_name: fullName.trim() || user.name,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        cin_number: cinNumber.trim().toUpperCase(),
        vehicle_type: vehicleType,
        vehicle_brand: vehicleBrand.trim(),
        vehicle_model: vehicleModel.trim(),
        license_plate: licensePlate.trim().toUpperCase(),
        license_number: licenseNumber.trim().toUpperCase(),
        avatar_path: avatarPreview,
        license_photo_path: licensePhotoPreview,
        cin_photo_path: cinPhotoPreview,
        vehicle_photo_path: vehiclePhotoPreview,
        registration_card_path: regCardPreview
      });

      if (res.success) {
        const finalRef = res?.data?.reference || generatedRef;
        setApplicationRef(finalRef);
        setIsSuccess(true);
        handleDownloadApplicationPdf(finalRef);
      } else {
        if (res.already_applied) {
          setAlreadyApplied(true);
          setExistingDriverStatus(res.status || "pending");
        }
        setErrorMessage(res.message || "Une erreur est survenue lors de l'envoi.");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Impossible de joindre le serveur. Réessayez.");
    } finally {
      submittingLockRef.current = false;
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
                  <span className="truncate">Fichier vérifié</span>
                </span>
                <span className="text-[11px] text-[#7A8194] font-semibold block mt-0.5">
                  PNG/JPG validé • Coffré privé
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
              PNG ou JPG uniquement • Max 1,5 Mo
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => handleFileUpload(e, onSet)}
            />
          </label>
        )}
      </div>
    );
  };

  if (checkingExisting) {
    return <Loader fullScreen message="Vérification de votre dossier coursier..." />;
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
        <nav className="flex items-center gap-2 text-xs font-bold text-[#7A8194]">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 hover:text-[#FF5A00] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Accueil</span>
          </Link>
          <span>/</span>
          <span className="text-[#0B1020] font-black">Devenir Coursier Partenaire</span>
        </nav>

        <section className="relative rounded-3xl overflow-hidden bg-[#0B1020] border border-[#0B1020]/10 shadow-sm min-h-[210px] sm:min-h-[240px] flex items-end">
          <img
            src="/images/banners/apply.png"
            alt="Devenir coursier Foodi Agadir"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/images/banners/joinus.png";
            }}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1020]/95 via-[#0B1020]/75 to-[#0B1020]/30" />

          <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5A00] text-white text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Flotte Coursiers Agadir</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              Roulez librement et gagnez avec Foodi
            </h1>
            <p className="text-xs sm:text-sm text-white/80 font-medium leading-relaxed">
              Rejoignez notre flotte de livreurs à moto à Agadir. Horaires flexibles, missions en
              temps réel et rémunération transparente sur chaque livraison.
            </p>
          </div>
        </section>

        {!alreadyApplied && !blockedByRestaurant && !isSuccess && (
          <div className="bg-white rounded-3xl p-3 sm:p-4 border border-[#0B1020]/8 shadow-2xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { step: 1, title: "Identité", sub: "Coordonnées, CIN & permis", icon: User },
                { step: 2, title: "Justificatifs", sub: "Photo, CIN & permis", icon: FileText },
                { step: 3, title: "Moto & Papiers", sub: "Matricule & carte grise", icon: ImageIcon },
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

        {blockedByRestaurant ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#0B1020]/8 text-center max-w-2xl mx-auto space-y-4 shadow-2xs">
            <div className="w-16 h-16 rounded-3xl mx-auto flex items-center justify-center bg-[#FFF3EA] text-[#FF5A00]">
              <AlertCircle className="w-9 h-9" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#0B1020]">
              Candidature coursier indisponible
            </h2>
            <p className="text-xs sm:text-sm text-[#7A8194] max-w-md mx-auto leading-relaxed">
              Une demande ou un compte restaurant est déjà actif ou en cours d'examen sur ce compte. Un même utilisateur ne peut pas cumuler un profil restaurant et un profil livreur.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              <Link
                to="/"
                className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2"
              >
                <span>Retour à l'accueil</span>
              </Link>
              <Link
                to="/devenir-partenaire"
                className="px-6 py-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black transition-colors"
              >
                Voir ma demande restaurant
              </Link>
            </div>
          </div>
        ) : alreadyApplied ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#0B1020]/8 text-center max-w-2xl mx-auto space-y-4 shadow-2xs">
            <div
              className={`w-16 h-16 rounded-3xl mx-auto flex items-center justify-center ${
                existingDriverStatus === "approved"
                  ? "bg-emerald-50 text-[#12A150]"
                  : existingDriverStatus === "rejected"
                  ? "bg-red-50 text-red-600"
                  : "bg-[#FFF3EA] text-[#FF5A00]"
              }`}
            >
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black text-[#0B1020]">
                {existingDriverStatus === "approved"
                  ? "Vous êtes déjà coursier partenaire Foodi"
                  : "Candidature coursier déjà enregistrée"}
              </h2>
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black border ${
                    existingDriverStatus === "approved"
                      ? "bg-emerald-50 text-[#12A150] border-emerald-200"
                      : existingDriverStatus === "rejected"
                      ? "bg-red-50 text-red-600 border-red-200"
                      : "bg-[#FFF3EA] text-[#FF5A00] border-[#FF5A00]/20"
                  }`}
                >
                  {existingDriverStatus === "approved"
                    ? "Statut : Candidature validée et active"
                    : existingDriverStatus === "rejected"
                    ? "Statut : Candidature non retenue"
                    : "Statut : En cours d'examen par l'administration"}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#7A8194] max-w-md mx-auto leading-relaxed">
              {existingDriverStatus === "approved"
                ? "Votre profil livreur est actif. Vous ne pouvez pas soumettre une nouvelle candidature."
                : "Une seule candidature coursier par compte et par numéro de téléphone est autorisée. Votre dossier est déjà enregistré."}
            </p>

            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              {existingDriverData && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadApplicationPdf(
                      applicationRef || existingDriverData.reference || "DRV-AGD",
                      existingDriverData
                    )
                  }
                  disabled={downloadingPdf}
                  className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {downloadingPdf
                      ? "Génération du récépissé..."
                      : "Télécharger le récépissé PDF"}
                  </span>
                </button>
              )}
              <Link
                to="/"
                className="px-6 py-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-[#0B1020] text-xs font-black transition-colors"
              >
                Retour à l'accueil
              </Link>
              {existingDriverStatus === "approved" && (
                <Link
                  to="/driver"
                  className="px-6 py-3 rounded-2xl bg-[#0B1020] text-white text-xs font-black transition-colors"
                >
                  Accéder à l'espace coursier
                </Link>
              )}
            </div>
          </div>
        ) : isSuccess ? (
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
              Merci <strong className="text-[#0B1020]">{fullName}</strong>. Votre candidature
              coursier a bien été enregistrée après vérification de{" "}
              <strong className="text-[#0B1020]">{email}</strong>. Vos pièces d'identité sont
              stockées dans un coffre privé sécurisé. Conservez votre récépissé officiel ci-dessous.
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

              {currentStep === 1 && (
                <div key="step-1" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <User className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 1 : Identité & Coordonnées</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Renseignez vos coordonnées personnelles, votre CIN et votre numéro de permis.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Nom et prénom *
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ex: Yassine El Amrani"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro de téléphone *
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+212 6 XX XX XX XX"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Adresse e-mail (vérifiée à l'étape 4) *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailVerified) {
                            setEmailVerified(false);
                            setTriggerOtpAutoSend(false);
                          }
                        }}
                        placeholder="yassine@gmail.com"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro CIN *
                      </label>
                      <input
                        type="text"
                        value={cinNumber}
                        onChange={(e) => setCinNumber(e.target.value.toUpperCase())}
                        placeholder="Ex: JC123456"
                        required
                        className={inputClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Numéro de permis de conduire *
                      </label>
                      <input
                        type="text"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                        placeholder="Ex: 12/345678"
                        required
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div key="step-2" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <FileText className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 2 : Photo de Profil & Pièces d'Identité</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Images PNG ou JPG uniquement (1,5 Mo max). Chaque fichier est contrôlé et ré-encodé sur le serveur.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#12A150] shrink-0" />
                    <span>
                      Sécurité anti-malware & stockage privé : vos documents sont purifiés puis isolés hors du dossier public.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {renderUploadBox(
                      "Photo de profil *",
                      "Importer la photo",
                      avatarPreview,
                      setAvatarPreview
                    )}

                    {renderUploadBox(
                      "Photo CIN *",
                      "Importer la CIN",
                      cinPhotoPreview,
                      setCinPhotoPreview
                    )}

                    {renderUploadBox(
                      "Permis de conduire *",
                      "Importer le permis",
                      licensePhotoPreview,
                      setLicensePhotoPreview
                    )}
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div key="step-3" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <Bike className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 3 : Moto & Documents du Véhicule</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Seules les motos sont acceptées pour les livraisons sur Agadir (PNG/JPG max 1,5 Mo).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Marque de la moto *
                      </label>
                      <input
                        type="text"
                        value={vehicleBrand}
                        onChange={(e) => setVehicleBrand(e.target.value)}
                        placeholder="Ex: Yamaha, Honda..."
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Modèle de la moto *
                      </label>
                      <input
                        type="text"
                        value={vehicleModel}
                        onChange={(e) => setVehicleModel(e.target.value)}
                        placeholder="Ex: Kisbee, SH, TMAX..."
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#0B1020] mb-1.5">
                        Plaque / Matricule *
                      </label>
                      <input
                        type="text"
                        value={licensePlate}
                        onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                        placeholder="Ex: 12345-A-33"
                        required
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {renderUploadBox(
                      "Photo de la moto *",
                      "Importer photo moto",
                      vehiclePhotoPreview,
                      setVehiclePhotoPreview
                    )}

                    {renderUploadBox(
                      "Carte Grise / Assurance *",
                      "Importer justificatif",
                      regCardPreview,
                      setRegCardPreview
                    )}
                  </div>
                </div>
              )}

              {currentStep === 4 && (
                <div key="step-4" className="space-y-5 apply-step-anim">
                  <div className="pb-4 border-b border-[#0B1020]/8">
                    <h2 className="text-base sm:text-lg font-black text-[#0B1020] flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#FF5A00]" />
                      <span>Étape 4 : Vérification E-mail & Récapitulatif</span>
                    </h2>
                    <p className="text-xs text-[#7A8194] mt-0.5">
                      Validez votre adresse e-mail via le code OTP avant le dépôt officiel.
                    </p>
                  </div>

                  <EmailOtpVerificationBox
                    userId={user.id}
                    name={fullName}
                    email={email}
                    type="driver_application"
                    verified={emailVerified}
                    onVerified={() => setEmailVerified(true)}
                    onError={setErrorMessage}
                    autoSendKey={triggerOtpAutoSend}
                  />

                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Candidat
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {fullName} ({cinNumber})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Téléphone
                      </span>
                      <span className="font-black text-[#0B1020]">{phone}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Permis de conduire
                      </span>
                      <span className="font-black text-[#0B1020]">{licenseNumber}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                        Moto & Matricule
                      </span>
                      <span className="font-black text-[#0B1020]">
                        {vehicleBrand} {vehicleModel} — {licensePlate}
                      </span>
                    </div>
                  </div>
                </div>
              )}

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
                        <span>Transmettre ma candidature</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>

            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
              <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                    Aperçu Badge Coursier
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFF3EA] text-[#FF5A00] text-[10px] font-black">
                    Étape {currentStep}/4
                  </span>
                </div>

                <div className="rounded-2xl overflow-hidden border border-[#0B1020]/8 bg-[#FAF8F5]">
                  <div className="h-24 bg-[#0B1020]/10 relative">
                    {vehiclePhotoPreview ? (
                      <img
                        src={vehiclePhotoPreview}
                        alt="Moto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] font-bold text-[#7A8194]">
                        Photo de votre moto
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 relative">
                    <div className="w-12 h-12 rounded-full bg-white border-2 border-white shadow-xs overflow-hidden -mt-9 mb-2 flex items-center justify-center">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Profil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-[#FF5A00]" />
                      )}
                    </div>
                    <h3 className="font-black text-sm text-[#0B1020] truncate">
                      {fullName.trim() || "Nom du coursier"}
                    </h3>
                    <p className="text-[11px] text-[#7A8194] font-semibold mt-0.5 flex items-center gap-1 truncate">
                      <Bike className="w-3 h-3 text-[#FF5A00] shrink-0" />
                      <span>
                        {vehicleBrand || vehicleModel
                          ? `${vehicleBrand} ${vehicleModel}`.trim()
                          : "Moto partenaire"}{" "}
                        {licensePlate ? `• ${licensePlate}` : ""}
                      </span>
                    </p>
                    <div className="mt-2.5 pt-2.5 border-t border-[#0B1020]/6 flex items-center justify-between text-[11px] font-bold text-[#7A8194]">
                      <span>Zone : Agadir</span>
                      <span>Permis : {licenseNumber || "—"}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 shadow-2xs space-y-3.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0B1020]">
                  Avantages flotte Foodi
                </h3>
                <ul className="space-y-2.5 text-xs text-[#3B4256] font-medium">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Liberté totale de connexion et suivi GPS en temps réel.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Justificatifs vérifiés et stockés dans un espace privé chiffré.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#12A150] shrink-0 mt-0.5" />
                    <span>Validation sous 24 à 48h après vérification de votre e-mail.</span>
                  </li>
                </ul>
                {phone && (
                  <div className="pt-2 border-t border-[#0B1020]/6 flex items-center gap-2 text-[11px] font-bold text-[#7A8194]">
                    <Phone className="w-3.5 h-3.5 text-[#FF5A00]" />
                    <span>Contact dossier : {phone}</span>
                  </div>
                )}
                {cinNumber && (
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#7A8194]">
                    <CreditCard className="w-3.5 h-3.5 text-[#FF5A00]" />
                    <span>CIN : {cinNumber}</span>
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

export default DriverApplyPage;