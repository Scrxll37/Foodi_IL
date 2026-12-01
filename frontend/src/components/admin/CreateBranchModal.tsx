import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Store,
  User,
  X
} from "lucide-react";

import { CreateBranchPayload } from "../../types/adminTypes";
import {
  AGADIR_BOUNDS,
  clampToAgadir,
  detectNeighborhoodFromCoords,
} from "../../utils/agadir";
import { parseHoursRange } from "../../utils/formatters";
import { AgadirMapPicker } from "../AgadirMapPicker";

interface CreateBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantName: string;
  restaurantId?: string;
  defaultPhone?: string;
  defaultOpeningHours?: string;
  initialLat?: number;
  initialLng?: number;
  saving?: boolean;
  onSubmit: (payload: CreateBranchPayload) => Promise<void> | void;
}

export const CreateBranchModal: React.FC<CreateBranchModalProps> = ({
  isOpen,
  onClose,
  restaurantName,
  restaurantId,
  defaultPhone = "",
  defaultOpeningHours = "11:00 - 23:30",
  initialLat = AGADIR_BOUNDS.centerLat,
  initialLng = AGADIR_BOUNDS.centerLng,
  saving = false,
  onSubmit
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [branchName, setBranchName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(defaultPhone);
  const [openTime, setOpenTime] = useState("11:00");
  const [closeTime, setCloseTime] = useState("23:30");
  const [is24Hours, setIs24Hours] = useState(false);

  const [lat, setLat] = useState<number>(AGADIR_BOUNDS.centerLat);
  const [lng, setLng] = useState<number>(AGADIR_BOUNDS.centerLng);
  const [neighborhood, setNeighborhood] = useState<string>("Centre-Ville");
  const [pinPlaced, setPinPlaced] = useState<boolean>(false);

  const [managerName, setManagerName] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [managerPhone, setManagerPhone] = useState("");
  const [managerPassword, setManagerPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const base = clampToAgadir(initialLat, initialLng);
    const parsed = parseHoursRange(defaultOpeningHours);
    setStep(1);
    setErrorMsg(null);
    setBranchName("");
    setAddress("");
    setPhone(defaultPhone);
    setOpenTime(parsed.openTime);
    setCloseTime(parsed.closeTime);
    setIs24Hours(parsed.is24h);
    setLat(base.lat);
    setLng(base.lng);
    setNeighborhood(detectNeighborhoodFromCoords(base.lat, base.lng));
    setPinPlaced(false);
    setManagerName("");
    setManagerEmail("");
    setManagerPhone("");
    setManagerPassword("");
  }, [isOpen, defaultPhone, defaultOpeningHours, initialLat, initialLng]);

  if (!isOpen) return null;

  const computedOpeningHours = is24Hours ? "24h/24" : `${openTime} - ${closeTime}`;

  const handleNextStep = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!branchName.trim() || !address.trim()) {
        setErrorMsg("Veuillez renseigner le nom et l'adresse du point de vente.");
        return;
      }
      if (!is24Hours && openTime === closeTime) {
        setErrorMsg("L'heure d'ouverture et l'heure de fermeture doivent être différentes.");
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!pinPlaced) {
        setErrorMsg("Veuillez placer ou déplacer le repère sur la carte d'Agadir.");
        return;
      }
      setStep(3);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 3) {
      handleNextStep();
      return;
    }
    if (!managerName.trim() || !managerEmail.trim() || managerPassword.length < 6) {
      setErrorMsg("Veuillez remplir le nom, l'email et un mot de passe (min. 6 caractères) du gérant.");
      return;
    }

    const clamped = clampToAgadir(lat, lng);
    setErrorMsg(null);
    try {
      await onSubmit({
        restaurantId,
        branchName: branchName.trim(),
        neighborhood,
        city: "Agadir",
        address: address.trim(),
        phone: phone.trim(),
        openingHours: computedOpeningHours,
        lat: Number(clamped.lat.toFixed(6)),
        lng: Number(clamped.lng.toFixed(6)),
        managerName: managerName.trim(),
        managerEmail: managerEmail.trim(),
        managerPhone: managerPhone.trim() || phone.trim(),
        managerPassword
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Erreur lors de la création du point de vente.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-3xl border border-[#0B1020]/10 shadow-2xl overflow-hidden my-6">
        {/* Modal Header + Stepper */}
        <div className="px-6 py-4 bg-[#0B1020] text-white space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FF5A00] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base">Nouveau Point de Vente</h3>
                <p className="text-xs text-white/70">
                  Enseigne : <strong className="text-white">{restaurantName}</strong> • Agadir uniquement
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-black">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep(1);
              }}
              className={`py-2 px-3 rounded-xl cursor-pointer transition-colors ${
                step === 1
                  ? "bg-[#FF5A00] text-white"
                  : "bg-white/10 text-white/75 hover:bg-white/15"
              }`}
            >
              1. Local & Horaires
            </button>
            <button
              type="button"
              onClick={() => {
                if (!branchName.trim() || !address.trim()) {
                  setErrorMsg("Veuillez renseigner le nom et l'adresse avant d'ouvrir la carte.");
                  return;
                }
                setErrorMsg(null);
                setStep(2);
              }}
              className={`py-2 px-3 rounded-xl cursor-pointer transition-colors ${
                step === 2
                  ? "bg-[#FF5A00] text-white"
                  : "bg-white/10 text-white/75 hover:bg-white/15"
              }`}
            >
              2. Carte & Repère
            </button>
            <button
              type="button"
              onClick={() => {
                if (!branchName.trim() || !address.trim()) {
                  setErrorMsg("Veuillez renseigner le nom et l'adresse.");
                  setStep(1);
                  return;
                }
                if (!pinPlaced) {
                  setErrorMsg("Placez ou déplacez le repère sur la carte d'Agadir.");
                  setStep(2);
                  return;
                }
                setErrorMsg(null);
                setStep(3);
              }}
              className={`py-2 px-3 rounded-xl cursor-pointer transition-colors ${
                step === 3
                  ? "bg-[#FF5A00] text-white"
                  : "bg-white/10 text-white/75 hover:bg-white/15"
              }`}
            >
              3. Gérant & Email
            </button>
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-600">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Local & Hours */}
          {step === 1 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="font-bold text-[#7A8194] block mb-1">
                    Nom du point de vente *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={`Ex: ${restaurantName} - Marina`}
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-[#7A8194] block mb-1">Adresse complète *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Boulevard Mohammed V, Imm. Al Amal, Agadir"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Téléphone du local</label>
                  <input
                    type="text"
                    placeholder="05 28 XX XX XX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#7A8194]">Horaires d'ouverture *</label>
                    <button
                      type="button"
                      onClick={() => setIs24Hours((v) => !v)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                        is24Hours
                          ? "bg-[#FF5A00] text-white"
                          : "bg-[#FAF8F5] text-[#7A8194] hover:text-[#0B1020]"
                      }`}
                    >
                      24h/24
                    </button>
                  </div>

                  {is24Hours ? (
                    <div className="px-3.5 py-2.5 rounded-xl border border-[#FF5A00]/30 bg-[#FFF3EA] text-[#FF5A00] font-black">
                      Ouvert 24h/24
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] text-[#7A8194] block mb-0.5">Ouverture</span>
                        <input
                          type="time"
                          value={openTime}
                          onChange={(e) => setOpenTime(e.target.value || "08:00")}
                          className="w-full px-2.5 py-2 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[#7A8194] block mb-0.5">Fermeture</span>
                        <input
                          type="time"
                          value={closeTime}
                          onChange={(e) => setCloseTime(e.target.value || "23:30")}
                          className="w-full px-2.5 py-2 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#7A8194]">
                Horaires sélectionnés : <strong className="text-[#0B1020]">{computedOpeningHours}</strong> • Quartier généré automatiquement sur la carte à l'étape 2.
              </p>
            </div>
          )}

          {step === 2 && (
            <AgadirMapPicker
              lat={lat}
              lng={lng}
              neighborhood={neighborhood}
              pinPlaced={pinPlaced}
              title="Localisation point de vente Agadir"
              onChangeCoordinates={(nextLat, nextLng, nextNeighborhood) => {
                setLat(nextLat);
                setLng(nextLng);
                setNeighborhood(nextNeighborhood);
                setPinPlaced(true);
              }}
              onError={setErrorMsg}
            />
          )}

          {/* STEP 3: Manager Credentials */}
          {step === 3 && (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                <p className="font-black text-[#0B1020]">{branchName}</p>
                <p className="text-[#7A8194]">
                  {address} • <strong className="text-[#FF5A00]">{neighborhood}</strong> • {computedOpeningHours}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Nom du gérant *</label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="Nom & Prénom"
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Téléphone gérant</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                    <input
                      type="text"
                      placeholder="06 XX XX XX XX"
                      value={managerPhone}
                      onChange={(e) => setManagerPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Email de connexion *</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      placeholder="gerant.marina@restaurant.ma"
                      value={managerEmail}
                      onChange={(e) => setManagerEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Mot de passe *</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Min. 6 caractères"
                      value={managerPassword}
                      onChange={(e) => setManagerPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-2.5 text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-2.5 pt-4 border-t border-[#0B1020]/8">
            {step > 1 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setErrorMsg(null);
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Précédent</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
              >
                Annuler
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-5 py-2.5 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Suivant</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
              >
                {saving ? "Création en cours..." : "Créer le point de vente & compte"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};