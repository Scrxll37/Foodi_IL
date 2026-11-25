import React from "react";
import { Link } from "react-router-dom";
import { Star, Clock, Heart, Store, MapPin } from "lucide-react";
import { Restaurant } from "../types";
import { useApp } from "../context/AppContext";

interface RestaurantCardProps {
  restaurant: Restaurant & {
    rating_cache?: number | string | null;
    reviews_count?: number | string | null;
    reviewCount?: number | string | null;
    reviews?: Array<{ restaurant_rating?: number }>;
  };
  animationIndex?: number;
  className?: string;
}

export const getRealRating = (res: any): { value: number | null; count: number } => {
  // 1. If full reviews array is present on detail object, compute directly from restaurant_rating
  if (Array.isArray(res?.reviews)) {
    const validRatings = res.reviews
      .map((rv: any) => Number(rv.restaurant_rating))
      .filter((n: number) => Number.isFinite(n) && n >= 1 && n <= 5);

    if (validRatings.length === 0) {
      return { value: null, count: 0 };
    }

    const avg =
      validRatings.reduce((sum: number, n: number) => sum + n, 0) / validRatings.length;
    return {
      value: Math.round(avg * 10) / 10,
      count: validRatings.length
    };
  }

  // 2. Otherwise read aggregated AVG(restaurant_rating) + COUNT(id) from /api/restaurants
  const count = Number(res?.reviews_count ?? res?.reviewCount ?? 0);
  const rawRating = Number(res?.rating ?? res?.rating_cache ?? 0);

  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(rawRating) || rawRating <= 0) {
    return { value: null, count: 0 };
  }

  return {
    value: Math.round(rawRating * 10) / 10,
    count
  };
};

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant: res,
  animationIndex = 0,
  className = ""
}) => {
  const { favorites, toggleFavorite } = useApp();

  const isFav = Array.isArray(favorites) && favorites.includes(res.slug);
  const isClosed = res.isOpen === false;
  const { value: realRating, count: reviewCount } = getRealRating(res);

  return (
    <Link
      to={`/restaurants/${res.slug}`}
      style={{ animationDelay: `${(animationIndex % 10) * 40}ms` }}
      className={`filter-card-animate foodi-card overflow-hidden group flex flex-col cursor-pointer bg-white ${className}`}
    >
      <div className="relative h-44 w-full bg-gradient-to-br from-[#1E293B] to-[#0F172A] overflow-hidden flex items-center justify-center">
        {res.cover ? (
          <img
            src={res.cover}
            alt={res.name}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
              isClosed ? "grayscale opacity-75" : ""
            }`}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <Store className="w-10 h-10 text-white/25" />
        )}

        {isClosed ? (
          <span className="absolute top-3 left-3 bg-red-600 text-white text-[11px] font-black px-2.5 py-1 rounded-lg">
            Fermé
          </span>
        ) : (
          res.badge && (
            <span className="absolute top-3 left-3 bg-[#0B1020]/85 backdrop-blur-sm text-white text-[11px] font-black px-2.5 py-1 rounded-lg">
              {res.badge}
            </span>
          )
        )}

        {res.isPromo && !isClosed && (
          <span className="absolute bottom-3 left-3 bg-[#FF5A00] text-white text-[11px] font-black px-2.5 py-1 rounded-lg shadow-sm">
            {res.promoLabel || "Offre Spéciale"}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(res.slug);
          }}
          className={`restaurant-card-fav-btn ${isFav ? "active" : ""}`}
          title="Favoris"
        >
          <Heart
            size={16}
            fill={isFav ? "#EF4444" : "none"}
            color={isFav ? "#EF4444" : "#94A3B8"}
            strokeWidth={2.2}
          />
        </button>

        <div className="restaurant-card-logo-carre flex items-center justify-center">
          {res.logo ? (
            <img
              src={res.logo}
              alt={res.name}
              className="restaurant-card-logo-img"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <span className="font-black text-sm text-[#FF5A00]">
              {res.name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-base text-[#0B1020] group-hover:text-[#FF5A00] transition-colors truncate">
              {res.name}
            </h3>

            {realRating !== null ? (
              <div className="flex items-center gap-1 bg-[#FFF3EA] text-[#FF5A00] px-2 py-0.5 rounded-md text-xs font-black shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#FF5A00]" />
                <span>{realRating.toFixed(1)}</span>
                <span className="text-[10px] font-bold text-[#7A8194]">({reviewCount})</span>
              </div>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#12A150] text-[10px] font-black shrink-0">
                Nouveau
              </span>
            )}
          </div>

          <p className="text-xs text-[#7A8194] mt-1 font-medium">{res.cuisine}</p>

          {res.neighborhood && (
            <p className="text-[11px] text-[#3B4256] mt-0.5 font-bold flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#FF5A00] shrink-0" />
              <span className="truncate">{res.neighborhood}, Agadir</span>
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-[#0B1020]/6 flex items-center justify-between text-xs text-[#3B4256]">
          <div className="flex items-center gap-1 font-medium">
            <Clock className="w-3.5 h-3.5 text-[#7A8194]" />
            <span>
              {res.deliveryTime ||
                `${res.avgPrepMinutes || 20}-${(res.avgPrepMinutes || 20) + 15} min`}
            </span>
          </div>

          <div className="font-extrabold text-[#d9690d]">
            {Number(res.deliveryFee) === 0
              ?  <div className="font-extrabold text-[#12A150]">
                0 DH
                </div>
              : `${res.deliveryFee} DH`}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default RestaurantCard;