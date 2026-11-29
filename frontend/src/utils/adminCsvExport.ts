import { AdminCourier, AdminRestaurant, AdminUserAccount, PlatformPricingSettings } from "../types/adminTypes";

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvContent =
    "\uFEFF" +
    [headers.map(escapeCell).join(";"), ...rows.map((r) => r.map(escapeCell).join(";"))].join(
      "\r\n"
    );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportUsersCsv(users: AdminUserAccount[]) {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsvFile(
    `foodi-utilisateurs-${stamp}.csv`,
    ["ID", "Nom Complet", "Email", "Téléphone", "Rôle", "Statut", "Banni", "Raison Ban", "Date Inscription", "Dernière Connexion"],
    users.map((u) => [
      u.id,
      u.name,
      u.email,
      u.phone || "",
      u.role,
      u.status,
      u.isBanned ? "Oui" : "Non",
      u.banReason || "",
      u.createdAt || "",
      u.lastLoginAt || ""
    ])
  );
}
