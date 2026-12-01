import React, { useState } from "react";
import { Eye, EyeOff, Lock, Mail, Phone, Shield, User, UserPlus, X } from "lucide-react";
import { CreateAdminUserPayload } from "../../types/adminTypes";
import { createAdminUser } from "../../services/api";

interface AdminAddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated?: (user: any) => void;
}

export const AdminAddUserModal: React.FC<AdminAddUserModalProps> = ({
  isOpen,
  onClose,
  onUserCreated,
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"client" | "driver" | "restaurant" | "admin">("client");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setRole("client");
    setShowPassword(false);
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim() || !phone.trim()) {
      setError("Veuillez renseigner le nom, l'email et le téléphone.");
      return;
    }
    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    const payload: CreateAdminUserPayload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role,
    };

    setSubmitting(true);
    try {
      const created = await createAdminUser(payload);
      onUserCreated?.(created);

      resetForm();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Erreur lors de la création de l'utilisateur.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-lg border border-[#0B1020]/10 shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 bg-[#0B1020] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FF5A00] flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base">Nouvel Utilisateur</h3>
              <p className="text-xs text-white/70">Créer un compte sur la plateforme Foodi</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 font-bold text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Nom complet *</label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
              <input
                type="text"
                required
                placeholder="Ex: Youssef El Amrani"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-[#7A8194] block mb-1">Email *</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
              <input
                type="email"
                required
                placeholder="utilisateur@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Téléphone *</label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                <input
                  type="tel"
                  required
                  placeholder="06 XX XX XX XX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Rôle</label>
              <div className="relative">
                <Shield className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-3" />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as any)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#0B1020]/15 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
                >
                  <option value="client">Client</option>
                  <option value="driver">Livreur</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#0B1020]/8">
            <button
              type="button"
              disabled={submitting}
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 font-black cursor-pointer transition-colors disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] text-white font-black cursor-pointer transition-colors disabled:opacity-50"
            >
              {submitting ? "Création..." : "Créer l'utilisateur"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};