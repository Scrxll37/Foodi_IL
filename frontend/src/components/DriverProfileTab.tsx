import React, { useState } from "react";
import { CheckCircle2, Mail, Phone, Lock, KeyRound, Edit3, X, Eye, EyeOff } from "lucide-react";
import { apiFetch } from "../services/api";
import { formatDriverRating } from "../utils/routing";

interface DriverProfileTabProps {
  driverFirstName: string;
  driverLastName: string;
  driverPhone: string;
  driverEmail: string;
  vehBrand: string;
  vehModel: string;
  vehEngine: string;
  vehPlate: string;
  cinNumber: string;
  licenseNumber: string;
  rating?: number | null;
  accountStatus?: string;
  emailSuccessToast: string;
  onOpenEmailModal: () => void;
  onOpenPhoneModal?: () => void;
  onSuccessSound: () => void;
}

export const DriverProfileTab: React.FC<DriverProfileTabProps> = ({
  driverFirstName,
  driverLastName,
  driverPhone,
  driverEmail,
  vehBrand,
  vehModel,
  vehEngine,
  vehPlate,
  cinNumber,
  licenseNumber,
  rating,
  accountStatus,
  emailSuccessToast,
  onOpenEmailModal,
  onOpenPhoneModal,
  onSuccessSound
}) => {
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccessToast, setPasswordSuccessToast] = useState("");

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    if (!currentPassword) return setPasswordError("Veuillez saisir votre mot de passe actuel.");
    if (newPassword.length < 6)
      return setPasswordError("Le nouveau mot de passe doit comporter au moins 6 caractères.");
    if (newPassword !== confirmPassword)
      return setPasswordError("Les deux nouveaux mots de passe ne correspondent pas.");

    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ email: driverEmail, currentPassword, newPassword })
      });
    } catch {}

    setPasswordSuccessToast("Mot de passe mis à jour avec succès !");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setIsPasswordModalOpen(false);
    onSuccessSound();
    setTimeout(() => setPasswordSuccessToast(""), 4500);
  };

  return (
    <main className="glovo-subpage-scroll">
      <div className="driver-home-wrapper">
        {emailSuccessToast && (
          <div className="driver-toast-banner">
            <CheckCircle2 size={20} color="#00A082" />
            <span>{emailSuccessToast}</span>
          </div>
        )}

        {passwordSuccessToast && (
          <div className="driver-toast-banner">
            <CheckCircle2 size={20} color="#00A082" />
            <span>{passwordSuccessToast}</span>
          </div>
        )}

        <div className="driver-control-card" style={{ gap: 20 }}>
          <div className="driver-profile-header-row">
            <div className="driver-profile-user-info">
              <div className="driver-profile-large-avatar">
                {driverFirstName.slice(0, 1).toUpperCase()}
                {driverLastName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="driver-profile-title-line">
                  <h3 style={{ fontSize: 19, fontWeight: 900 }}>
                    {driverFirstName} {driverLastName}
                  </h3>
                  <span className="driver-verified-chip">Coursier Vérifié Foodi</span>
                </div>
                <p style={{ fontSize: 13, color: "#7A8194", marginTop: 2 }}>
                  {driverPhone || "Téléphone non renseigné"}
                  {vehBrand || vehModel ? ` • ${vehBrand} ${vehModel}`.trim() : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="driver-profile-grid-security">
            <div className="glovo-profile-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="glovo-icon-sq orange">
                    <Phone size={18} />
                  </div>
                  <div>
                    <span className="glovo-field-lbl">Numéro de téléphone</span>
                    <div className="glovo-field-val">{driverPhone || "Non renseigné"}</div>
                  </div>
                </div>
                {onOpenPhoneModal && (
                  <button type="button" onClick={onOpenPhoneModal} className="driver-btn-edit-sm">
                    <Edit3 size={14} />
                    <span>Modifier</span>
                  </button>
                )}
              </div>
            </div>

            <div className="glovo-profile-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="glovo-icon-sq orange">
                    <Mail size={18} />
                  </div>
                  <div>
                    <span className="glovo-field-lbl">Adresse e-mail</span>
                    <div className="glovo-field-val">{driverEmail || "Non renseigné"}</div>
                  </div>
                </div>
                <button type="button" onClick={onOpenEmailModal} className="driver-btn-edit-sm">
                  <Edit3 size={14} />
                  <span>Modifier</span>
                </button>
              </div>
            </div>

            <div className="glovo-profile-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="glovo-icon-sq slate">
                    <Lock size={18} />
                  </div>
                  <div>
                    <span className="glovo-field-lbl">Mot de passe</span>
                    <div className="glovo-field-val">••••••••••••</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPasswordModalOpen(true);
                    setPasswordError("");
                  }}
                  className="driver-btn-edit-sm"
                >
                  <KeyRound size={14} />
                  <span>Changer</span>
                </button>
              </div>
            </div>
          </div>

          <div className="driver-profile-grid-docs">
            <div className="glovo-doc-tile">
              <span className="glovo-field-lbl">Véhicule</span>
              <strong>{`${vehBrand} ${vehModel} (${vehEngine})`.trim()}</strong>
              <small>Plaque : {vehPlate || "Non renseignée"}</small>
            </div>

            <div className="glovo-doc-tile">
              <span className="glovo-field-lbl">Identité & Permis</span>
              <strong>CNIE : {cinNumber}</strong>
              <small>Permis : {licenseNumber}</small>
            </div>

            <div className="glovo-doc-tile">
              <span className="glovo-field-lbl">Évaluation</span>
              <strong>{formatDriverRating(rating, 2, "—")}</strong>
              <small>Statut : {accountStatus || "Actif"}</small>
            </div>
          </div>
        </div>
      </div>

      {isPasswordModalOpen && (
        <div className="driver-modal-overlay">
          <div className="driver-order-details-card">
            <div className="driver-order-details-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <KeyRound size={18} color="#FF5A00" />
                <span className="driver-order-id-badge">Modifier le mot de passe</span>
              </div>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="driver-modal-close-btn"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 800, display: "block", marginBottom: 6 }}>
                  Mot de passe actuel
                </label>
                <div className="driver-input-wrap">
                  <input
                    type={showCurrentPass ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="driver-input-box"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="driver-input-toggle-btn"
                  >
                    {showCurrentPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 800, display: "block", marginBottom: 6 }}>
                  Nouveau mot de passe
                </label>
                <div className="driver-input-wrap">
                  <input
                    type={showNewPass ? "text" : "password"}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="driver-input-box"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="driver-input-toggle-btn"
                  >
                    {showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 800, display: "block", marginBottom: 6 }}>
                  Confirmer le nouveau mot de passe
                </label>
                <div className="driver-input-wrap">
                  <input
                    type={showConfirmPass ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="driver-input-box"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="driver-input-toggle-btn"
                  >
                    {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {passwordError && (
                <div style={{ color: "#DC2626", fontSize: 12, fontWeight: 700 }}>{passwordError}</div>
              )}

              <button type="submit" className="glovo-primary-cta-btn">
                Enregistrer
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};