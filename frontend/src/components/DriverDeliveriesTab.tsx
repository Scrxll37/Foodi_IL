import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Building2,
  MapPin,
  Download,
  ArrowLeft,
  CheckCircle2,
  Route,
  FileText
} from "lucide-react";
import { DeliveryHistoryItem } from "../types";

interface DriverDeliveriesTabProps {
  deliveries: DeliveryHistoryItem[];
  courierFullName: string;
  driverUserId?: string | number | null;
}

const API_BASE = (import.meta as any).env?.VITE_API_URL || "/api";

export const DriverDeliveriesTab: React.FC<DriverDeliveriesTabProps> = ({
  deliveries,
  courierFullName,
  driverUserId
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "in_transit" | "delivered">("all");
  const [selectedId, setSelectedId] = useState("");
  const [subTab, setSubTab] = useState<"info" | "docs">("info");
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");

  useEffect(() => {
    if (!selectedId && deliveries.length > 0) {
      setSelectedId(deliveries[0].id);
    }
  }, [deliveries, selectedId]);

  const filteredDeliveries = useMemo(() => {
    return deliveries.filter((d) => {
      const matchesFilter = filter === "all" ? true : d.status === filter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        d.id.toLowerCase().includes(q) ||
        d.loadNum.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.restaurantName.toLowerCase().includes(q) ||
        d.neighborhood.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [deliveries, filter, searchQuery]);

  const totals = useMemo(() => {
    const delivered = filteredDeliveries.filter((d) => d.status === "delivered");
    const totalEarned = delivered.reduce((sum, d) => sum + d.earned, 0);
    const totalKm = delivered.reduce((sum, d) => sum + d.distanceKmNum, 0);
    return {
      count: delivered.length,
      totalEarned,
      totalKm: totalKm.toFixed(1)
    };
  }, [filteredDeliveries]);

  const selectedDelivery =
    deliveries.find((d) => d.id === selectedId) || filteredDeliveries[0] || deliveries[0];

  const triggerBackendPdf = async (url: string, fallbackFilename: string) => {
    try {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          Accept: "application/pdf",
        },
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        console.error("PDF error:", response.status, errText);
        alert(`Impossible de générer le PDF (Erreur ${response.status}).`);
        return;
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fallbackFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      console.error("PDF download failed:", err);
      alert("Erreur réseau lors du téléchargement du PDF.");
    }
  };

  const handleDownloadReceiptPdf = (item: DeliveryHistoryItem) => {
    const params = new URLSearchParams({
      courier_name: courierFullName,
      load_num: item.loadNum,
      restaurant_name: item.restaurantName,
      restaurant_address: item.restaurantAddress,
      customer_name: item.customerName,
      customer_address: item.customerAddress,
      distance: item.distance,
      date_str: item.dateStr,
      time_str: item.time,
      status_label: item.statusLabel,
      earned: String(item.earned),
    });

    triggerBackendPdf(
      `${API_BASE}/driver/orders/${encodeURIComponent(item.id)}/receipt-pdf?${params.toString()}`,
      `Recu-Foodi-Course-${item.loadNum}.pdf`
    );
  };

  const handleDownloadStatementPdf = () => {
    if (filteredDeliveries.length === 0) return;
    const params = new URLSearchParams({
      courier_name: courierFullName,
      status: filter,
      order_ids: filteredDeliveries.map((d) => d.id).join(","),
    });
    if (driverUserId) params.set("user_id", String(driverUserId));

    triggerBackendPdf(
      `${API_BASE}/driver/statement-pdf?${params.toString()}`,
      `Releve-Revenus-Foodi.pdf`
    );
  };

  return (
    <main className="glovo-subpage-scroll">
      <div className="rev-page-wrap">
        <section className="rev-summary-banner">
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#94A3B8", textTransform: "uppercase" }}>
              Portefeuille & Activité
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 900, marginTop: 2 }}>Revenus & Historique</h2>
          </div>

          <div className="rev-summary-stats">
            <div className="rev-stat-box">
              <div className="rev-stat-lbl">Gains nets</div>
              <div className="rev-stat-val mint">+{totals.totalEarned}.00 MAD</div>
            </div>
            <div className="rev-stat-box">
              <div className="rev-stat-lbl">Livrées</div>
              <div className="rev-stat-val">{totals.count}</div>
            </div>
            <div className="rev-stat-box">
              <div className="rev-stat-lbl">Distance</div>
              <div className="rev-stat-val">{totals.totalKm} km</div>
            </div>
          </div>

          <button
            type="button"
            disabled={filteredDeliveries.length === 0}
            onClick={handleDownloadStatementPdf}
            className="glovo-export-btn"
          >
            <FileText size={15} color="#FF5A00" />
            <span>Relevé PDF</span>
          </button>
        </section>

        <div className="driver-logistics-container">
          <div className={`driver-logistics-list-col ${mobileView === "detail" ? "mobile-hidden" : ""}`}>
            <div className="driver-logistics-title-row">
              <h3 style={{ fontSize: 16, fontWeight: 900 }}>Courses ({filteredDeliveries.length})</h3>
            </div>

            <div className="driver-logistics-search-wrap">
              <Search size={15} className="driver-logistics-search-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Course, restaurant, client..."
                className="driver-logistics-search-input"
              />
            </div>

            <div className="driver-logistics-filters">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`driver-logistics-filter-btn ${filter === "all" ? "active" : ""}`}
              >
                Toutes ({deliveries.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("in_transit")}
                className={`driver-logistics-filter-btn ${filter === "in_transit" ? "active" : ""}`}
              >
                En cours ({deliveries.filter((d) => d.status === "in_transit").length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("delivered")}
                className={`driver-logistics-filter-btn ${filter === "delivered" ? "active" : ""}`}
              >
                Livrées ({deliveries.filter((d) => d.status === "delivered").length})
              </button>
            </div>

            <div className="driver-logistics-cards-list">
              {filteredDeliveries.length === 0 ? (
                <div style={{ padding: 28, textAlign: "center", color: "#7A8194", fontSize: 13 }}>
                  Aucune course trouvée.
                </div>
              ) : (
                filteredDeliveries.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      setMobileView("detail");
                    }}
                    className={`driver-logistics-card ${selectedId === item.id ? "selected" : ""}`}
                  >
                    <div className="driver-logistics-card-top">
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="driver-logistics-card-id">#{item.loadNum}</span>
                        <span style={{ fontSize: 11, color: "#64748B", fontWeight: 700 }}>
                          {item.dateStr} • {item.time}
                        </span>
                      </div>
                      <span className={`driver-logistics-badge ${item.status}`}>{item.statusLabel}</span>
                    </div>

                    <div className="driver-logistics-addresses">
                      <div className="driver-logistics-addr-row">
                        <Building2 size={13} color="#FF5A00" style={{ flexShrink: 0 }} />
                        <span>
                          <strong>De :</strong> {item.restaurantName}
                        </span>
                      </div>
                      <div className="driver-logistics-addr-row">
                        <MapPin size={13} color="#00A082" style={{ flexShrink: 0 }} />
                        <span>
                          <strong>Vers :</strong> {item.customerAddress}
                        </span>
                      </div>
                    </div>

                    <div className="driver-logistics-customer-row">
                      <div className="driver-logistics-cust-info">
                        <div className="driver-logistics-cust-avatar">{item.customerName.slice(0, 1)}</div>
                        <div>
                          <div className="driver-logistics-cust-name">{item.customerName}</div>
                          <div style={{ fontSize: 10, color: "#64748B", fontWeight: 700 }}>
                            {item.distance} • {item.duration}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span className="glovo-earned-pill">+{item.earned}.00 MAD</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadReceiptPdf(item);
                          }}
                          title="Télécharger le reçu PDF"
                          className="glovo-mini-dl-btn"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className={`driver-logistics-detail-col ${mobileView === "list" ? "mobile-hidden" : ""}`}>
            {selectedDelivery ? (
              <>
                <div className="driver-logistics-detail-header">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setMobileView("list")}
                      className="driver-logistics-back-btn mobile-only"
                    >
                      <ArrowLeft size={15} />
                      <span>Retour</span>
                    </button>

                    <span style={{ fontSize: 16, fontWeight: 900 }}>Course #{selectedDelivery.loadNum}</span>
                    <span className={`driver-logistics-badge ${selectedDelivery.status}`}>
                      {selectedDelivery.statusLabel}
                    </span>
                    <span className="glovo-earned-pill">+{selectedDelivery.earned}.00 MAD</span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <div className="driver-logistics-subtabs">
                      <button
                        type="button"
                        onClick={() => setSubTab("info")}
                        className={`driver-logistics-subtab-btn ${subTab === "info" ? "active" : ""}`}
                      >
                        Étapes
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubTab("docs")}
                        className={`driver-logistics-subtab-btn ${subTab === "docs" ? "active" : ""}`}
                      >
                        Reçu
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadReceiptPdf(selectedDelivery)}
                      className="glovo-pdf-btn"
                    >
                      <Download size={14} />
                      <span>Télécharger PDF</span>
                    </button>
                  </div>
                </div>

                <div className="driver-logistics-content-no-map">
                  {subTab === "docs" ? (
                    <div>
                      <div className="driver-receipt-badge-header">
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            backgroundColor: "#ECFDF5",
                            color: "#00A082",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center"
                          }}
                        >
                          <CheckCircle2 size={24} />
                        </div>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 900 }}>Reçu officiel de course</div>
                          <div style={{ fontSize: 12, color: "#7A8194" }}>
                            Course #{selectedDelivery.loadNum} • {selectedDelivery.dateStr} à{" "}
                            {selectedDelivery.time}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          backgroundColor: "#FAF8F5",
                          border: "1px solid rgba(11, 16, 32, 0.08)",
                          borderRadius: 16,
                          padding: 14,
                          marginTop: 14,
                          display: "flex",
                          flexDirection: "column",
                          gap: 8
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            fontSize: 11,
                            fontWeight: 900,
                            textTransform: "uppercase",
                            color: "#FF5A00"
                          }}
                        >
                          <Route size={14} />
                          <span>Trajet effectué</span>
                        </div>
                        <div style={{ fontSize: 13 }}>
                          <strong>Départ :</strong> {selectedDelivery.restaurantName} (
                          {selectedDelivery.restaurantAddress})
                        </div>
                        <div style={{ fontSize: 13 }}>
                          <strong>Arrivée :</strong> {selectedDelivery.customerName} —{" "}
                          {selectedDelivery.customerAddress}
                        </div>
                      </div>

                      <div className="driver-receipt-breakdown">
                        <div className="driver-receipt-line">
                          <span>Forfait prise en charge</span>
                          <strong>{selectedDelivery.baseFee.toFixed(2)} MAD</strong>
                        </div>
                        <div className="driver-receipt-line">
                          <span>Indemnité kilométrique ({selectedDelivery.distance})</span>
                          <strong>{selectedDelivery.distanceBonus.toFixed(2)} MAD</strong>
                        </div>
                        <div className="driver-receipt-total-line">
                          <span>Total crédité</span>
                          <strong style={{ color: "#00A082", fontSize: 18 }}>
                            +{selectedDelivery.earned.toFixed(2)} MAD
                          </strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 900, marginBottom: 12 }}>
                        Chronologie de la livraison
                      </div>
                      {selectedDelivery.steps.map((step, idx) => (
                        <div key={idx} className="driver-logistics-timeline-item">
                          <div className="driver-logistics-timeline-indicator">
                            <div className={`driver-logistics-timeline-circle ${step.status}`} />
                            {idx < selectedDelivery.steps.length - 1 && (
                              <div className="driver-logistics-timeline-stem" />
                            )}
                          </div>
                          <div>
                            <div className="driver-logistics-step-title">{step.title}</div>
                            <div className="driver-logistics-step-loc">{step.location}</div>
                            <div className="driver-logistics-step-time">{step.time}</div>
                          </div>
                        </div>
                      ))}

                      <div className="driver-summary-specs-grid">
                        <div className="driver-summary-spec-item">
                          <span className="driver-spec-label">Restaurant</span>
                          <strong className="driver-spec-val">{selectedDelivery.restaurantName}</strong>
                        </div>
                        <div className="driver-summary-spec-item">
                          <span className="driver-spec-label">Client</span>
                          <strong className="driver-spec-val">{selectedDelivery.customerName}</strong>
                        </div>
                        <div className="driver-summary-spec-item">
                          <span className="driver-spec-label">Distance</span>
                          <strong className="driver-spec-val">
                            {selectedDelivery.distance} ({selectedDelivery.duration})
                          </strong>
                        </div>
                        <div className="driver-summary-spec-item">
                          <span className="driver-spec-label">Gain</span>
                          <strong className="driver-spec-val" style={{ color: "#00A082", fontSize: 16 }}>
                            +{selectedDelivery.earned}.00 MAD
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div style={{ padding: 40, textAlign: "center", color: "#7A8194", fontSize: 13 }}>
                Sélectionnez une course pour afficher ses détails.
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};