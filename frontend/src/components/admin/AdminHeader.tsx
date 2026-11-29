import React from "react";
import { Download, Loader2, Menu as MenuIcon, RefreshCw, Search } from "lucide-react";

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onExportPdf: () => void;
  exportingPdf: boolean;
  serviceStatus?: "active" | "paused" | "maintenance";
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title,
  subtitle = "Foodi Agadir • Console Centrale d'Administration & Contrôle",
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  onRefresh,
  refreshing,
  onExportPdf,
  exportingPdf,
  serviceStatus = "active",
}) => {
  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-[#0B1020]/8 sticky top-0 z-20">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Mobile hamburger & title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/8 text-[#0B1020] cursor-pointer"
          >
            <MenuIcon className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-black text-base sm:text-lg text-[#0B1020] truncate">
              {title}
            </h1>
            <p className="text-[11px] text-[#7A8194] hidden sm:block truncate">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Right: Search, Refresh, PDF Export & Status */}
        <div className="flex items-center gap-2">
          <div className="relative hidden md:block w-60">
            <Search className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Recherche globale..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/8 text-xs font-bold text-[#0B1020] placeholder-[#7A8194] focus:outline-none focus:border-[#FF5A00]"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/8 text-xs font-black text-[#0B1020] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Rafraîchir les données"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#FF5A00]" : ""}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={exportingPdf}
            className="px-3.5 py-2 rounded-xl bg-[#0B1020] hover:bg-[#1a2238] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-sm"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#FF5A00]" />
            )}
            <span className="hidden sm:inline">Rapport PDF</span>
          </button>

          <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-[#0B1020]/10 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                serviceStatus === "active"
                  ? "bg-[#12A150] animate-pulse"
                  : serviceStatus === "paused"
                  ? "bg-amber-500"
                  : "bg-red-500"
              }`}
            />
            <span className="font-black text-[11px] text-[#7A8194]">
              {serviceStatus === "active"
                ? "Service actif"
                : serviceStatus === "paused"
                ? "Commandes en pause"
                : "Maintenance"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
