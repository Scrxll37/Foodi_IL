import React from "react";
import {
  Bike,
  Calculator,
  FileCheck2,
  IdCard,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Store,
  Users,
  X
} from "lucide-react";
import { AdminTab, NavItemConfig } from "../../types/adminTypes";

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  onLogout: () => void;
  pendingCouriersCount: number;
  pendingRestaurantsCount: number;
  onlineCouriersCount: number;
  couriersTotalCount: number;
  restaurantsTotalCount: number;
  ordersTotalCount: number;
  usersTotalCount?: number;
  isViewingDossierOrOrder?: boolean;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileMenuOpen,
  onCloseMobileMenu,
  onLogout,
  pendingCouriersCount,
  pendingRestaurantsCount,
  onlineCouriersCount,
  couriersTotalCount,
  restaurantsTotalCount,
  ordersTotalCount,
  usersTotalCount,
  isViewingDossierOrOrder = false,
}) => {
  const navItems: NavItemConfig[] = [
    {
      id: "vue",
      label: "Vue d'ensemble",
      subtitle: "KPIs & supervision",
      icon: LayoutDashboard,
    },
    {
      id: "dossiers_livreurs",
      label: "Candidatures Livreurs",
      subtitle: "KYC, CIN & permis",
      icon: IdCard,
      badge: pendingCouriersCount,
      alert: pendingCouriersCount > 0,
    },
    {
      id: "dossiers_restaurants",
      label: "Demandes Restaurants",
      subtitle: "Adhésions & RC/ICE",
      icon: FileCheck2,
      badge: pendingRestaurantsCount,
      alert: pendingRestaurantsCount > 0,
    },
    {
      id: "livreurs",
      label: "Flotte Livreurs",
      subtitle: `${onlineCouriersCount} en ligne`,
      icon: Bike,
      badge: couriersTotalCount,
    },
    {
      id: "restaurants",
      label: "Restaurants",
      subtitle: "Partenaires & commissions",
      icon: Store,
      badge: restaurantsTotalCount,
    },
    {
      id: "commandes",
      label: "Commandes en direct",
      subtitle: "Suivi GPS & reçus",
      icon: ShoppingBag,
      badge: ordersTotalCount,
    },
    {
      id: "utilisateurs",
      label: "Utilisateurs",
      subtitle: "Gestion des comptes",
      icon: Users,
      badge: usersTotalCount,
    },
    {
      id: "tarifs",
      label: "Tarification & Frais",
      subtitle: "Barème km & commissions",
      icon: Calculator,
    },
    {
      id: "parametres",
      label: "Paramètres Plateforme",
      subtitle: "Statut service & support",
      icon: Sliders,
    },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#0B1020]/8">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#0B1020]/8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/images/logo.png" alt="Foodi" className="w-8 h-8 object-contain" />
            <div>
              <span className="font-black text-base tracking-tight text-[#0B1020] block leading-none">
                Foodi <span className="text-[#FF5A00]">Admin</span>
              </span>
              <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#FFF3EA] text-[#FF5A00]">
                Supervision Agadir
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobileMenu}
            className="lg:hidden p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !isViewingDossierOrOrder;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                isActive
                  ? "bg-[#0B1020] text-white shadow-sm"
                  : "text-[#0B1020] hover:bg-[#FAF8F5]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? "bg-[#FF5A00] text-white"
                      : "bg-[#FAF8F5] text-[#0B1020] border border-[#0B1020]/6"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-black block truncate">{item.label}</span>
                  <span
                    className={`text-[10px] block truncate ${
                      isActive ? "text-white/65" : "text-[#7A8194]"
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </div>
              </div>

              {typeof item.badge === "number" && (item.badge > 0 || !item.alert) && (
                <span
                  className={`text-[11px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                    item.alert
                      ? "bg-[#FF5A00] text-white"
                      : isActive
                      ? "bg-white/15 text-white"
                      : "bg-[#FAF8F5] text-[#0B1020] border border-[#0B1020]/8"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Footer & Logout */}
      <div className="p-4 border-t border-[#0B1020]/8 space-y-2.5 bg-[#FAF8F5]/60">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-8 h-8 rounded-xl bg-[#0B1020] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#FF5A00]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black text-[#0B1020] truncate">Superviseur Agadir</p>
            <p className="text-[10px] text-[#7A8194] truncate">Flotte, Partenaires & Utilisateurs</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Déconnexion</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Aside */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobileMenu}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}
    </>
  );
};
