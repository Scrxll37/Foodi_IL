import React, { useState } from "react";
import {
  Ban,
  CheckCircle,
  FileSpreadsheet,
  KeyRound,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  UserX,
  Users
} from "lucide-react";
import { AdminUserAccount } from "../../types/adminTypes";
import { resolveAdminImageUrl, handleAdminImageError, DEFAULT_AVATAR } from "../../utils/adminImageUtils";
import { exportUsersCsv } from "../../utils/adminCsvExport";

interface AdminUsersTabProps {
  users: AdminUserAccount[];
  loading: boolean;
  onOpenResetPasswordModal: (user: AdminUserAccount) => void;
  onOpenBanModal: (user: AdminUserAccount) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  loading,
  onOpenResetPasswordModal,
  onOpenBanModal,
  searchQuery,
  onSearchChange,
}) => {
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const filteredUsers = users.filter((u) => {
    // Role filter
    if (roleFilter !== "all" && u.role !== roleFilter) {
      return false;
    }
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = u.name?.toLowerCase().includes(q);
      const matchEmail = u.email?.toLowerCase().includes(q);
      const matchPhone = u.phone?.toLowerCase().includes(q);
      const matchId = String(u.id).toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchPhone && !matchId) {
        return false;
      }
    }
    return true;
  });

  const renderRoleBadge = (role: string) => {
    switch (role) {
      case "admin":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#0B1020] text-white">
            <Shield className="w-3 h-3 text-[#FF5A00]" />
            Admin
          </span>
        );
      case "driver":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-600 border border-blue-200">
            Livreur
          </span>
        );
      case "restaurant":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-300">
            Restaurant
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#FAF8F5] text-[#3B4256] border border-[#0B1020]/10">
            Client
          </span>
        );
    }
  };

  const renderStatusBadge = (u: AdminUserAccount) => {
    if (u.isBanned || u.status === "banned" || u.status === "suspended") {
      return (
        <span
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-50 text-red-600 border border-red-200"
          title={u.banReason ? `Raison: ${u.banReason}` : "Compte restreint"}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
          Banni
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
        <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
        Actif
      </span>
    );
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
      {/* Top Header & Role Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: "all", label: `Tous (${users.length})` },
            { id: "client", label: `Clients (${users.filter((u) => u.role === "client").length})` },
            { id: "driver", label: `Livreurs (${users.filter((u) => u.role === "driver").length})` },
            { id: "restaurant", label: `Restaurants (${users.filter((u) => u.role === "restaurant").length})` },
            { id: "admin", label: `Admins (${users.filter((u) => u.role === "admin").length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                roleFilter === f.id
                  ? "bg-[#0B1020] text-white"
                  : "bg-[#FAF8F5] text-[#3B4256] hover:bg-[#0B1020]/5"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => exportUsersCsv(filteredUsers)}
          className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
          <span>Exporter Utilisateurs CSV</span>
        </button>
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[#7A8194] font-bold">
          Chargement de la liste des utilisateurs...
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#7A8194] font-bold">
          Aucun utilisateur ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                <th className="py-3 px-3">Utilisateur</th>
                <th className="py-3 px-3">Rôle</th>
                <th className="py-3 px-3">Téléphone</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3">Créé le</th>
                <th className="py-3 px-3">Dernière Connexion</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1020]/6">
              {filteredUsers.map((u) => {
                const isBanned = u.isBanned || u.status === "banned" || u.status === "suspended";
                const isAdmin = u.role === "admin";

                return (
                  <tr key={u.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={resolveAdminImageUrl(u.avatarUrl, DEFAULT_AVATAR)}
                          alt={u.name}
                          onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
                          className="w-9 h-9 rounded-xl object-cover border border-[#0B1020]/8 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-black text-[#0B1020] truncate">{u.name}</p>
                          <p className="text-[11px] text-[#7A8194] truncate">{u.email}</p>
                          <span className="text-[9px] text-[#7A8194]/70 font-mono">ID: #{u.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">{renderRoleBadge(u.role)}</td>
                    <td className="py-3 px-3 font-semibold text-[#0B1020]">
                      {u.phone || <span className="text-[#7A8194]">—</span>}
                    </td>
                    <td className="py-3 px-3">{renderStatusBadge(u)}</td>
                    <td className="py-3 px-3 text-[11px] text-[#7A8194]">
                      {u.createdAt || "—"}
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[#7A8194]">
                      {u.lastLoginAt ? (
                        <span>
                          {u.lastLoginAt}
                          {u.lastLoginIp && (
                            <span className="block text-[9px] text-[#7A8194]/60 font-mono">
                              {u.lastLoginIp}
                            </span>
                          )}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {/* Edit Password Button */}
                        <button
                          type="button"
                          onClick={() => onOpenResetPasswordModal(u)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title="Modifier le mot de passe"
                        >
                          <KeyRound className="w-3 h-3 text-[#FF5A00]" />
                          <span>Mot de passe</span>
                        </button>

                        {/* Ban / Unban Button */}
                        {!isAdmin && (
                          <button
                            type="button"
                            onClick={() => onOpenBanModal(u)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isBanned
                                ? "bg-emerald-50 hover:bg-emerald-100 text-[#12A150] border border-[#12A150]/20"
                                : "bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
                            }`}
                            title={isBanned ? "Débannir cet utilisateur" : "Bannir cet utilisateur"}
                          >
                            {isBanned ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                <span>Débannir</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3 h-3" />
                                <span>Bannir</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
