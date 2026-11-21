import React, { useState, useEffect } from "react";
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
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { HomeHeader } from "../components/HomeHeader";
import { Footer } from "../components/Footer";
import { apiApplyDriver, checkApplicationStatus } from "../services/api";

export const DriverApplyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useApp();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  const [fullName, setFullName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [cinNumber, setCinNumber] = useState("");

  const [licenseNumber, setLicenseNumber] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string>("");
  const [licensePhotoPreview, setLicensePhotoPreview] = useState<string>("");
  const [cinPhotoPreview, setCinPhotoPreview] = useState<string>("");

  const vehicleType = "motorcycle" as const;
  const [vehicleBrand, setVehicleBrand] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [vehiclePhotoPreview, setVehiclePhotoPreview] = useState<string>("");
  const [regCardPreview, setRegCardPreview] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [checkingExisting, setCheckingExisting] = useState(true);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [existingDriverStatus, setExistingDriverStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!user.isLoggedIn) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`, { replace: true });
      return;
    }

    if (user.id) {
      checkApplicationStatus(user.id)
        .then((res) => {
          if (res.hasDriverApplication) {
            setAlreadyApplied(true);
            setExistingDriverStatus(res.driverStatus);
          }
        })
        .finally(() => {
          setCheckingExisting(false);
        });
    } else {
      setCheckingExisting(false);
    }
  }, [user.isLoggedIn, user.id, navigate, location.pathname]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validMimes = ["image/png", "image/jpeg", "image/jpg"];
    const validExtensions = /\.(png|jpe?g)$/i;
    if (!validMimes.includes(file.type) || !validExtensions.test(file.name)) {
      setErrorMessage("Seules les photos au format PNG ou JPG/JPEG sont acceptées.");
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
    if (!fullName.trim() || fullName.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre nom complet.");
      return false;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      setErrorMessage("Veuillez renseigner un numéro de téléphone valide.");
      return false;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Veuillez renseigner une adresse e-mail valide.");
      return false;
    }
    if (!cinNumber.trim() || cinNumber.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre numéro de CIN.");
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
    if (!licenseNumber.trim() || licenseNumber.trim().length < 3) {
      setErrorMessage("Veuillez renseigner votre numéro de permis de conduire.");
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

  const isAllFilled = Boolean(
    fullName.trim() &&
      phone.trim() &&
      email.trim() &&
      cinNumber.trim() &&
      avatarPreview &&
      cinPhotoPreview &&
      licenseNumber.trim() &&
      licensePhotoPreview &&
      vehicleBrand.trim() &&
      vehicleModel.trim() &&
      licensePlate.trim() &&
      vehiclePhotoPreview &&
      regCardPreview
  );

  const handleNext = () => {
    if (currentStep === 1) {
      if (validateStep1()) {
        setCurrentStep(2);
      }
    } else if (currentStep === 2) {
      if (validateStep2()) {
        setCurrentStep(3);
      }
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3);
      setErrorMessage("");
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

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const res = await apiApplyDriver({
        user_id: user.id,
        full_name: fullName.trim() || user.name,
        email: email.trim() || user.email,
        phone: phone.trim() || user.phone,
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
    preview: string,
    onSet: (val: string) => void,
    placeholder: string
  ) => {
    return (
      <div className="apply-form-group">
        <label className="apply-label">{label}</label>
        {preview ? (
          <div className="apply-upload-preview">
            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
              <img
                src={preview}
                alt="Aperçu"
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "12px",
                  objectFit: "cover"
                }}
              />
              <div style={{ minWidth: 0 }}>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#0B1020",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <Check size={14} color="#10B981" /> Photo prête
                </span>
                <span style={{ fontSize: "11px", color: "#7A8194" }}>
                  Format image validé
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSet("")}
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "10px",
                background: "#FFFFFF",
                color: "#EF4444",
                border: "1px solid rgba(11,16,32,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer"
              }}
              title="Supprimer"
            >
              <X size={15} />
            </button>
          </div>
        ) : (
          <label className="apply-upload-dropzone">
            <UploadCloud size={24} color="#FF5A00" style={{ marginBottom: "6px" }} />
            <span style={{ fontSize: "12px", fontWeight: 800, color: "#0B1020" }}>
              {placeholder}
            </span>
            <span style={{ fontSize: "11px", color: "#7A8194", marginTop: "2px" }}>
              PNG, JPG ou JPEG (max 5 Mo)
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              style={{ display: "none" }}
              onChange={(e) => handleFileUpload(e, onSet)}
            />
          </label>
        )}
      </div>
    );
  };

  return (
    <div className="apply-page-root">
      <div>
        <HomeHeader showBackButton />

        <main className="apply-main-full">
          <div className="apply-breadcrumb">
            <Link to="/">
              <ArrowLeft size={14} /> Accueil
            </Link>
            <span>/</span>
            <span style={{ color: "#0B1020" }}>Devenir Coursier Partenaire</span>
          </div>

          <div className="apply-banner">
            <img
              src="/images/banners/apply.png"
              alt="Devenir coursier Foodi Agadir"
              className="apply-banner-img"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/images/banners/joinus.png";
              }}
            />
            <div className="apply-banner-overlay" />

            <div className="apply-banner-content">
              <span className="apply-badge">
                <Bike size={13} /> Flotte Agadir
              </span>
              <h1 className="apply-banner-title">
                Devenez coursier partenaire Foodi
              </h1>
              <p className="apply-banner-subtitle">
                Remplissez les 3 étapes pour rejoindre notre flotte à Agadir. Horaires libres,
                gains attractifs et assistance continue.
              </p>
            </div>
          </div>

          <div className="apply-stepper-bar">
            {[
              { step: 1, title: "1. Infos Générales", icon: User },
              { step: 2, title: "2. Profil & Permis", icon: FileText },
              { step: 3, title: "3. Moto & Documents", icon: Bike }
            ].map((s) => {
              const isActive = currentStep === s.step;
              const isDone = currentStep > s.step;
              return (
                <div
                  key={s.step}
                  className={`apply-step-node ${
                    isActive ? "active" : isDone ? "completed" : ""
                  }`}
                >
                  <div className="apply-step-number">
                    {isDone ? <Check size={14} /> : s.step}
                  </div>
                  <span
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis"
                    }}
                  >
                    {s.title}
                  </span>
                </div>
              );
            })}
          </div>

          {checkingExisting ? (
            <div
              className="apply-success-box"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}
            >
              <Loader2 size={32} className="animate-spin" color="#FF5A00" />
              <p style={{ fontSize: "13px", color: "#7A8194", margin: 0 }}>
                Vérification de votre dossier coursier...
              </p>
            </div>
          ) : alreadyApplied ? (
            <div className="apply-success-box">
              <div
                className="apply-success-icon"
                style={{
                  backgroundColor:
                    existingDriverStatus === "approved"
                      ? "#ECFDF5"
                      : existingDriverStatus === "rejected"
                      ? "#FEF2F2"
                      : "#FFF3EA",
                  color:
                    existingDriverStatus === "approved"
                      ? "#10B981"
                      : existingDriverStatus === "rejected"
                      ? "#EF4444"
                      : "#FF5A00"
                }}
              >
                <CheckCircle2 size={40} />
              </div>
              <h2
                style={{
                  fontSize: "24px",
                  fontWeight: 900,
                  color: "#0B1020",
                  margin: "0 0 8px 0"
                }}
              >
                Candidature coursier déjà enregistrée
              </h2>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  backgroundColor:
                    existingDriverStatus === "approved"
                      ? "#ECFDF5"
                      : existingDriverStatus === "rejected"
                      ? "#FEF2F2"
                      : "#FFF3EA",
                  color:
                    existingDriverStatus === "approved"
                      ? "#059669"
                      : existingDriverStatus === "rejected"
                      ? "#DC2626"
                      : "#D97706",
                  padding: "6px 14px",
                  borderRadius: "9999px",
                  fontSize: "12px",
                  fontWeight: 800,
                  marginBottom: "16px",
                  border: `1px solid ${
                    existingDriverStatus === "approved"
                      ? "#A7F3D0"
                      : existingDriverStatus === "rejected"
                      ? "#FECACA"
                      : "#FED7AA"
                  }`
                }}
              >
                <span>
                  {existingDriverStatus === "approved"
                    ? "Statut : Candidature validée et active"
                    : existingDriverStatus === "rejected"
                    ? "Statut : Candidature non retenue"
                    : "Statut : En cours d'examen par l'administration"}
                </span>
              </div>
              <p
                style={{
                  fontSize: "13px",
                  color: "#7A8194",
                  maxWidth: "520px",
                  margin: "0 auto 24px auto",
                  lineHeight: 1.6
                }}
              >
                Une seule demande de coursier par compte est autorisée (même en cas de refus).
                Votre dossier a déjà été enregistré pour ce profil.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <Link to="/" className="apply-btn-submit" style={{ textDecoration: "none" }}>
                  Retour à l'accueil
                </Link>
                {existingDriverStatus === "approved" && (
                  <Link
                    to="/driver"
                    className="apply-btn-prev"
                    style={{ textDecoration: "none" }}
                  >
                    Espace coursier
                  </Link>
                )}
              </div>
            </div>
          ) : isSuccess ? (
            <div className="apply-success-box">
              <div className="apply-success-icon">
                <CheckCircle2 size={40} />
              </div>
              <h2
                style={{
                  fontSize: "24px",
                  fontWeight: 900,
                  color: "#0B1020",
                  margin: "0 0 8px 0"
                }}
              >
                Dossier en cours d'examen
              </h2>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  backgroundColor: "#FFF3EA",
                  color: "#FF5A00",
                  padding: "6px 14px",
                  borderRadius: "9999px",
                  fontSize: "12px",
                  fontWeight: 800,
                  marginBottom: "16px"
                }}
              >
                <span>Statut : En attente d'approbation administrateur</span>
              </div>
              <p
                style={{
                  fontSize: "13px",
                  color: "#7A8194",
                  maxWidth: "520px",
                  margin: "0 auto 24px auto",
                  lineHeight: 1.6
                }}
              >
                Merci <strong style={{ color: "#0B1020" }}>{fullName || user.name}</strong>.
                Votre dossier a été transmis à l'équipe d'administration Foodi Agadir. Il sera
                examiné sous 24 à 48 heures. Dès que l'administrateur aura validé votre
                candidature, votre compte sera promu coursier et votre prochaine connexion vous
                redirigera directement vers votre espace livreur.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <Link to="/" className="apply-btn-submit" style={{ textDecoration: "none" }}>
                  Retour à l'accueil
                </Link>
                <Link
                  to="/orders"
                  className="apply-btn-prev"
                  style={{ textDecoration: "none" }}
                >
                  Mes commandes
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="apply-form-box">
              {errorMessage && (
                <div className="apply-error-banner">
                  <AlertCircle size={18} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {currentStep === 1 && (
                <div>
                  <div className="apply-section-header">
                    <h2 className="apply-section-title">
                      <User color="#FF5A00" size={20} />
                      Étape 1 : Informations Générales
                    </h2>
                    <p className="apply-section-desc">
                      Renseignez vos coordonnées de contact et informations personnelles
                      obligatoires.
                    </p>
                  </div>

                  <div className="apply-grid-2">
                    <div className="apply-form-group">
                      <label className="apply-label">Nom et prénom *</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ex: Yassine El Amrani"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Numéro de téléphone *</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Ex: 06 12 34 56 78"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Adresse Email *</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Ex: yassine@gmail.com"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Numéro CIN *</label>
                      <input
                        type="text"
                        value={cinNumber}
                        onChange={(e) => setCinNumber(e.target.value)}
                        placeholder="Ex: JC123456"
                        required
                        className="apply-input"
                        style={{ textTransform: "uppercase" }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div>
                  <div className="apply-section-header">
                    <h2 className="apply-section-title">
                      <FileText color="#FF5A00" size={20} />
                      Étape 2 : Profil & Pièces d'identité
                    </h2>
                    <p className="apply-section-desc">
                      Téléchargez votre photo de profil ainsi que vos pièces justificatives
                      obligatoires.
                    </p>
                  </div>

                  <div className="apply-grid-2">
                    {renderUploadBox(
                      "Photo de profil (visage net) *",
                      avatarPreview,
                      setAvatarPreview,
                      "Cliquer pour téléverser votre photo de profil"
                    )}

                    {renderUploadBox(
                      "Photo CIN (Recto / Verso) *",
                      cinPhotoPreview,
                      setCinPhotoPreview,
                      "Cliquer pour téléverser votre carte CIN"
                    )}

                    <div className="apply-form-group apply-col-full">
                      <label className="apply-label">Numéro de permis de conduire *</label>
                      <input
                        type="text"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder="Ex: 12/345678"
                        required
                        className="apply-input"
                        style={{ textTransform: "uppercase" }}
                      />
                    </div>

                    <div className="apply-col-full">
                      {renderUploadBox(
                        "Photo du permis de conduire *",
                        licensePhotoPreview,
                        setLicensePhotoPreview,
                        "Cliquer pour téléverser votre permis de conduire"
                      )}
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  <div className="apply-section-header">
                    <h2 className="apply-section-title">
                      <Bike color="#FF5A00" size={20} />
                      Étape 3 : Moto & Documents
                    </h2>
                    <p className="apply-section-desc">
                      Seules les motos sont acceptées. Renseignez les détails et téléversez les
                      photos obligatoires.
                    </p>
                  </div>

                  <div className="apply-form-group" style={{ marginBottom: "16px" }}>
                    <label className="apply-label">Type de véhicule accepté *</label>
                    <div style={{ maxWidth: "340px" }}>
                      <div
                        className="apply-vehicle-option selected"
                        style={{
                          cursor: "default",
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "flex-start",
                          gap: "14px",
                          padding: "14px 20px"
                        }}
                      >
                        <span style={{ fontSize: "28px" }}>🏍️</span>
                        <div style={{ textAlign: "left" }}>
                          <span
                            style={{
                              fontSize: "14px",
                              fontWeight: 900,
                              color: "#FF5A00",
                              display: "block"
                            }}
                          >
                            Moto
                          </span>
                          <span style={{ fontSize: "11px", color: "#7A8194" }}>
                            Seul véhicule accepté pour les livraisons
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="apply-grid-3">
                    <div className="apply-form-group">
                      <label className="apply-label">Marque de la moto *</label>
                      <input
                        type="text"
                        value={vehicleBrand}
                        onChange={(e) => setVehicleBrand(e.target.value)}
                        placeholder="Ex: Yamaha, Honda, Peugeot..."
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Modèle de la moto *</label>
                      <input
                        type="text"
                        value={vehicleModel}
                        onChange={(e) => setVehicleModel(e.target.value)}
                        placeholder="Ex: Kisbee, Jog, SH, TMAX..."
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Plaque / Matricule *</label>
                      <input
                        type="text"
                        value={licensePlate}
                        onChange={(e) => setLicensePlate(e.target.value)}
                        placeholder="Ex: 12345-A-33"
                        required
                        className="apply-input"
                        style={{ textTransform: "uppercase" }}
                      />
                    </div>
                  </div>

                  <div className="apply-grid-2" style={{ marginTop: "16px" }}>
                    {renderUploadBox(
                      "Photo de votre moto *",
                      vehiclePhotoPreview,
                      setVehiclePhotoPreview,
                      "Cliquer pour téléverser la photo de votre moto"
                    )}

                    {renderUploadBox(
                      "Photo Carte Grise ou Assurance *",
                      regCardPreview,
                      setRegCardPreview,
                      "Cliquer pour téléverser la carte grise / assurance"
                    )}
                  </div>
                </div>
              )}

              <div className="apply-nav-bar">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="apply-btn-prev"
                  >
                    <ArrowLeft size={15} />
                    <span>Précédent</span>
                  </button>
                ) : (
                  <div />
                )}

                {currentStep < 3 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="apply-btn-next"
                  >
                    <span>Étape suivante</span>
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting || !isAllFilled}
                    className="apply-btn-submit"
                    style={{
                      opacity: isAllFilled ? 1 : 0.65,
                      cursor: isAllFilled ? "pointer" : "not-allowed"
                    }}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Envoi en cours...</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>Envoyer ma candidature</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
};

export default DriverApplyPage;