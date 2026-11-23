import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  User,
  MapPin,
  Bike,
  LogOut,
  Bell,
  Mail,
  ShieldCheck,
  Check,
  CheckCheck,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Edit3,
  Lock,
  Phone,
  Headphones,
  ShoppingBag,
  FileText,
  EyeOff,
  Download,
  Trash2
} from "lucide-react";
import { HomeHeader } from "../components/HomeHeader";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { Loader } from "../components/Loader";
import {
  EmailChangeModal,
  PhoneChangeModal,
  PasswordChangeModal
} from "../components/AccountSecurityModals";
import { useApp } from "../context/AppContext";

type DashboardTab = "profile" | "address" | "confidentiality" | "notifications" | "support";

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, address, updateProfile, notifications, markNotificationRead } = useApp();

  const [pageLoading, setPageLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>("profile");

  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [phone, setPhone] = useState(user.phone || "");

  const [isEditingName, setIsEditingName] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const notifyBanner = (msg: string, duration = 3500) => {
    setSuccessMessage(msg);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), duration);
  };

  useEffect(() => {
    const timer = setTimeout(() => setPageLoading(false), 180);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setName(user.name || "");
    setEmail(user.email || "");
    setPhone(user.phone || "");
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updateProfile({
      id: user.id,
      name: name.trim()
    });
    setIsEditingName(false);
    notifyBanner("Votre nom a été mis à jour avec succès.");
  };

  const handleEmailSuccess = async (newEmail: string) => {
    await updateProfile({ id: user.id, email: newEmail });
    setEmail(newEmail);
    notifyBanner(`Votre adresse e-mail a été modifiée (${newEmail}).`, 4000);
  };

  const handlePhoneSuccess = async (newPhone: string) => {
    await updateProfile({ id: user.id, phone: newPhone });
    setPhone(newPhone);
    notifyBanner(`Votre numéro de téléphone a été mis à jour (${newPhone}).`);
  };

  const handlePasswordSuccess = () => {
    notifyBanner("Votre mot de passe a été modifié avec succès.");
  };

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.isRead) markNotificationRead(n.id);
    });
  };

  if (pageLoading) {
    return <Loader fullScreen message="Chargement de votre compte..." />;
  }

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;
  const displayName = user.name || "Client Foodi";

  const userInitials = displayName
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-24 md:pb-16 font-sans text-[#0B1020]">
      <HomeHeader title="Mon compte" showBackButton />

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Mobile Profile Header */}
        <div className="md:hidden bg-white rounded-3xl p-4 border border-[#0B1020]/8 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] border border-[#FF5A00]/20 flex items-center justify-center font-black text-sm shrink-0">
              {userInitials || "CF"}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black text-[#0B1020] truncate">{displayName}</h1>
                <span className="text-[9px] font-black uppercase text-[#12A150] bg-emerald-50 px-1.5 py-0.5 rounded shrink-0">
                  Agadir
                </span>
              </div>
              <p className="text-[11px] text-[#7A8194] truncate mt-0.5">
                {phone || email || "Compte Foodi"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Déconnexion"
            className="w-9 h-9 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer border border-red-100"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "profile"
                ? "bg-[#0B1020] text-white shadow-sm"
                : "bg-white text-[#7A8194] border border-[#0B1020]/8"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profil & Sécurité</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("address")}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "address"
                ? "bg-[#0B1020] text-white shadow-sm"
                : "bg-white text-[#7A8194] border border-[#0B1020]/8"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Mon Adresse</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("confidentiality")}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "confidentiality"
                ? "bg-[#0B1020] text-white shadow-sm"
                : "bg-white text-[#7A8194] border border-[#0B1020]/8"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Confidentialité</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("notifications")}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "notifications"
                ? "bg-[#0B1020] text-white shadow-sm"
                : "bg-white text-[#7A8194] border border-[#0B1020]/8"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications</span>
            {unreadNotificationsCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#FF5A00] text-white text-[9px] flex items-center justify-center font-black">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap flex items-center gap-1.5 shrink-0 bg-neutral-100/80 text-[#94A3B8] border border-[#0B1020]/6 cursor-not-allowed opacity-70"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Support</span>
            <span className="text-[9px] uppercase font-black bg-neutral-200/80 text-[#64748B] px-1.5 py-0.2 rounded">
              Bientôt
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden md:block md:col-span-4 lg:col-span-3 space-y-4 sticky top-24">
            <div className="bg-white rounded-3xl border border-[#0B1020]/8 shadow-xs overflow-hidden">
              {/* Clean Light Top Header */}
              <div className="p-5 bg-gradient-to-b from-[#FFF8F3] to-white border-b border-[#0B1020]/6">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#FF5A00] text-white flex items-center justify-center text-sm font-black shrink-0 shadow-xs">
                    {userInitials || "CF"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-black text-[#0B1020] truncate">{displayName}</h2>
                    </div>
                    <p className="text-[11px] text-[#7A8194] truncate mt-0.5">
                      {phone || email || "Agadir, Maroc"}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#12A150] bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full mt-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
                      Compte actif • Agadir
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Main Navigation */}
                <div className="space-y-1">
                  <span className="px-3 text-[10px] font-black uppercase tracking-wider text-[#94A3B8] block mb-1.5">
                    Paramètres
                  </span>

                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                      activeTab === "profile"
                        ? "bg-[#FFF3EA] text-[#FF5A00] ring-1 ring-[#FF5A00]/20"
                        : "text-[#475569] hover:bg-[#FAF8F5] hover:text-[#0B1020]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <User className="w-4 h-4 text-[#FF5A00]" />
                      <span>Profil & Sécurité</span>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 ${
                        activeTab === "profile" ? "text-[#FF5A00]" : "text-[#CBD5E1]"
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("address")}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                      activeTab === "address"
                        ? "bg-[#FFF3EA] text-[#FF5A00] ring-1 ring-[#FF5A00]/20"
                        : "text-[#475569] hover:bg-[#FAF8F5] hover:text-[#0B1020]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-[#FF5A00]" />
                      <span>Mon Adresse</span>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 ${
                        activeTab === "address" ? "text-[#FF5A00]" : "text-[#CBD5E1]"
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("confidentiality")}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                      activeTab === "confidentiality"
                        ? "bg-[#FFF3EA] text-[#FF5A00] ring-1 ring-[#FF5A00]/20"
                        : "text-[#475569] hover:bg-[#FAF8F5] hover:text-[#0B1020]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-[#FF5A00]" />
                      <span>Confidentialité</span>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 ${
                        activeTab === "confidentiality" ? "text-[#FF5A00]" : "text-[#CBD5E1]"
                      }`}
                    />
                  </button>

                  {/* Inactive Support Tab */}
                  <div
                    aria-disabled="true"
                    title="Service support bientôt disponible"
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black bg-neutral-50/80 text-[#94A3B8] border border-dashed border-[#0B1020]/10 cursor-not-allowed select-none opacity-75"
                  >
                    <div className="flex items-center gap-2.5">
                      <Headphones className="w-4 h-4 text-[#94A3B8]" />
                      <span>Support</span>
                    </div>
                    <span className="text-[9px] font-black uppercase tracking-wider bg-neutral-200/80 text-[#64748B] px-1.5 py-0.5 rounded">
                      Bientôt
                    </span>
                  </div>
                </div>

                {/* Orders Link */}
                <div className="pt-3 border-t border-[#0B1020]/8 space-y-1 text-xs font-bold">
                  <Link
                    to="/orders"
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[#475569] hover:bg-[#FAF8F5] hover:text-[#0B1020] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShoppingBag className="w-4 h-4 text-[#FF5A00]" />
                      Mes commandes
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#CBD5E1]" />
                  </Link>
                </div>

                {/* Logout */}
                <div className="pt-3 border-t border-[#0B1020]/8">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-black text-red-600 bg-red-50/70 hover:bg-red-600 hover:text-white transition-all cursor-pointer border border-red-100"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Déconnexion</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <section className="md:col-span-8 lg:col-span-9 space-y-5">
            {savedSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#12A150] shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {activeTab === "profile" && (
              <div className="space-y-5">
                {/* Identity & Name Card */}
                <form
                  onSubmit={handleSaveName}
                  className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#0B1020]">Identité du compte</h3>
                        <p className="text-[11px] text-[#7A8194]">
                          Nom affiché sur vos commandes et reçus
                        </p>
                      </div>
                    </div>

                    {!isEditingName && (
                      <button
                        type="button"
                        onClick={() => setIsEditingName(true)}
                        className="py-1.5 px-3.5 rounded-xl bg-[#FAF8F5] hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#FF5A00]" />
                        <span>Modifier</span>
                      </button>
                    )}
                  </div>

                  {isEditingName ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        autoFocus
                        placeholder="Votre nom complet"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#FF5A00] bg-white ring-2 ring-[#FF5A00]/15 text-xs font-bold text-[#0B1020] outline-none"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setName(user.name || "");
                            setIsEditingName(false);
                          }}
                          className="py-2.5 px-4 rounded-xl border border-[#0B1020]/15 text-xs font-bold text-[#7A8194] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          className="py-2.5 px-5 rounded-xl bg-[#FF5A00] hover:bg-[#e55000] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Enregistrer</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#FAF8F5] px-4 py-3 rounded-2xl border border-[#0B1020]/6 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#0B1020]">{displayName}</span>
                      <span className="text-[10px] font-black uppercase text-[#12A150] bg-emerald-50 px-2 py-0.5 rounded-md">
                        Compte actif
                      </span>
                    </div>
                  )}
                </form>

                {/* Contact & Security Rows (Phone, Email, Password) */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-3">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-[#0B1020]/8">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#0B1020]">
                        Coordonnées & Sécurité
                      </h3>
                      <p className="text-[11px] text-[#7A8194]">
                        Gérez votre téléphone, votre e-mail et votre mot de passe
                      </p>
                    </div>
                  </div>

                  {/* Phone Row */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#0B1020]/8 text-[#FF5A00] flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-[#7A8194] block">
                          Numéro de téléphone
                        </span>
                        <p className="text-xs font-black text-[#0B1020] truncate mt-0.5">
                          {phone || "Aucun numéro enregistré"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsPhoneModalOpen(true)}
                      className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] border border-[#0B1020]/10 text-xs font-black transition-colors cursor-pointer shrink-0"
                    >
                      Modifier le téléphone
                    </button>
                  </div>

                  {/* Email Row */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#0B1020]/8 text-[#FF5A00] flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase text-[#7A8194]">
                            Adresse e-mail
                          </span>
                          {email && (
                            <span className="text-[9px] font-black uppercase text-[#12A150] bg-emerald-100/70 px-1.5 py-0.2 rounded">
                              Vérifiée
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-black text-[#0B1020] truncate mt-0.5">
                          {email || "Aucune adresse e-mail"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsEmailModalOpen(true)}
                      className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-white hover:bg-[#FFF3EA] text-[#0B1020] hover:text-[#FF5A00] border border-[#0B1020]/10 text-xs font-black transition-colors cursor-pointer shrink-0"
                    >
                      Modifier l'e-mail
                    </button>
                  </div>

                  {/* Password Row */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#0B1020]/8 text-[#FF5A00] flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-[#7A8194] block">
                          Mot de passe
                        </span>
                        <p className="text-xs font-black text-[#0B1020] tracking-widest mt-0.5">
                          ••••••••••••
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsPasswordModalOpen(true)}
                      className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-[#0B1020] hover:bg-black text-white text-xs font-black transition-colors cursor-pointer shrink-0"
                    >
                      Changer le mot de passe
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "address" && (
              <div className="space-y-4">
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#0B1020]">
                          Adresse de livraison principale
                        </h3>
                        <p className="text-[11px] text-[#7A8194]">
                          Agadir et quartiers environnants
                        </p>
                      </div>
                    </div>

                    <Link
                      to="/myaddress"
                      className="py-2 px-3.5 rounded-xl bg-[#FF5A00] hover:bg-[#e55000] text-white text-xs font-black flex items-center gap-1.5 shrink-0"
                    >
                      <span>Modifier</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="bg-[#FAF8F5] p-4 rounded-2xl border border-[#0B1020]/6 space-y-2.5 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] uppercase font-bold text-[#7A8194]">
                        Quartier
                      </span>
                      <span className="font-black text-sm text-[#0B1020]">
                        {address?.neighborhood || "Aucune adresse enregistrée"}
                      </span>
                    </div>

                    {address?.street && (
                      <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-[#0B1020]/6">
                        <span className="text-[11px] uppercase font-bold text-[#7A8194]">
                          Rue
                        </span>
                        <span className="font-bold text-[#0B1020]">{address.street}</span>
                      </div>
                    )}

                    {(address?.buildingNameNumber ||
                      address?.floorNumber ||
                      address?.doorNumber) && (
                      <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-[#0B1020]/6">
                        <span className="text-[11px] uppercase font-bold text-[#7A8194]">
                          Bâtiment & Étage
                        </span>
                        <span className="font-semibold text-[#0B1020]">
                          {address.buildingNameNumber ? `Bât. ${address.buildingNameNumber}` : ""}
                          {address.floorNumber ? ` • Étage ${address.floorNumber}` : ""}
                          {address.doorNumber ? ` • N° ${address.doorNumber}` : ""}
                        </span>
                      </div>
                    )}

                    {address?.instructions && (
                      <div className="pt-2 border-t border-[#0B1020]/6">
                        <span className="text-[10px] uppercase font-bold text-[#7A8194] block mb-1">
                          Consignes pour le livreur
                        </span>
                        <p className="font-medium text-[#3B4256] bg-white p-2.5 rounded-xl border border-[#0B1020]/6">
                          {address.instructions}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "confidentiality" && (
              <div className="space-y-5">
                {/* Inactive Privacy Controls */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-neutral-100 text-[#7A8194] flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#0B1020]">
                          Confidentialité & Données personnelles
                        </h3>
                        <p className="text-[11px] text-[#7A8194]">
                          Contrôlez la manière dont vos données sont utilisées sur Foodi
                        </p>
                      </div>
                    </div>

                    <span className="text-[10px] font-black uppercase tracking-wider bg-neutral-100 text-[#64748B] px-2.5 py-1 rounded-lg border border-[#0B1020]/8 shrink-0">
                      Bientôt disponible
                    </span>
                  </div>

                  <div className="space-y-3 text-xs opacity-65 select-none">
                    <div
                      aria-disabled="true"
                      className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 cursor-not-allowed gap-3"
                    >
                      <div className="space-y-0.5">
                        <span className="font-black text-[#0B1020] block">
                          Recommandations personnalisées
                        </span>
                        <span className="text-[11px] text-[#7A8194]">
                          Adapter les suggestions de restaurants selon votre historique de commandes
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked
                        disabled
                        className="w-4 h-4 accent-[#94A3B8] cursor-not-allowed shrink-0"
                      />
                    </div>

                    <div
                      aria-disabled="true"
                      className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 cursor-not-allowed gap-3"
                    >
                      <div className="space-y-0.5">
                        <span className="font-black text-[#0B1020] block">
                          Partage de statistiques anonymes
                        </span>
                        <span className="text-[11px] text-[#7A8194]">
                          Aider à améliorer les délais de livraison et la stabilité de l'application
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={false}
                        disabled
                        className="w-4 h-4 accent-[#94A3B8] cursor-not-allowed shrink-0"
                      />
                    </div>
                  </div>
                </div>

                {/* Inactive Data Rights & Legal Documents */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-3 text-xs">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-[#0B1020]/8">
                    <div className="w-9 h-9 rounded-xl bg-neutral-100 text-[#7A8194] flex items-center justify-center">
                      <EyeOff className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#0B1020]">
                        Vos droits & Engagements
                      </h3>
                      <p className="text-[11px] text-[#7A8194]">
                        Conformément à la loi 09-08 relative à la protection des données personnelles
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 opacity-65 select-none">
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <FileText className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <div>
                          <p className="font-black text-[#0B1020]">Politique de confidentialité</p>
                          <p className="text-[11px] text-[#7A8194]">
                            Consultez nos engagements sur la sécurité de vos informations
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled
                        className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-neutral-100 text-[#94A3B8] border border-[#0B1020]/8 font-black cursor-not-allowed shrink-0"
                      >
                        Consulter
                      </button>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Download className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <div>
                          <p className="font-black text-[#0B1020]">Exporter mes données</p>
                          <p className="text-[11px] text-[#7A8194]">
                            Recevoir une copie récapitulative de votre profil et de vos commandes
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled
                        className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-neutral-100 text-[#94A3B8] border border-[#0B1020]/8 font-black cursor-not-allowed shrink-0"
                      >
                        Demander une copie
                      </button>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Trash2 className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <div>
                          <p className="font-black text-[#0B1020]">Suppression du compte</p>
                          <p className="text-[11px] text-[#7A8194]">
                            Effacer définitivement votre profil et vos adresses enregistrées
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled
                        className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-neutral-100 text-[#94A3B8] border border-[#0B1020]/8 font-black cursor-not-allowed shrink-0"
                      >
                        Supprimer mon compte
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Mobile-Only Notifications View */}
            {activeTab === "notifications" && (
              <div className="md:hidden bg-white rounded-3xl p-5 border border-[#0B1020]/8 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#0B1020]">Notifications</h3>
                      <p className="text-[11px] text-[#7A8194]">Suivi de vos commandes</p>
                    </div>
                  </div>

                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-extrabold text-[#FF5A00] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Tout marquer lu</span>
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <Bell className="w-10 h-10 text-[#7A8194]/40 mx-auto" />
                    <p className="text-xs font-bold text-[#7A8194]">
                      Aucune notification pour le moment.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => markNotificationRead(n.id)}
                        className={`p-3.5 rounded-2xl transition-colors cursor-pointer flex items-start gap-3 ${
                          !n.isRead
                            ? "bg-[#FFF3EA]/40 border border-[#FF5A00]/15"
                            : "bg-[#FAF8F5] border border-[#0B1020]/6"
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            n.type === "order"
                              ? "bg-[#FFF3EA] text-[#FF5A00]"
                              : n.type === "promo"
                              ? "bg-amber-50 text-amber-600"
                              : "bg-blue-50 text-blue-600"
                          }`}
                        >
                          {n.type === "order" ? (
                            <Bike className="w-4 h-4" />
                          ) : n.type === "promo" ? (
                            <Sparkles className="w-4 h-4" />
                          ) : (
                            <Bell className="w-4 h-4" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-black text-[#0B1020] truncate">
                              {n.title}
                            </h4>
                            <span className="text-[10px] text-[#7A8194] shrink-0 font-medium">
                              {n.time}
                            </span>
                          </div>
                          <p className="text-xs text-[#3B4256] mt-0.5 leading-relaxed">
                            {n.message}
                          </p>
                        </div>

                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#FF5A00] shrink-0 mt-1.5" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Mobile Logout */}
            <div className="md:hidden pt-1">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs font-black text-red-600 bg-red-50 hover:bg-red-600 hover:text-white transition-all cursor-pointer border border-red-100"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </div>
          </section>
        </div>
      </main>

      <EmailChangeModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        currentEmail={email}
        userId={user.id}
        onSuccess={handleEmailSuccess}
      />

      <PhoneChangeModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
        currentPhone={phone}
        onSuccess={handlePhoneSuccess}
      />

      <PasswordChangeModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        userId={user.id}
        onSuccess={handlePasswordSuccess}
      />

      <MobileBottomNav />
    </div>
  );
};

export default DashboardPage;