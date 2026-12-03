import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  ArrowUpRight,
  ChevronDown,
  Bike,
  Store,
  ArrowUp,
  Utensils
} from "lucide-react";
import { getStoredRestaurants, getStoredCuisines } from "../services/api";
import { Restaurant } from "../types";

export const Footer: React.FC = () => {
  const restaurants: Restaurant[] = getStoredRestaurants();
  const cuisines = getStoredCuisines();
  const [openSection, setOpenSection] = useState<string | null>(null);

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative m-0 overflow-hidden border-t border-slate-200/90 bg-gradient-to-b from-slate-50 to-white text-slate-700">
      <div className="pointer-events-none absolute -top-24 right-1/4 h-64 w-64 rounded-full bg-[#FF5A00]/[0.06] blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-[#00A082]/[0.06] blur-3xl animate-pulse" />

      <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col gap-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_12px_32px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FF5A00]/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FF5A00]">
              <span className="h-2 w-2 rounded-full bg-[#00A082] animate-ping" />
              <span>Livraison Express Agadir</span>
            </div>
            <h3 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              Commandez vos repas préférés à Agadir
            </h3>
            <p className="text-xs text-slate-500 sm:text-sm">
              Découvrez les meilleures enseignes locales et suivez votre livraison en temps réel.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/restaurants"
              className="group inline-flex items-center gap-2 rounded-2xl bg-[#FF5A00] px-5 py-3 text-xs font-extrabold text-white shadow-[0_8px_20px_rgba(255,90,0,0.25)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#e85100] hover:shadow-[0_12px_24px_rgba(255,90,0,0.35)] sm:text-sm"
            >
              <Utensils className="h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
              <span>Découvrir les enseignes</span>
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Remonter en haut"
              className="group inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FF5A00]/40 hover:bg-[#FF5A00]/10 hover:text-[#FF5A00]"
            >
              <ArrowUp className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-4 lg:col-span-4">
            <Link to="/" className="group inline-flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-[#FF5A00]/40">
                <img
                  src="/images/logo.png"
                  alt="Foodi"
                  className="h-7 w-7 object-contain"
                />
              </div>
              <span className="text-2xl font-black tracking-tight text-slate-900">
                Food<span className="text-[#FF5A00]">i</span>
              </span>
            </Link>

            <p className="max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm">
              Application web de commande et livraison de repas dédiée aux meilleures enseignes d'Agadir.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                <MapPin className="h-3.5 w-3.5 text-[#FF5A00]" />
                Agadir
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                <Clock className="h-3.5 w-3.5 text-[#00A082]" />
                Service continu
              </span>
            </div>
          </div>

          <div className="border-b border-slate-200/80 pb-4 md:border-none md:pb-0 lg:col-span-3">
            <button
              type="button"
              onClick={() => toggleSection("enseignes")}
              className="flex w-full items-center justify-between text-left md:cursor-default"
            >
              <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                Enseignes
              </h5>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform duration-300 md:hidden ${
                  openSection === "enseignes" ? "rotate-180 text-[#FF5A00]" : ""
                }`}
              />
            </button>

            <ul
              className={`mt-3 space-y-2.5 overflow-hidden transition-all duration-300 ${
                openSection === "enseignes"
                  ? "max-h-96 opacity-100"
                  : "max-h-0 opacity-0 md:max-h-none md:opacity-100"
              }`}
            >
              {restaurants.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <Link
                    to={`/restaurants/${r.slug}`}
                    className="group inline-flex items-center gap-2 text-xs font-medium text-slate-600 transition-all duration-200 hover:translate-x-1 hover:text-[#FF5A00] sm:text-sm"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300 transition-colors duration-200 group-hover:bg-[#FF5A00]" />
                    <span>{r.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-b border-slate-200/80 pb-4 md:border-none md:pb-0 lg:col-span-2">
            <button
              type="button"
              onClick={() => toggleSection("specialites")}
              className="flex w-full items-center justify-between text-left md:cursor-default"
            >
              <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                Spécialités
              </h5>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform duration-300 md:hidden ${
                  openSection === "specialites" ? "rotate-180 text-[#FF5A00]" : ""
                }`}
              />
            </button>

            <ul
              className={`mt-3 space-y-2.5 overflow-hidden transition-all duration-300 ${
                openSection === "specialites"
                  ? "max-h-96 opacity-100"
                  : "max-h-0 opacity-0 md:max-h-none md:opacity-100"
              }`}
            >
              {cuisines.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/restaurants?category=${c.slug}`}
                    className="group inline-flex items-center gap-2 text-xs font-medium text-slate-600 transition-all duration-200 hover:translate-x-1 hover:text-[#FF5A00] sm:text-sm"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300 transition-colors duration-200 group-hover:bg-[#FF5A00]" />
                    <span>{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Partenaires & Coursiers
            </h5>
            <div className="mt-3 space-y-2.5">
              <Link
                to="/devenir-partenaire"
                className="group flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FF5A00]/40 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5A00]/10 text-[#FF5A00] transition-transform duration-300 group-hover:scale-110">
                    <Store className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Candidature Restaurant</div>
                    <div className="text-[11px] text-slate-500">Postuler comme enseigne partenaire</div>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FF5A00]" />
              </Link>

              <Link
                to="/postuler-coursier"
                className="group flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#00A082]/40 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00A082]/10 text-[#00A082] transition-transform duration-300 group-hover:scale-110">
                    <Bike className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Candidature Coursier</div>
                    <div className="text-[11px] text-slate-500">Postuler comme livreur à Agadir</div>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#00A082]" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200/90 pt-6">
          <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
            <p className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()}{" "}
              <span className="font-bold text-slate-900">
                Food<span className="text-[#FF5A00]">i</span>
              </span>{" "}
              — Tous droits réservés.
            </p>

            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs text-slate-600 shadow-2xs">
              <span>Réalisé par</span>
              <strong className="font-extrabold text-slate-900">
                Faical Benouchen
              </strong>
              <span className="text-slate-300">•</span>
              <span className="font-bold text-[#FF5A00]">Ingénierie Logicielle</span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] font-medium text-slate-500">Powered by Platvion</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};