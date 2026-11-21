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
  Image as ImageIcon
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { HomeHeader } from "../components/HomeHeader";
import { Footer } from "../components/Footer";
import { Loader } from "../components/Loader";
import {
  apiApplyRestaurant,
  checkApplicationStatus,
  fetchHomeData
} from "../services/api";

export const RestaurantApplyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useApp();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  const [neighborhoodOptions, setNeighborhoodOptions] = useState<string[]>([]);
  const [cuisineOptions, setCuisineOptions] = useState<string[]>([]);

  const [restaurantName, setRestaurantName] = useState("");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [description, setDescription] = useState("");

  const [managerName, setManagerName] = useState(user.name || "");
  const [managerPhone, setManagerPhone] = useState(user.phone || "");
  const [rcNumber, setRcNumber] = useState("");
  const [iceNumber, setIceNumber] = useState("");

  const [logoPreview, setLogoPreview] = useState<string>("");
  const [facadePreview, setFacadePreview] = useState<string>("");
  const [menuPreview, setMenuPreview] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [checkingExisting, setCheckingExisting] = useState(true);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [existingRestaurantStatus, setExistingRestaurantStatus] = useState<string | null>(null);
  const [existingRestaurantData, setExistingRestaurantData] = useState<any>(null);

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
      fetchHomeData().catch(() => null)
    ])
      .then(([statusRes, homeData]) => {
        if (!mounted) return;

        if (statusRes?.hasRestaurantApplication) {
          setAlreadyApplied(true);
          setExistingRestaurantStatus(statusRes.restaurantStatus);
          setExistingRestaurantData(statusRes.restaurantData);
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
    if (!restaurantName.trim() || restaurantName.trim().length < 2) {
      setErrorMessage("Veuillez renseigner le nom de votre établissement.");
      return false;
    }
    if (!cuisine.trim()) {
      setErrorMessage("Veuillez sélectionner ou saisir le type de cuisine.");
      return false;
    }
    if (!neighborhood.trim()) {
      setErrorMessage("Veuillez sélectionner ou saisir le quartier.");
      return false;
    }
    if (!address.trim() || address.trim().length < 5) {
      setErrorMessage("Veuillez renseigner l'adresse complète du restaurant.");
      return false;
    }
    if (!phone.trim() || phone.replace(/\D/g, "").length < 8) {
      setErrorMessage("Veuillez renseigner un numéro de téléphone de contact valide.");
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Veuillez renseigner une adresse email valide.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!managerName.trim() || managerName.trim().length < 3) {
      setErrorMessage("Veuillez renseigner le nom du gérant ou responsable.");
      return false;
    }
    if (!managerPhone.trim() || managerPhone.replace(/\D/g, "").length < 8) {
      setErrorMessage("Veuillez renseigner le numéro de portable du responsable.");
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
      setErrorMessage("Veuillez téléverser une photo ou extrait de votre menu.");
      return false;
    }
    setErrorMessage("");
    return true;
  };

  const isAllFilled = Boolean(
    restaurantName.trim() &&
      cuisine.trim() &&
      neighborhood.trim() &&
      address.trim() &&
      phone.trim() &&
      email.trim() &&
      managerName.trim() &&
      managerPhone.trim() &&
      rcNumber.trim() &&
      iceNumber.trim() &&
      logoPreview &&
      facadePreview &&
      menuPreview
  );

  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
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
      const res = await apiApplyRestaurant({
        user_id: user.id,
        name: restaurantName.trim(),
        manager_name: managerName.trim(),
        phone_number: (phone || managerPhone).trim(),
        email: email.trim(),
        address: address.trim(),
        neighborhood: neighborhood.trim(),
        cuisine: cuisine.trim(),
        rc_number: rcNumber.trim(),
        ice_number: iceNumber.replace(/\s+/g, ""),
        description: description.trim() || undefined,
        logo_path: logoPreview,
        cover_image_path: facadePreview,
        menu_image_path: menuPreview
      } as any);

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
                style={{ width: "54px", height: "54px", borderRadius: "12px", objectFit: "cover" }}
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
                  <Check size={14} color="#10B981" /> Image prête
                </span>
                <span style={{ fontSize: "11px", color: "#7A8194" }}>Format validé</span>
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
              PNG, JPG ou WEBP (max 5 Mo)
            </span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              style={{ display: "none" }}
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
            <span style={{ color: "#0B1020" }}>Espace Restaurateur Partenaire</span>
          </div>

          <div className="apply-banner">
            <img
              src="/images/banners/rest.png"
              alt="Partenariat restaurant Foodi"
              className="apply-banner-img"
            />
            <div className="apply-banner-overlay" />

            <div className="apply-banner-content">
              <span className="apply-badge">
                <Store size={13} /> Partenariat Agadir
              </span>
              <h1 className="apply-banner-title">Boostez vos ventes avec Foodi</h1>
              <p className="apply-banner-subtitle">
                Rejoignez le réseau des meilleurs restaurants d'Agadir. Visibilité maximale, gestion simplifiée de vos commandes et livreurs dédiés.
              </p>
            </div>
          </div>

          {!alreadyApplied && !isSuccess && (
            <div className="apply-stepper-bar">
              {[
                { step: 1, title: "1. Établissement", icon: Store },
                { step: 2, title: "2. Responsable & Légal", icon: FileText },
                { step: 3, title: "3. Photos & Menu", icon: ImageIcon }
              ].map((s) => {
                const isActive = currentStep === s.step;
                const isDone = currentStep > s.step;
                return (
                  <div
                    key={s.step}
                    className={`apply-step-node ${isActive ? "active" : isDone ? "completed" : ""}`}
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
          )}

          {alreadyApplied ? (
            <div className="apply-success-box">
              <div
                className="apply-success-icon"
                style={{
                  backgroundColor:
                    existingRestaurantStatus === "approved"
                      ? "#ECFDF5"
                      : existingRestaurantStatus === "rejected"
                      ? "#FEF2F2"
                      : "#FFF3EA",
                  color:
                    existingRestaurantStatus === "approved"
                      ? "#10B981"
                      : existingRestaurantStatus === "rejected"
                      ? "#EF4444"
                      : "#FF5A00"
                }}
              >
                <CheckCircle2 size={40} />
              </div>
              <h2 style={{ fontSize: "24px", fontWeight: 900, color: "#0B1020", margin: "0 0 8px 0" }}>
                Demande de restaurant déjà enregistrée
              </h2>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  backgroundColor:
                    existingRestaurantStatus === "approved"
                      ? "#ECFDF5"
                      : existingRestaurantStatus === "rejected"
                      ? "#FEF2F2"
                      : "#FFF3EA",
                  color:
                    existingRestaurantStatus === "approved"
                      ? "#059669"
                      : existingRestaurantStatus === "rejected"
                      ? "#DC2626"
                      : "#D97706",
                  padding: "6px 14px",
                  borderRadius: "9999px",
                  fontSize: "12px",
                  fontWeight: 800,
                  marginBottom: "16px",
                  border: `1px solid ${
                    existingRestaurantStatus === "approved"
                      ? "#A7F3D0"
                      : existingRestaurantStatus === "rejected"
                      ? "#FECACA"
                      : "#FED7AA"
                  }`
                }}
              >
                <span>
                  {existingRestaurantStatus === "approved"
                    ? "Statut : Restaurant validé et actif"
                    : existingRestaurantStatus === "rejected"
                    ? "Statut : Demande non retenue"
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
                Une seule demande de restaurant par compte est autorisée. Votre dossier{" "}
                {existingRestaurantData?.name ? (
                  <>
                    pour <strong style={{ color: "#0B1020" }}>{existingRestaurantData.name}</strong>
                  </>
                ) : null}{" "}
                a déjà été enregistré pour ce profil.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <Link to="/" className="apply-btn-submit" style={{ textDecoration: "none" }}>
                  Retour à l'accueil
                </Link>
                {existingRestaurantStatus === "approved" && (
                  <Link
                    to="/restaurant-dashboard"
                    className="apply-btn-prev"
                    style={{ textDecoration: "none" }}
                  >
                    Espace restaurant
                  </Link>
                )}
              </div>
            </div>
          ) : isSuccess ? (
            <div className="apply-success-box">
              <div className="apply-success-icon">
                <CheckCircle2 size={40} />
              </div>
              <h2 style={{ fontSize: "24px", fontWeight: 900, color: "#0B1020", margin: "0 0 8px 0" }}>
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
                Merci <strong style={{ color: "#0B1020" }}>{managerName}</strong>. Votre dossier
                pour <strong style={{ color: "#0B1020" }}>{restaurantName}</strong> a été transmis à
                l'administration. Votre établissement ne sera visible sur la plateforme qu'après
                validation officielle.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <Link to="/" className="apply-btn-submit" style={{ textDecoration: "none" }}>
                  Retour à l'accueil
                </Link>
                <Link
                  to="/restaurants"
                  className="apply-btn-prev"
                  style={{ textDecoration: "none" }}
                >
                  Explorer les restaurants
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
                      <Store color="#FF5A00" size={20} />
                      Étape 1 : Coordonnées du Restaurant
                    </h2>
                    <p className="apply-section-desc">
                      Renseignez les détails d'identification obligatoires de votre établissement.
                    </p>
                  </div>

                  <div className="apply-grid-2">
                    <div className="apply-form-group">
                      <label className="apply-label">Nom de l'établissement *</label>
                      <input
                        type="text"
                        value={restaurantName}
                        onChange={(e) => setRestaurantName(e.target.value)}
                        placeholder="Nom de votre restaurant"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Type de cuisine principale *</label>
                      {cuisineOptions.length > 0 ? (
                        <select
                          value={cuisine}
                          onChange={(e) => setCuisine(e.target.value)}
                          className="apply-select"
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
                          className="apply-input"
                        />
                      )}
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Quartier à Agadir *</label>
                      {neighborhoodOptions.length > 0 ? (
                        <select
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          className="apply-select"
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
                          className="apply-input"
                        />
                      )}
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Adresse complète *</label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Numéro, rue, avenue..."
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Téléphone du restaurant *</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+212 5 XX XX XX XX"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Email professionnel *</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="contact@votre-restaurant.ma"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group apply-col-full">
                      <label className="apply-label">Description courte ou spécialités</label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Présentez brièvement vos plats signatures, votre univers..."
                        className="apply-textarea"
                        style={{ resize: "none" }}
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
                      Étape 2 : Responsable & Informations Juridiques
                    </h2>
                    <p className="apply-section-desc">
                      Informations obligatoires sur le gérant et données administratives de l'établissement.
                    </p>
                  </div>

                  <div className="apply-grid-2">
                    <div className="apply-form-group">
                      <label className="apply-label">Nom complet du gérant *</label>
                      <input
                        type="text"
                        value={managerName}
                        onChange={(e) => setManagerName(e.target.value)}
                        placeholder="Nom et prénom du gérant"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Téléphone portable direct *</label>
                      <input
                        type="tel"
                        value={managerPhone}
                        onChange={(e) => setManagerPhone(e.target.value)}
                        placeholder="+212 6 XX XX XX XX"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Numéro RC (Registre du Commerce) *</label>
                      <input
                        type="text"
                        value={rcNumber}
                        onChange={(e) => setRcNumber(e.target.value)}
                        placeholder="Numéro RC"
                        required
                        className="apply-input"
                      />
                    </div>

                    <div className="apply-form-group">
                      <label className="apply-label">Numéro ICE (15 chiffres) *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={15}
                        value={iceNumber}
                        onChange={(e) => setIceNumber(e.target.value.replace(/\D/g, ""))}
                        placeholder="15 chiffres"
                        required
                        className="apply-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  <div className="apply-section-header">
                    <h2 className="apply-section-title">
                      <ImageIcon color="#FF5A00" size={20} />
                      Étape 3 : Visuels & Menu du Restaurant
                    </h2>
                    <p className="apply-section-desc">
                      Téléversez votre logo, photos d'ambiance et carte pour préparer la vitrine de votre restaurant.
                    </p>
                  </div>

                  <div className="apply-grid-3">
                    {renderUploadBox(
                      "Logo du restaurant *",
                      logoPreview,
                      setLogoPreview,
                      "Cliquer pour téléverser votre logo officiel"
                    )}

                    {renderUploadBox(
                      "Photo de façade / salle *",
                      facadePreview,
                      setFacadePreview,
                      "Cliquer pour téléverser la photo de devanture"
                    )}

                    {renderUploadBox(
                      "Photo de votre menu *",
                      menuPreview,
                      setMenuPreview,
                      "Cliquer pour téléverser votre carte des menus"
                    )}
                  </div>
                </div>
              )}

              <div className="apply-nav-bar">
                {currentStep > 1 ? (
                  <button type="button" onClick={handlePrev} className="apply-btn-prev">
                    <ArrowLeft size={15} />
                    <span>Précédent</span>
                  </button>
                ) : (
                  <div />
                )}

                {currentStep < 3 ? (
                  <button type="button" onClick={handleNext} className="apply-btn-next">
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
                        <span>Transmettre mon dossier</span>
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

export default RestaurantApplyPage;