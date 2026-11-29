import React from "react";
import { Calculator, Sliders } from "lucide-react";
import { PlatformPricingSettings } from "../../types/adminTypes";

interface AdminPricingAndSettingsTabProps {
  tab: "tarifs" | "parametres";
  pricingSettings: PlatformPricingSettings;
  setPricingSettings: React.Dispatch<React.SetStateAction<PlatformPricingSettings>>;
  onSavePricing: (e: React.FormEvent) => void;
  savingAction: boolean;
}

export const AdminPricingAndSettingsTab: React.FC<AdminPricingAndSettingsTabProps> = ({
  tab,
  pricingSettings,
  setPricingSettings,
  onSavePricing,
  savingAction,
}) => {
  if (tab === "tarifs") {
    return (
      <form
        onSubmit={onSavePricing}
        className="bg-white rounded-3xl p-6 border border-[#0B1020]/8 max-w-3xl space-y-5"
      >
        <div className="pb-3 border-b border-[#0B1020]/8">
          <h2 className="font-black text-base text-[#0B1020] flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#FF5A00]" />
            <span>Barème Kilométrique, Petites Commandes & Commissions</span>
          </h2>
          <p className="text-xs text-[#7A8194]">
            Règles de facturation appliquées sur le Grand Agadir
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              title: "Tarif de livraison au kilomètre",
              desc: "Montant par km parcouru entre le restaurant et l'adresse de livraison.",
              key: "pricePerKm" as const,
              unit: "DH / km",
            },
            {
              title: "Frais minimum de livraison",
              desc: "Montant minimum garanti pour toute course effectuée par un coursier.",
              key: "minDeliveryFee" as const,
              unit: "DH",
            },
            {
              title: "Seuil de petite commande",
              desc: "Montant en dessous duquel une majoration de petite commande est appliquée.",
              key: "smallOrderThreshold" as const,
              unit: "DH",
            },
            {
              title: "Majoration petite commande",
              desc: "Frais additionnels facturés au client si le panier est inférieur au seuil.",
              key: "smallOrderFee" as const,
              unit: "DH",
            },
            {
              title: "Commission standard Foodi (%)",
              desc: "Pourcentage prélevé sur le sous-total plats des restaurants partenaires.",
              key: "defaultCommissionRate" as const,
              unit: "%",
            },
          ].map((row) => (
            <div
              key={row.key}
              className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="font-black text-sm text-[#0B1020]">{row.title}</p>
                <p className="text-[11px] text-[#7A8194]">{row.desc}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="number"
                  step="any"
                  value={pricingSettings[row.key]}
                  onChange={(e) =>
                    setPricingSettings((prev) => ({
                      ...prev,
                      [row.key]: Number(e.target.value),
                    }))
                  }
                  className="w-24 px-3 py-2 rounded-xl border border-[#0B1020]/15 bg-white font-black text-right text-xs focus:outline-none focus:border-[#FF5A00]"
                />
                <span className="font-black text-xs text-[#7A8194] w-14">{row.unit}</span>
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={savingAction}
          className="px-6 py-3 rounded-2xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
        >
          {savingAction ? "Enregistrement..." : "Enregistrer la tarification"}
        </button>
      </form>
    );
  }

  // tab === "parametres"
  return (
    <form
      onSubmit={onSavePricing}
      className="bg-white rounded-3xl p-6 border border-[#0B1020]/8 max-w-2xl space-y-4 text-xs"
    >
      <div className="pb-3 border-b border-[#0B1020]/8">
        <h2 className="font-black text-base text-[#0B1020] flex items-center gap-2">
          <Sliders className="w-5 h-5 text-[#FF5A00]" />
          <span>Paramètres Généraux Plateforme</span>
        </h2>
        <p className="text-xs text-[#7A8194]">
          Disponibilité globale du service et coordonnées de supervision
        </p>
      </div>

      <div>
        <label className="font-bold text-[#7A8194] block mb-1">
          Statut opérationnel Foodi Agadir
        </label>
        <select
          value={pricingSettings.serviceStatus}
          onChange={(e) =>
            setPricingSettings((prev) => ({
              ...prev,
              serviceStatus: e.target.value as any,
            }))
          }
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
        >
          <option value="active">En service (Ouvert)</option>
          <option value="paused">Commandes en pause</option>
          <option value="maintenance">Maintenance générale</option>
        </select>
      </div>

      <div>
        <label className="font-bold text-[#7A8194] block mb-1">
          Téléphone d'assistance superviseur
        </label>
        <input
          type="text"
          value={pricingSettings.supportPhone}
          onChange={(e) =>
            setPricingSettings((prev) => ({ ...prev, supportPhone: e.target.value }))
          }
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
        />
      </div>

      <div>
        <label className="font-bold text-[#7A8194] block mb-1">
          E-mail supervision administrative
        </label>
        <input
          type="email"
          value={pricingSettings.supportEmail}
          onChange={(e) =>
            setPricingSettings((prev) => ({ ...prev, supportEmail: e.target.value }))
          }
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
        />
      </div>

      <button
        type="submit"
        disabled={savingAction}
        className="px-6 py-3 rounded-2xl bg-[#FF5A00] hover:bg-[#e04f00] text-white text-xs font-black cursor-pointer transition-colors disabled:opacity-50"
      >
        {savingAction ? "Enregistrement..." : "Enregistrer les paramètres"}
      </button>
    </form>
  );
};
