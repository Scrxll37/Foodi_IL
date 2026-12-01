import React, { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FolderOpen,
  Shield,
  UserPlus
} from "lucide-react";
import { AdminUserAccount } from "../../types/adminTypes";
import { resolveAdminImageUrl, handleAdminImageError, DEFAULT_AVATAR } from "../../utils/adminImageUtils";
import { exportUsersCsv } from "../../utils/adminCsvExport";
import { AdminAddUserModal } from "./AdminAddUserModal";

interface AdminUsersTabProps {
  users: AdminUserAccount[];
  loading: boolean;
  onOpenUserDossier?: (userId: string) => void;
  searchQuery: string;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  loading,
  onOpenUserDossier,
  searchQuery,
}) => {
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [isAddUserOpen, setIsAddUserOpen] = useState<boolean>(false);
  const [localUsers, setLocalUsers] = useState<AdminUserAccount[]>(
    Array.isArray(users) ? users : []
  );

  useEffect(() => {
    setLocalUsers(Array.isArray(users) ? users : []);
  }, [users]);

  const safeUsers = localUsers;

  const filteredUsers = safeUsers.filter((u) => {
    const normalizedRole = String(u.role || "client").toLowerCase();
    if (roleFilter !== "all" && normalizedRole !== roleFilter) {
      return false;
    }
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

  const handleUserCreated = (created: any) => {
    if (!created) return;
    const normalized: AdminUserAccount = {
      id: String(created.id ?? Date.now()),
      name: created.name || "",
      email: created.email || "",
      phone: created.phone || "",
      role: created.role || "client",
      status: created.status || "active",
      isBanned: Boolean(created.isBanned || created.status === "banned" || created.status === "suspended"),
      avatarUrl: created.avatarUrl || created.avatar_url || "",
      createdAt:
        created.createdAt ||
        created.created_at ||
        new Date().toLocaleDateString("fr-FR"),
    };
    setLocalUsers((prev) => [normalized, ...prev]);
  };

  const renderRoleBadge = (role: string) => {
    switch (String(role || "").toLowerCase()) {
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
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: "all", label: `Tous (${safeUsers.length})` },
            {
              id: "client",
              label: `Clients (${safeUsers.filter((u) => String(u.role).toLowerCase() === "client").length})`
            },
            {
              id: "driver",
              label: `Livreurs (${safeUsers.filter((u) => String(u.role).toLowerCase() === "driver").length})`
            },
            {
              id: "restaurant",
              label: `Restaurants (${safeUsers.filter((u) => String(u.role).toLowerCase() === "restaurant").length})`
            },
            {
              id: "admin",
              label: `Admins (${safeUsers.filter((u) => String(u.role).toLowerCase() === "admin").length})`
            },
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

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => exportUsersCsv(filteredUsers)}
            className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#12A150]" />
            <span>Exporter Utilisateurs CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddUserOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Nouvel utilisateur</span>
          </button>
        </div>
      </div>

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
              {filteredUsers.map((u) => (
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
                    <button
                      type="button"
                      onClick={() => onOpenUserDossier?.(String(u.id))}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Ouvrir le dossier utilisateur"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[#FF5A00]" />
                      <span>Dossier</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminAddUserModal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        onUserCreated={handleUserCreated}
      />
    </div>
  );
};