import React, { useState } from "react";
import { Bell, Clock, ArrowRight, MapPin, X, FileText, User, PhoneCall } from "lucide-react";

interface DriverOffersModalProps {
  showOffers: boolean;
  incomingOffers: any[];
  onDeclineOffer: (offer: any) => void;
  onAcceptOffer: (offer: any) => void;
  isOrderDetailsOpen: boolean;
  activeOrder: any;
  onCloseOrderDetails: () => void;
}

export const DriverOffersModal: React.FC<DriverOffersModalProps> = ({
  showOffers,
  incomingOffers,
  onDeclineOffer,
  onAcceptOffer,
  isOrderDetailsOpen,
  activeOrder,
  onCloseOrderDetails
}) => {
  const [orderDetailsTab, setOrderDetailsTab] = useState<"order" | "customer">("order");

  return (
    <>
      {showOffers && incomingOffers.length > 0 && (
        <div className="driver-alerts-overlay">
          <div className="driver-alerts-stack">
            {incomingOffers.map((offer) => (
              <div key={offer.id} className="glovo-offer-card">
                <div className="driver-offer-timer-bar">
                  <div
                    className="driver-offer-timer-fill"
                    style={{ width: `${Math.min(100, (offer.remainingSeconds / 15) * 100)}%` }}
                  />
                </div>
                <div className="glovo-offer-body">
                  <div className="glovo-offer-top">
                    <div className="glovo-offer-badge">
                      <Bell size={15} />
                      <span>Nouvelle commande #{offer.id}</span>
                    </div>
                    <span className="driver-alert-countdown-chip">
                      <Clock size={13} />
                      <span>{offer.remainingSeconds}s</span>
                    </span>
                  </div>

                  <div className="glovo-offer-main">
                    {offer.restaurantLogo ? (
                      <img src={offer.restaurantLogo} alt={offer.restaurantName} className="glovo-offer-logo" />
                    ) : (
                      <div className="glovo-offer-logo-fallback">
                        {offer.restaurantName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="glovo-offer-rest">{offer.restaurantName}</div>
                      <div className="glovo-offer-route">
                        <span>{offer.shopNeighborhood || "Restaurant"}</span>
                        <ArrowRight size={13} />
                        <span>{offer.neighborhood}</span>
                      </div>
                    </div>
                    <div className="glovo-offer-fee">
                      +{offer.deliveryFee || 25} <span>MAD</span>
                    </div>
                  </div>

                  <div className="glovo-offer-chips">
                    <span>
                      <MapPin size={13} color="#FF5A00" />
                      {offer.distanceKm ? `${offer.distanceKm} km` : "Proche"}
                    </span>
                    <span>
                      <Clock size={13} color="#00A082" />
                      {offer.etaMinutes ? `~${offer.etaMinutes} min` : "Express"}
                    </span>
                  </div>

                  <div className="glovo-offer-actions">
                    <button
                      type="button"
                      onClick={() => onDeclineOffer(offer)}
                      className="glovo-offer-decline-btn"
                    >
                      Refuser
                    </button>
                    <button
                      type="button"
                      onClick={() => onAcceptOffer(offer)}
                      className="glovo-offer-accept-btn"
                    >
                      Accepter la course
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isOrderDetailsOpen && activeOrder && (
        <div className="driver-modal-overlay">
          <div className="driver-order-details-card">
            <div className="driver-order-details-header">
              <span className="driver-order-id-badge">Commande #{activeOrder.id}</span>
              <button type="button" onClick={onCloseOrderDetails} className="driver-modal-close-btn">
                <X size={20} />
              </button>
            </div>

            <div className="driver-modal-tabs">
              <button
                type="button"
                onClick={() => setOrderDetailsTab("order")}
                className={`driver-modal-tab-btn ${orderDetailsTab === "order" ? "active" : ""}`}
              >
                <FileText size={15} />
                <span>Commande</span>
              </button>
              <button
                type="button"
                onClick={() => setOrderDetailsTab("customer")}
                className={`driver-modal-tab-btn ${orderDetailsTab === "customer" ? "active" : ""}`}
              >
                <User size={15} />
                <span>Client</span>
              </button>
            </div>

            {orderDetailsTab === "order" ? (
              <div
                style={{
                  backgroundColor: "#FAF8F5",
                  padding: 14,
                  borderRadius: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8
                }}
              >
                {activeOrder.items && activeOrder.items.length > 0 ? (
                  activeOrder.items.map((it: any, idx: number) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13,
                        fontWeight: 700
                      }}
                    >
                      <span>
                        {it.quantity}x {it.name}
                      </span>
                      <span style={{ fontWeight: 900 }}>{it.price} MAD</span>
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: 13, color: "#64748B" }}>
                    Commande #{activeOrder.id} — {activeOrder.restaurantName}
                  </div>
                )}
              </div>
            ) : (
              <div className="driver-customer-card">
                <div className="driver-customer-header-row">
                  <div className="driver-customer-info-left">
                    <div className="driver-customer-avatar">
                      {(activeOrder.customerName || "C").slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="driver-customer-name">{activeOrder.customerName || "Client Foodi"}</div>
                      <div className="driver-customer-phone">
                        {activeOrder.customerPhone || "Non renseigné"}
                      </div>
                    </div>
                  </div>
                  {activeOrder.customerPhone && (
                    <a href={`tel:${activeOrder.customerPhone}`} className="driver-btn-call">
                      <PhoneCall size={16} />
                      <span>Appeler</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <button type="button" onClick={onCloseOrderDetails} className="glovo-primary-cta-btn">
              Fermer
            </button>
          </div>
        </div>
      )}
    </>
  );
};