import React, { useEffect, useState } from "react";
import { apiFetch, fetchOrders } from "../services/api";
import { useApp } from "../context/AppContext";

const THIRTY_MINUTES_MS = 30 * 60 * 1000;
const MAX_COMMENT_LENGTH = 20;

const RATING_TEXT: Record<number, string> = {
  0: "Non noté",
  1: "Mauvais",
  2: "Moyen",
  3: "Correct",
  4: "Très bien",
  5: "Excellent",
};

interface QueuedOrderReview {
  orderId: string;
  orderNumber: string;
  customerId: string | number;
  restaurantId: string | number | null;
  restaurantName: string;
  driverId: string | number | null;
  driverName: string;
  dueAt: number;
}

function filterShortComment(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\b(fuck|shit|bitch|asshole|pute|merde|connard|salope|fdp|nik)\b/gi, "***")
    .slice(0, MAX_COMMENT_LENGTH);
}

const GoogleStyleStars: React.FC<{
  value: number;
  onChange: (val: number) => void;
}> = ({ value, onChange }) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? value;

  return (
    <div className="flex items-center justify-between gap-2">
      <div
        className="flex items-center gap-0.5"
        onMouseLeave={() => setHovered(null)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= active;
          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star === value ? 0 : star)}
              aria-label={`Noter ${star} sur 5`}
              className="p-1 rounded-full transition-transform duration-150 ease-out hover:scale-125 active:scale-95 focus:outline-none"
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-7 w-7 transition-colors duration-150 ${
                  isFilled ? "text-[#FBBC04]" : "text-gray-300 hover:text-[#FDE293]"
                }`}
                fill="currentColor"
              >
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
              </svg>
            </button>
          );
        })}
      </div>
      <span className="text-[11px] font-semibold text-gray-500">
        {RATING_TEXT[active] ?? ""}
      </span>
    </div>
  );
};

export const GlobalOrderRatingWatcher: React.FC = () => {
  const { user } = useApp();

  const [activePrompt, setActivePrompt] = useState<QueuedOrderReview | null>(null);
  const [restaurantRating, setRestaurantRating] = useState<number>(0);
  const [restaurantComment, setRestaurantComment] = useState<string>("");
  const [driverRating, setDriverRating] = useState<number>(0);
  const [driverComment, setDriverComment] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedThanks, setSubmittedThanks] = useState<boolean>(false);

  const isClient = Boolean(user?.isLoggedIn && (user.role ?? "client") === "client");
  const currentUserId = String(user?.id ?? "");

  useEffect(() => {
    if (!isClient || !currentUserId) return;

    let cancelled = false;

    const discoverDeliveredOrders = async () => {
      try {
        const orders = await fetchOrders().catch(() => []);
        if (cancelled || !Array.isArray(orders)) return;

        for (const item of orders) {
          const o = item as Record<string, any>;
          const raw = String(
            o.rawStatus ?? o.status ?? o.delivery_status ?? ""
          ).toLowerCase();
          const isDelivered =
            raw === "completed" || raw === "delivered" || raw.includes("livré");

          if (!isDelivered) continue;

          const oid = String(o.id ?? o.order_number ?? "");
          if (!oid) continue;

          const doneKey = `foodi_review_done_${currentUserId}_${oid}`;
          const queueKey = `foodi_review_queue_${currentUserId}_${oid}`;

          if (localStorage.getItem(doneKey) || localStorage.getItem(queueKey)) {
            continue;
          }

          const deliveredRaw = o.deliveredAt ?? o.delivered_at;
          const deliveredTs = deliveredRaw ? Date.parse(String(deliveredRaw)) : NaN;
          const baseTime = Number.isFinite(deliveredTs) ? deliveredTs : Date.now();

          const resolvedDriverId =
            o.driverId ??
            o.driver_id ??
            o.courierId ??
            o.courier_id ??
            o.driver?.id ??
            o.courier?.id ??
            null;

          const resolvedDriverName = String(
            o.courierName ??
              o.courier_name ??
              o.driverName ??
              o.driver_name ??
              o.driver?.name ??
              o.courier?.name ??
              "Coursier Foodi"
          );

          const queued: QueuedOrderReview = {
            orderId: oid,
            orderNumber: String(o.orderNumber ?? o.order_number ?? o.id),
            customerId: currentUserId,
            restaurantId: o.restaurantId ?? o.restaurant_id ?? o.restaurant?.id ?? null,
            restaurantName: String(
              o.restaurantName ?? o.restaurant_name ?? o.restaurant?.name ?? "Restaurant"
            ),
            driverId: resolvedDriverId,
            driverName: resolvedDriverName,
            dueAt: baseTime + THIRTY_MINUTES_MS,
          };

          localStorage.setItem(queueKey, JSON.stringify(queued));
        }
      } catch {
      }
    };

    discoverDeliveredOrders();
    const pollId = window.setInterval(discoverDeliveredOrders, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [isClient, currentUserId]);

  useEffect(() => {
    if (!isClient || !currentUserId) return;

    const checkDueReviews = () => {
      if (activePrompt) return;

      const prefix = `foodi_review_queue_${currentUserId}_`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(prefix)) continue;

        try {
          const item = JSON.parse(localStorage.getItem(key) || "null") as QueuedOrderReview | null;
          if (!item || !item.dueAt) {
            localStorage.removeItem(key);
            continue;
          }

          if (Date.now() >= item.dueAt) {
            setRestaurantRating(0);
            setRestaurantComment("");
            setDriverRating(0);
            setDriverComment("");
            setSubmittedThanks(false);
            setActivePrompt(item);
            break;
          }
        } catch {
          localStorage.removeItem(key);
        }
      }
    };

    checkDueReviews();
    const timerId = window.setInterval(checkDueReviews, 2000);

    return () => window.clearInterval(timerId);
  }, [isClient, currentUserId, activePrompt]);

  const markQueueFinished = (orderId: string) => {
    localStorage.removeItem(`foodi_review_queue_${currentUserId}_${orderId}`);
    localStorage.setItem(`foodi_review_done_${currentUserId}_${orderId}`, "1");
  };

  const handleCloseWithoutRating = () => {
    if (activePrompt) {
      markQueueFinished(activePrompt.orderId);
    }
    setActivePrompt(null);
    setSubmittedThanks(false);
  };

  const hasAnyRating = restaurantRating >= 1 || driverRating >= 1;

  const handleSubmitCombinedReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrompt || !hasAnyRating) return;

    const cleanRestComment =
      restaurantRating >= 1 ? filterShortComment(restaurantComment).trim() : "";
    const cleanDriverComment =
      driverRating >= 1 ? filterShortComment(driverComment).trim() : "";

    setSubmitting(true);
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          order_id: activePrompt.orderId,
          driver_id: activePrompt.driverId,
          restaurant_rating: restaurantRating >= 1 ? restaurantRating : null,
          restaurant_comment: restaurantRating >= 1 && cleanRestComment ? cleanRestComment : null,
          driver_rating: driverRating >= 1 ? driverRating : null,
          driver_comment: driverRating >= 1 && cleanDriverComment ? cleanDriverComment : null,
        }),
      });

      markQueueFinished(activePrompt.orderId);
      setSubmittedThanks(true);
      window.setTimeout(() => {
        setActivePrompt(null);
        setSubmittedThanks(false);
      }, 1600);
    } finally {
      setSubmitting(false);
    }
  };

  if (!activePrompt) return null;

  return (
    <>
      <style>{`
        @keyframes foodiFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes foodiScaleUp {
          from { opacity: 0; transform: translateY(12px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .foodi-fade-in { animation: foodiFadeIn 180ms ease-out forwards; }
        .foodi-scale-up { animation: foodiScaleUp 240ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>

      <div className="foodi-fade-in fixed inset-0 z-[9999] flex items-center justify-center bg-[#0B1020]/50 backdrop-blur-[2px] p-4">
        <form
          onSubmit={handleSubmitCombinedReview}
          className="foodi-scale-up w-full max-w-md rounded-3xl border border-gray-200/80 bg-[#FAF8F5] p-6 shadow-2xl space-y-4"
        >
          {submittedThanks ? (
            <div className="py-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 text-xl font-bold">
                ✓
              </div>
              <h4 className="text-base font-extrabold text-[#0B1020]">
                Thank you for your feedback!
              </h4>
              <p className="text-xs text-gray-500">
                Votre avis a bien été enregistré.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Votre avis compte
                  </span>
                  <h3 className="mt-1.5 text-lg font-extrabold text-[#0B1020]">
                    Évaluez votre commande
                  </h3>
                  <p className="text-xs text-gray-500">
                    Commande #{activePrompt.orderNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseWithoutRating}
                  aria-label="Fermer"
                  className="rounded-full p-1.5 text-gray-400 hover:bg-gray-200/60 hover:text-[#0B1020] transition"
                >
                  ✕
                </button>
              </div>

              {/* 1. Restaurant Section (Top) */}
              <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0B1020]">
                    Restaurant • {activePrompt.restaurantName}
                  </span>
                  <span className="text-[11px] text-gray-400">Optionnel</span>
                </div>

                <GoogleStyleStars
                  value={restaurantRating}
                  onChange={setRestaurantRating}
                />

                <div className="space-y-1">
                  <input
                    type="text"
                    maxLength={MAX_COMMENT_LENGTH}
                    value={restaurantComment}
                    onChange={(e) =>
                      setRestaurantComment(filterShortComment(e.target.value))
                    }
                    placeholder="Avis restaurant (max 20 car.)..."
                    className="w-full rounded-xl border border-gray-200 bg-[#FAF8F5]/60 px-3 py-2 text-xs text-[#0B1020] placeholder:text-gray-400 focus:border-[#0B1020] focus:bg-white focus:outline-none transition"
                  />
                  <div className="flex justify-end text-[10px] text-gray-400">
                    {restaurantComment.length}/{MAX_COMMENT_LENGTH}
                  </div>
                </div>
              </div>

              {/* 2. Driver Section (Bottom) */}
              <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0B1020]">
                    Livreur • {activePrompt.driverName}
                  </span>
                  <span className="text-[11px] text-gray-400">Optionnel</span>
                </div>

                <GoogleStyleStars
                  value={driverRating}
                  onChange={setDriverRating}
                />

                <div className="space-y-1">
                  <input
                    type="text"
                    maxLength={MAX_COMMENT_LENGTH}
                    value={driverComment}
                    onChange={(e) =>
                      setDriverComment(filterShortComment(e.target.value))
                    }
                    placeholder="Avis livreur (max 20 car.)..."
                    className="w-full rounded-xl border border-gray-200 bg-[#FAF8F5]/60 px-3 py-2 text-xs text-[#0B1020] placeholder:text-gray-400 focus:border-[#0B1020] focus:bg-white focus:outline-none transition"
                  />
                  <div className="flex justify-end text-[10px] text-gray-400">
                    {driverComment.length}/{MAX_COMMENT_LENGTH}
                  </div>
                </div>
              </div>

              {/* Single Submit Button */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseWithoutRating}
                  className="rounded-xl px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-200/60 transition"
                >
                  Ignorer
                </button>
                <button
                  type="submit"
                  disabled={submitting || !hasAnyRating}
                  className="rounded-xl bg-[#0B1020] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#19223c] active:scale-95 transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {submitting ? "Envoi..." : "Publier"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
};