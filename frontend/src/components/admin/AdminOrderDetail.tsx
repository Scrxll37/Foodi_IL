import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Bike, FileText, MapPin } from "lucide-react";
import { AdminCourier } from "../../types/adminTypes";
import { resolveAdminImageUrl, handleAdminImageError, DEFAULT_AVATAR } from "../../utils/adminImageUtils";

interface AdminOrderDetailProps {
  order: any;
  couriers: AdminCourier[];
  onBack: () => void;
  onOpenReceipt: (order: any) => void;
  onViewDriverDossier: (driverId: string) => void;
}

export const AdminOrderDetail: React.FC<AdminOrderDetailProps> = ({
  order,
  couriers,
  onBack,
  onOpenReceipt,
  onViewDriverDossier,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!order) return;

    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      if ((mapContainerRef.current as any)._leaflet_id) {
        delete (mapContainerRef.current as any)._leaflet_id;
      }

      const restLat = Number(order.shopLat) || 30.415;
      const restLng = Number(order.shopLng) || -9.562;
      const custLat = Number(order.lat) || 30.396;
      const custLng = Number(order.lng) || -9.559;
      const drvLat = Number(order.courierLat) || 30.405;
      const drvLng = Number(order.courierLng) || -9.555;

      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false,
        maxBounds: [
          [30.25, -9.75],
          [30.6, -9.4],
        ],
        maxBoundsViscosity: 1.0,
        minZoom: 11,
      }).setView([restLat, restLng], 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      // Restaurant Marker
      const restIcon = L.divIcon({
        className: "foodi-map-icon",
        html: `<div style="background:#FF5A00;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-weight:900;font-size:12px;">R</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      L.marker([restLat, restLng], { icon: restIcon })
        .addTo(map)
        .bindPopup(`<b>${order.restaurantName || "Restaurant"}</b><br/>Point de retrait`);

      // Customer Marker
      const custIcon = L.divIcon({
        className: "foodi-map-icon",
        html: `<div style="background:#0B1020;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-weight:900;font-size:12px;">C</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      L.marker([custLat, custLng], { icon: custIcon })
        .addTo(map)
        .bindPopup(`<b>Client : ${order.customerName || "Client"}</b><br/>${order.address || "Agadir"}`);

      // Courier Marker
      const drvIcon = L.divIcon({
        className: "foodi-map-icon",
        html: `<div style="background:#12A150;color:#fff;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-weight:900;font-size:12px;">L</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      L.marker([drvLat, drvLng], { icon: drvIcon })
        .addTo(map)
        .bindPopup(`<b>Livreur : ${order.courierName || "Coursier"}</b><br/>Position GPS live`);

      const latlngs: [number, number][] = [
        [drvLat, drvLng],
        [restLat, restLng],
        [custLat, custLng],
      ];
      L.polyline(latlngs, { color: "#FF5A00", weight: 4, dashArray: "6, 8" }).addTo(map);
      map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40] });

      mapInstanceRef.current = map;
      setTimeout(() => map.invalidateSize(), 150);
    }, 150);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (mapContainerRef.current && (mapContainerRef.current as any)._leaflet_id) {
        delete (mapContainerRef.current as any)._leaflet_id;
      }
    };
  }, [order]);

  if (!order) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-[#0B1020]/8 text-center space-y-3">
        <p className="font-black text-sm text-[#0B1020]">Commande introuvable.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-[#0B1020] text-white text-xs font-black cursor-pointer"
        >
          Retour aux commandes
        </button>
      </div>
    );
  }

  const renderStatusBadge = (status: string) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("livré") || s === "delivered") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-[#12A150] border border-[#12A150]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#12A150]" />
          Livrée
        </span>
      );
    }
    if (s.includes("cours") || s === "delivering" || s === "preparing" || s === "picked_up") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-50 text-blue-600 border border-blue-200">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          En cours de livraison
        </span>
      );
    }
    if (s.includes("annul") || s === "cancelled") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-600 border border-red-200">
          Annulée
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300/40">
        {order.statusLabel || order.status || "En attente"}
      </span>
    );
  };

  const matchedCourier = couriers.find(
    (c) => c.fullName.toLowerCase() === String(order.courierName || "").toLowerCase()
  );

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-mono font-black text-lg text-[#0B1020]">
              Commande #{order.id}
            </h2>
            {renderStatusBadge(order.status)}
          </div>
          <p className="text-xs text-[#7A8194] mt-1">
            {order.date} • Restaurant :{" "}
            <strong className="text-[#0B1020]">{order.restaurantName}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onOpenReceipt(order)}
            className="px-3.5 py-2 rounded-xl bg-[#FFF3EA] hover:bg-[#FF5A00] hover:text-white text-[#FF5A00] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ticket / Reçu</span>
          </button>
          <a
            href={`https://www.google.com/maps?q=${order.courierLat || 30.405},${
              order.courierLng || -9.555
            }`}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-emerald-50 text-[#12A150] hover:bg-emerald-100 text-xs font-black flex items-center gap-1.5 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Google Maps</span>
          </a>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors"
          >
            Retour
          </button>
        </div>
      </div>

      {/* Main Grid: Details + Leaflet Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-4">
          {/* Courier Card */}
          <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194] flex items-center gap-1.5">
              <Bike className="w-4 h-4 text-[#FF5A00]" />
              <span>Coursier Assigné</span>
            </h3>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={resolveAdminImageUrl(matchedCourier?.photoUrl, DEFAULT_AVATAR)}
                  alt="Livreur"
                  onError={(e) => handleAdminImageError(e, DEFAULT_AVATAR)}
                  className="w-12 h-12 rounded-2xl object-cover border border-[#0B1020]/10"
                />
                <div>
                  <p className="text-sm font-black text-[#0B1020]">
                    {order.courierName || "En attente d'assignation"}
                  </p>
                  <p className="text-xs text-[#7A8194]">
                    {order.courierPhone || "Téléphone non renseigné"}
                  </p>
                </div>
              </div>
              {matchedCourier && (
                <button
                  type="button"
                  onClick={() => onViewDriverDossier(matchedCourier.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black cursor-pointer transition-colors"
                >
                  Voir Dossier
                </button>
              )}
            </div>
          </div>

          {/* Customer & Address Card */}
          <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#FF5A00]" />
              <span>Client & Adresse</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF8F5]">
                <span className="text-[#7A8194] block">Client</span>
                <strong className="text-[#0B1020]">
                  {order.customerName || "Client Foodi"}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF8F5]">
                <span className="text-[#7A8194] block">Téléphone</span>
                <strong className="text-[#0B1020]">
                  {order.customerPhone || "Non renseigné"}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF8F5] sm:col-span-2">
                <span className="text-[#7A8194] block">Adresse Agadir</span>
                <strong className="text-[#0B1020]">{order.address}</strong>
              </div>
            </div>
          </div>

          {/* Items & Totals */}
          <div className="bg-white rounded-3xl p-5 border border-[#0B1020]/8 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194]">
              Articles & Règlement
            </h3>
            <div className="divide-y divide-[#0B1020]/6">
              {(order.items || []).map((it: any, iIdx: number) => (
                <div key={iIdx} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold">
                    <span className="text-[#FF5A00] font-black">{it.quantity}x</span> {it.name}
                  </span>
                  <span className="font-black">{it.price * it.quantity} DH</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#0B1020]/8 space-y-1 text-xs">
              <div className="flex justify-between text-[#7A8194]">
                <span>Sous-total plats</span>
                <strong className="text-[#0B1020]">
                  {order.subtotal ?? Math.max(0, order.total - (order.deliveryFee || 0))} DH
                </strong>
              </div>
              <div className="flex justify-between text-[#7A8194]">
                <span>Frais livraison (100% coursier)</span>
                <strong className="text-[#0B1020]">{order.deliveryFee ?? 0} DH</strong>
              </div>
              <div className="flex justify-between text-sm font-black text-[#FF5A00] pt-1">
                <span>Total TTC</span>
                <span>{order.total} DH</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Leaflet Map */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-3 border border-[#0B1020]/8 flex flex-col">
          <div className="px-3 py-2 flex items-center justify-between">
            <span className="text-xs font-black text-[#0B1020] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF5A00]" />
              Suivi GPS & Trajet en direct
            </span>
            <span className="text-[10px] font-bold text-[#7A8194]">
              Restaurant • Livreur • Client
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-[460px] rounded-2xl overflow-hidden mt-1 border border-[#0B1020]/6 z-0"
          />
        </div>
      </div>
    </div>
  );
};
