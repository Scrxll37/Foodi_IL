import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Star,
  Clock,
  Bike,
  Heart,
  Plus,
  X,
  Flame,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  Info,
  ThumbsUp,
  Store,
  Search,
  MessageSquareQuote,
  AlertCircle,
  Loader2
} from "lucide-react";
import { HomeHeader } from "../components/HomeHeader";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { DishModal } from "../components/DishModal";
import { Footer } from "../components/Footer";
import { getRealRating } from "../components/RestaurantCard";
import { fetchRestaurant, getStoredRestaurant } from "../services/api";
import { Restaurant, Dish } from "../types";
import { useApp } from "../context/AppContext";

const MAX_QTY_PER_DISH = 10;
const MAX_DISTINCT_ITEMS_PER_RESTAURANT = 10;
const SLUG_REGEX = /^[a-z0-9-]+$/i;

const getDishFallbackDescription = (dishName: string, categoryName: string): string => {
  const d = dishName.toLowerCase();
  const c = categoryName.toLowerCase();
  if (c.includes("menu") || d.includes("menu") || d.includes("best of")) {
    return "Servi avec frites dorées croustillantes et une boisson rafraîchissante au choix.";
  }
  if (d.includes("burger") || c.includes("burger")) {
    return "Steak savoureux, salade fraîche, cornichons croquants et sauce spéciale dans un pain moelleux.";
  }
  if (d.includes("chicken") || d.includes("poulet") || d.includes("crispy")) {
    return "Filet de poulet croustillant, salade iceberg et sauce onctueuse dans un pain toasté.";
  }
  if (d.includes("tasty")) {
    return "Viande tendre, fromage fondu emmental et sauce grillée fumée signature.";
  }
  if (d.includes("tacos") || c.includes("tacos")) {
    return "Garni de viande marinée, frites croustillantes et sauce fromagère crémeuse.";
  }
  if (d.includes("pizza") || c.includes("pizza")) {
    return "Garniture généreuse, sauce tomate assaisonnée et fromage mozzarella gratiné.";
  }
  if (c.includes("boisson") || d.includes("coca") || d.includes("sprite") || d.includes("fanta")) {
    return "Boisson rafraîchissante servie bien fraîche.";
  }
  if (c.includes("dessert") || d.includes("mcflurry") || d.includes("sundae") || d.includes("glace")) {
    return "Douceur onctueuse et gourmande à déguster bien fraîche.";
  }
  if (c.includes("side") || d.includes("frite") || d.includes("nuggets")) {
    return "Croustillant et doré à point, parfait pour accompagner votre repas.";
  }
  return "Préparé avec des ingrédients frais de qualité supérieure.";
};

export const RestaurantDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { cart, addToCart, user, favorites, toggleFavorite } = useApp();

  const safeSlug = useMemo(() => {
    if (!slug) return "";
    const trimmed = slug.trim();
    return SLUG_REGEX.test(trimmed) ? trimmed : "";
  }, [slug]);

  const [restaurant, setRestaurant] = useState<Restaurant | null>(() => {
    if (safeSlug) {
      const cached = getStoredRestaurant(safeSlug);
      if (cached && Array.isArray(cached.categories) && cached.categories.length > 0) {
        return cached;
      }
    }
    return null;
  });

  const [pageLoading, setPageLoading] = useState<boolean>(() => !restaurant);
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [dishSearch, setDishSearch] = useState<string>("");
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [cartLimitError, setCartLimitError] = useState<string>("");

  const menuTopRef = useRef<HTMLDivElement | null>(null);
  const lastAddTimestampRef = useRef<number>(0);

  const loadRestaurantData = useCallback(() => {
    if (!safeSlug) {
      setPageLoading(false);
      return;
    }
    fetchRestaurant(safeSlug)
      .then((data) => {
        if (data && data.name) {
          setRestaurant(data);
          setCoverFailed(false);
          setLogoFailed(false);
        }
      })
      .catch(() => {
        // Keep cached data if backend is unreachable
      })
      .finally(() => {
        setPageLoading(false);
      });
  }, [safeSlug]);

  useEffect(() => {
    loadRestaurantData();
    window.addEventListener("focus", loadRestaurantData);
    return () => window.removeEventListener("focus", loadRestaurantData);
  }, [loadRestaurantData]);

  // Auto-dismiss cart limit alert after 4 seconds
  useEffect(() => {
    if (!cartLimitError) return;
    const timer = setTimeout(() => setCartLimitError(""), 4000);
    return () => clearTimeout(timer);
  }, [cartLimitError]);

  // Cart items belonging to this restaurant
  const restaurantCartItems = useMemo(() => {
    if (!restaurant || !Array.isArray(cart)) return [];
    return cart.filter((item) => String(item.restaurantId) === String(restaurant.id));
  }, [cart, restaurant]);

  // Quantity per dishId in the cart for this restaurant
  const dishQuantityMap = useMemo(() => {
    const map: Record<string, number> = {};
    restaurantCartItems.forEach((item) => {
      const key = String(item.dishId);
      map[key] = (map[key] || 0) + Number(item.quantity || 1);
    });
    return map;
  }, [restaurantCartItems]);

  const distinctRestaurantItemsCount = useMemo(() => {
    return Object.keys(dishQuantityMap).length;
  }, [dishQuantityMap]);

  // Real DB rating & review count from `reviews` table
  const { value: realRating, count: verifiedReviewCount } = useMemo(
    () => getRealRating(restaurant),
    [restaurant]
  );

  const satisfactionRate = useMemo(() => {
    if (realRating === null || verifiedReviewCount <= 0) return null;
    const score = Math.round((realRating / 5) * 100);
    return Math.min(100, Math.max(20, score));
  }, [realRating, verifiedReviewCount]);

  const restaurantReviews = useMemo(() => {
    const raw = (restaurant as any)?.reviews;
    return Array.isArray(raw) ? raw : [];
  }, [restaurant]);

  const allDishes = useMemo(() => {
    if (!restaurant || !Array.isArray(restaurant.categories)) return [];
    const list: Dish[] = [];
    restaurant.categories.forEach((cat) => {
      if (Array.isArray(cat.dishes)) {
        cat.dishes.forEach((d) => list.push(d));
      }
    });
    return list;
  }, [restaurant]);

  const promoDishes = useMemo(() => {
    return allDishes.filter((d) => (d.promoPrice && d.promoPrice > 0) || d.isPopular);
  }, [allDishes]);

  const isClosed = restaurant?.isOpen === false;

  const handleDishClick = (dish: Dish, source?: HTMLElement | null) => {
    if (isClosed || dish.isAvailable === false || !restaurant) return;

    // Anti-spam throttle (200ms)
    const now = Date.now();
    if (now - lastAddTimestampRef.current < 200) return;
    lastAddTimestampRef.current = now;

    if (!user.isLoggedIn) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    const dishKey = String(dish.id);
    const currentDishQty = dishQuantityMap[dishKey] || 0;
    const isNewDistinctItem = currentDishQty === 0;

    // Rule 1: Max 10 distinct items per restaurant
    if (isNewDistinctItem && distinctRestaurantItemsCount >= MAX_DISTINCT_ITEMS_PER_RESTAURANT) {
      setCartLimitError(
        `Limite atteinte : vous ne pouvez pas ajouter plus de ${MAX_DISTINCT_ITEMS_PER_RESTAURANT} articles différents pour ce restaurant.`
      );
      return;
    }

    // Rule 2: Max 10 quantity per item
    if (currentDishQty >= MAX_QTY_PER_DISH) {
      setCartLimitError(
        `Quantité maximale atteinte : maximum ${MAX_QTY_PER_DISH} unités par article.`
      );
      return;
    }

    setCartLimitError("");

    if (dish.hasOptions) {
      setSelectedDish(dish);
      return;
    }

    const rawPrice =
      dish.promoPrice && Number(dish.promoPrice) > 0
        ? Number(dish.promoPrice)
        : Number(dish.price);
    const safePrice = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;

    addToCart(
      {
        dishId: dish.id,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        name: dish.name,
        price: safePrice,
        image: dish.image,
        quantity: 1
      },
      source
    );
  };

  const scrollToCategory = (catId: string) => {
    setActiveCategoryId(catId);
    setDishSearch("");

    requestAnimationFrame(() => {
      if (menuTopRef.current) {
        const headerOffset = window.innerWidth < 1024 ? 132 : 96;
        const elementTop =
          menuTopRef.current.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
          top: Math.max(0, elementTop),
          behavior: "smooth"
        });
      }
    });
  };

  const isFav = useMemo(() => {
    if (!restaurant?.slug || !Array.isArray(favorites)) return false;
    return favorites.includes(restaurant.slug);
  }, [restaurant?.slug, favorites]);

  const displayedCategories = useMemo(() => {
    if (!restaurant || !Array.isArray(restaurant.categories)) return [];

    let baseCategories = restaurant.categories;
    if (activeCategoryId === "promotions") {
      baseCategories = [
        {
          id: "promotions",
          name: "Promotions & Vedettes",
          description: "Profitez des offres spéciales et réductions du moment.",
          dishes: promoDishes
        }
      ];
    } else if (activeCategoryId !== "all") {
      baseCategories = restaurant.categories.filter((cat) => cat.id === activeCategoryId);
    }

    const q = dishSearch.trim().toLowerCase();
    if (!q) return baseCategories;

    return baseCategories
      .map((cat) => ({
        ...cat,
        dishes: cat.dishes.filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            (d.description || "").toLowerCase().includes(q)
        )
      }))
      .filter((cat) => cat.dishes.length > 0);
  }, [restaurant, activeCategoryId, promoDishes, dishSearch]);

  // Simple, fast loading screen
  if (pageLoading && !restaurant) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between">
        <HomeHeader showBackButton />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 py-20">
          <Loader2 className="w-8 h-8 text-[#FF5A00] animate-spin" />
          <p className="text-xs font-bold text-[#7A8194]">Chargement du menu...</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (!restaurant || !restaurant.id || !Array.isArray(restaurant.categories)) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between">
        <div>
          <HomeHeader showBackButton />
          <main className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center mx-auto">
              <Store className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-black text-[#0B1020]">Restaurant introuvable</h1>
            <p className="text-xs text-[#7A8194]">
              Cet établissement n'est plus disponible ou le lien est incorrect.
            </p>
            <button
              type="button"
              onClick={() => navigate("/restaurants")}
              className="px-5 py-2.5 rounded-xl bg-[#FF5A00] text-white text-xs font-black cursor-pointer hover:bg-[#E04F00] transition-colors"
            >
              Voir tous les restaurants
            </button>
          </main>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between">
      <div>
        <HomeHeader showBackButton />

        <main className="max-w-[1380px] mx-auto px-0 sm:px-6 pt-0 sm:pt-4 space-y-5 sm:space-y-6 pb-24 md:pb-16">
          {/* Restaurant Hero Banner */}
          <div className="relative rounded-none sm:rounded-3xl overflow-hidden shadow-lg border-b sm:border border-[#0B1020]/8 bg-[#0B1020]">
            <div className="relative w-full h-56 sm:h-72 md:h-88 overflow-hidden">
              {restaurant.cover && !coverFailed ? (
                <>
                  <img
                    src={restaurant.cover}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-40 pointer-events-none"
                  />
                  <img
                    src={restaurant.cover}
                    alt={restaurant.name}
                    className={`relative z-10 w-full h-full object-cover object-center ${
                      isClosed ? "grayscale opacity-75" : ""
                    }`}
                    onError={() => setCoverFailed(true)}
                  />
                </>
              ) : (
                <div className="relative z-10 w-full h-full bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#FF5A00]/40 flex items-center justify-center">
                  <Store className="w-16 h-16 text-white/20" />
                </div>
              )}

              <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 via-black/30 to-transparent z-20 pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-20 pointer-events-none" />

              <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-full shadow-md border border-white/60 z-30">
                <button
                  type="button"
                  onClick={() => setIsInfoModalOpen(true)}
                  className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-700 transition-colors cursor-pointer"
                  title="Informations du restaurant"
                >
                  <Info className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => toggleFavorite(restaurant.slug)}
                  className={`restaurant-card-fav-btn ${isFav ? "active" : ""}`}
                  title="Favoris"
                  style={{ position: "static", transform: "none", boxShadow: "none" }}
                >
                  <Heart
                    size={16}
                    fill={isFav ? "#EF4444" : "none"}
                    color={isFav ? "#EF4444" : "#94A3B8"}
                    strokeWidth={2.2}
                  />
                </button>
              </div>

              <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:left-6 sm:right-6 sm:bottom-5 flex items-end justify-between gap-3.5 z-20">
                <div className="flex items-end gap-3 sm:gap-3.5 min-w-0 flex-1">
                  <div
                    onClick={() => setIsInfoModalOpen(true)}
                    className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-white p-1.5 shadow-2xl border-2 border-white shrink-0 flex items-center justify-center overflow-hidden transition-transform hover:scale-105 cursor-pointer"
                    title="En savoir plus sur le restaurant"
                  >
                    {restaurant.logo && !logoFailed ? (
                      <img
                        src={restaurant.logo}
                        alt={restaurant.name}
                        className="w-full h-full object-contain"
                        onError={() => setLogoFailed(true)}
                      />
                    ) : (
                      <span className="text-xl font-black text-[#FF5A00]">
                        {restaurant.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="text-white pb-0.5 min-w-0 flex-1">
                    <div
                      onClick={() => setIsInfoModalOpen(true)}
                      className="flex items-center gap-1.5 group cursor-pointer w-fit max-w-full hover:opacity-95 transition-opacity"
                      title="Voir les détails et avis vérifiés"
                    >
                      <h1 className="text-lg sm:text-2xl md:text-3xl font-black tracking-tight leading-tight text-white drop-shadow-md truncate">
                        {restaurant.name}
                      </h1>
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-white/90 drop-shadow-md shrink-0 group-hover:translate-x-1 transition-transform" />
                    </div>

                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white/95 drop-shadow-xs mt-1 flex-wrap">
                      {isClosed && (
                        <>
                          <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase">
                            Fermé
                          </span>
                          <span className="text-white/50">•</span>
                        </>
                      )}

                      {realRating !== null && verifiedReviewCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => setIsInfoModalOpen(true)}
                          className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-[#FF5A00] text-[#FF5A00] shrink-0" />
                          <span className="font-black text-white">{realRating.toFixed(1)}</span>
                          {satisfactionRate !== null && (
                            <span className="text-emerald-300 font-extrabold text-[11px]">
                              ({satisfactionRate}%)
                            </span>
                          )}
                          <span className="text-white/80 font-normal text-[11px] sm:text-xs">
                            - {verifiedReviewCount.toLocaleString()} avis
                          </span>
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase">
                          Nouveau
                        </span>
                      )}

                      <span className="text-white/50">•</span>
                      <span className="text-white/90 font-medium truncate text-[11px] sm:text-xs">
                        {restaurant.cuisine}
                        {restaurant.neighborhood ? ` • ${restaurant.neighborhood}, Agadir` : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="hidden lg:flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/20 text-white shadow-lg">
                    <Clock className="w-4 h-4 text-[#FF5A00] shrink-0" />
                    <span className="text-xs font-black tracking-tight">
                      {restaurant.avgPrepMinutes || 20}-{(restaurant.avgPrepMinutes || 20) + 15} min
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/20 text-white shadow-lg">
                    <Bike className="w-4 h-4 text-[#FF5A00] shrink-0" />
                    <span className="text-xs font-black tracking-tight">
                      {restaurant.deliveryFee === 0
                        ? "Livraison gratuite"
                        : `${restaurant.deliveryFee} DH frais`}
                    </span>
                  </div>

                  {restaurant.promoLabel && (
                    <div className="flex items-center gap-1.5 bg-[#FF5A00] px-3.5 py-2 rounded-2xl text-white text-xs font-black shadow-lg">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>{restaurant.promoLabel}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsInfoModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-white/20 hover:bg-white/30 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/30 transition-all cursor-pointer shrink-0 shadow-lg"
                    title="Informations & Avis vérifiés"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Infos & Avis</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white/80" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Closed Banner */}
          {isClosed && (
            <div className="mx-3 sm:mx-0 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center justify-between gap-3">
              <span>
                Cet établissement est actuellement fermé et n'accepte pas de nouvelles commandes.
              </span>
            </div>
          )}

          {/* Cart Limit Toast / Banner */}
          {cartLimitError && (
            <div className="mx-3 sm:mx-0 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{cartLimitError}</span>
              </div>
              <button
                type="button"
                onClick={() => setCartLimitError("")}
                className="text-amber-700 hover:text-amber-950 p-1 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Mobile Info Bar */}
          <div className="px-3 sm:px-0 lg:hidden">
            <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-4 border border-[#0B1020]/8 shadow-xs flex items-center justify-between gap-2.5 flex-wrap">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 bg-[#FAF8F5] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#0B1020]/6 text-[#0F172A]">
                  <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF5A00] shrink-0" />
                  <span className="text-xs font-extrabold tracking-tight">
                    {restaurant.avgPrepMinutes || 20}-{(restaurant.avgPrepMinutes || 20) + 15} min
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-[#FAF8F5] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#0B1020]/6 text-[#0F172A]">
                  <Bike className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF5A00] shrink-0" />
                  <span className="text-xs font-extrabold tracking-tight">
                    {restaurant.deliveryFee === 0
                      ? "Livraison gratuite"
                      : `${restaurant.deliveryFee} DH`}
                  </span>
                </div>

                {restaurant.promoLabel && (
                  <div className="flex items-center gap-1.5 bg-[#FFF3EA] text-[#FF5A00] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black">
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span>{restaurant.promoLabel}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsInfoModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#FF5A00] bg-[#FAF8F5] hover:bg-neutral-100 px-3 py-1.5 rounded-xl border border-[#0B1020]/6 transition-all cursor-pointer shrink-0"
                title="Informations & Avis vérifiés"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Infos & Avis</span>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
              </button>
            </div>
          </div>

          {/* Mobile Sticky Category Pills */}
          <div className="lg:hidden sticky top-[68px] z-30 bg-[#FAF8F5]/95 backdrop-blur-md py-2.5 px-3 sm:px-0 border-y border-[#0B1020]/8">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => scrollToCategory("all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wide transition-all shrink-0 cursor-pointer ${
                  activeCategoryId === "all"
                    ? "bg-[#FF5A00] text-white shadow-md shadow-[#FF5A00]/30"
                    : "bg-white text-neutral-700 border border-[#0B1020]/10 hover:border-[#FF5A00]/40"
                }`}
              >
                Tous ({allDishes.length})
              </button>

              {promoDishes.length > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToCategory("promotions")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wide transition-all shrink-0 cursor-pointer ${
                    activeCategoryId === "promotions"
                      ? "bg-[#DC2626] text-white shadow-md shadow-[#DC2626]/30"
                      : "bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3]"
                  }`}
                >
                  % Promotions ({promoDishes.length})
                </button>
              )}

              {restaurant.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => scrollToCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wide transition-all shrink-0 cursor-pointer ${
                    activeCategoryId === cat.id
                      ? "bg-[#FF5A00] text-white shadow-md shadow-[#FF5A00]/30"
                      : "bg-white text-neutral-700 border border-[#0B1020]/10 hover:border-[#FF5A00]/40"
                  }`}
                >
                  {cat.name} ({cat.dishes.length})
                </button>
              ))}
            </div>
          </div>

          {/* Menu Grid */}
          <div
            ref={menuTopRef}
            className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start px-3 sm:px-0"
          >
            <aside className="hidden lg:block lg:col-span-1 sticky top-24 space-y-2">
              <div className="p-4 rounded-3xl bg-white border border-[#0B1020]/8 shadow-xs space-y-1.5">
                <div className="px-3 py-1.5 flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-[#7A8194] tracking-wider">
                    Menu du Restaurant
                  </span>
                  {distinctRestaurantItemsCount > 0 && (
                    <span className="text-[10px] font-extrabold text-[#FF5A00] bg-[#FFF3EA] px-2 py-0.5 rounded-full">
                      {distinctRestaurantItemsCount}/{MAX_DISTINCT_ITEMS_PER_RESTAURANT}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => scrollToCategory("all")}
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-extrabold text-left flex flex-col gap-0.5 transition-all cursor-pointer ${
                    activeCategoryId === "all"
                      ? "bg-[#FFF3EA] text-[#FF5A00] border border-[#FF5A00]/30 shadow-2xs"
                      : "text-[#3B4256] hover:bg-[#FAF8F5] border border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span>Tous les plats</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-black ${
                        activeCategoryId === "all"
                          ? "bg-[#FF5A00] text-white"
                          : "bg-[#0B1020]/5 text-[#7A8194]"
                      }`}
                    >
                      {allDishes.length}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#7A8194] font-medium line-clamp-1">
                    Découvrez l'intégralité de la carte
                  </span>
                </button>

                {promoDishes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToCategory("promotions")}
                    className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-extrabold text-left flex flex-col gap-0.5 transition-all cursor-pointer ${
                      activeCategoryId === "promotions"
                        ? "bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3]"
                        : "text-[#3B4256] hover:bg-[#FAF8F5] border border-transparent"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>Promotions</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-black bg-[#DC2626] text-white">
                        {promoDishes.length}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#DC2626]/80 font-medium line-clamp-1">
                      Offres spéciales et réductions
                    </span>
                  </button>
                )}

                {restaurant.categories.map((cat) => {
                  const active = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => scrollToCategory(cat.id)}
                      className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-extrabold text-left flex flex-col gap-0.5 transition-all cursor-pointer ${
                        active
                          ? "bg-[#FFF3EA] text-[#FF5A00] border border-[#FF5A00]/30 shadow-2xs"
                          : "text-[#3B4256] hover:bg-[#FAF8F5] border border-transparent"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="truncate">{cat.name}</span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-black shrink-0 ${
                            active
                              ? "bg-[#FF5A00] text-white"
                              : "bg-[#0B1020]/5 text-[#7A8194]"
                          }`}
                        >
                          {cat.dishes.length}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="lg:col-span-3 space-y-6">
              {/* In-menu Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#7A8194] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={80}
                  value={dishSearch}
                  onChange={(e) => setDishSearch(e.target.value)}
                  placeholder={`Rechercher un plat chez ${restaurant.name}...`}
                  className="w-full h-11 pl-11 pr-10 rounded-2xl bg-white border border-[#0B1020]/10 text-xs font-bold text-[#0B1020] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FF5A00] transition-colors"
                />
                {dishSearch && (
                  <button
                    type="button"
                    onClick={() => setDishSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {displayedCategories.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white border border-[#0B1020]/8 text-center space-y-2">
                  <p className="text-sm font-black text-[#0B1020]">Aucun plat trouvé</p>
                  <p className="text-xs text-[#7A8194]">
                    {dishSearch
                      ? `Aucun plat ne correspond à "${dishSearch}".`
                      : "La carte de ce restaurant est en cours de mise à jour."}
                  </p>
                </div>
              ) : (
                displayedCategories.map((category) => (
                  <section
                    key={category.id}
                    id={`cat-${category.id}`}
                    className="space-y-4 scroll-mt-32"
                  >
                    <div className="flex flex-col pb-2.5 border-b border-[#0B1020]/8">
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg sm:text-xl font-black text-[#0B1020] flex items-center gap-2">
                          <span>{category.name}</span>
                          <span className="text-xs font-bold text-[#7A8194] bg-white px-2.5 py-0.5 rounded-full border border-[#0B1020]/10">
                            {category.dishes.length}
                          </span>
                        </h2>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                      {category.dishes.map((dish) => {
                        const isSoldOut = dish.isAvailable === false;
                        const currentQty = dishQuantityMap[String(dish.id)] || 0;
                        const isMaxQty = currentQty >= MAX_QTY_PER_DISH;
                        const isMaxDistinct =
                          currentQty === 0 &&
                          distinctRestaurantItemsCount >= MAX_DISTINCT_ITEMS_PER_RESTAURANT;
                        const disabled = isClosed || isSoldOut || isMaxQty || isMaxDistinct;
                        const hasPromo = Boolean(dish.promoPrice && dish.promoPrice > 0);

                        return (
                          <div
                            key={dish.id}
                            onClick={() => handleDishClick(dish)}
                            className={`p-3.5 sm:p-4 rounded-2xl bg-white border border-[#0B1020]/8 transition-all flex gap-3.5 sm:gap-4 group ${
                              disabled
                                ? "opacity-65 cursor-not-allowed"
                                : "hover:border-[#FF5A00]/40 hover:shadow-md cursor-pointer"
                            }`}
                          >
                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-extrabold text-sm text-[#0B1020] group-hover:text-[#FF5A00] transition-colors">
                                    {dish.name}
                                  </h3>
                                  {isSoldOut ? (
                                    <span className="text-[10px] font-black text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                                      Épuisé
                                    </span>
                                  ) : (
                                    dish.isPopular && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#FF5A00] bg-[#FFF3EA] px-1.5 py-0.5 rounded">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        <span>Populaire</span>
                                      </span>
                                    )
                                  )}
                                </div>
                                <p className="text-xs text-[#7A8194] mt-1 line-clamp-2 leading-relaxed">
                                  {dish.description ||
                                    getDishFallbackDescription(dish.name, category.name)}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-3 mt-2 gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-black text-[#0B1020]">
                                    {hasPromo ? dish.promoPrice : dish.price} MAD
                                  </span>
                                  {hasPromo && (
                                    <span className="text-xs font-bold text-[#94A3B8] line-through">
                                      {dish.price} MAD
                                    </span>
                                  )}
                                  {currentQty > 0 && (
                                    <span className="text-[10px] font-black text-[#FF5A00] bg-[#FFF3EA] px-2 py-0.5 rounded-full">
                                      {currentQty}/{MAX_QTY_PER_DISH}
                                    </span>
                                  )}
                                </div>

                                {!isClosed && !isSoldOut && (
                                  <button
                                    type="button"
                                    disabled={isMaxQty || isMaxDistinct}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDishClick(dish, e.currentTarget);
                                    }}
                                    className={`h-8 px-2.5 rounded-xl flex items-center justify-center transition-colors shadow-2xs shrink-0 ${
                                      isMaxQty || isMaxDistinct
                                        ? "bg-neutral-100 text-neutral-400 cursor-not-allowed text-[10px] font-black"
                                        : "w-8 px-0 bg-[#FFF3EA] text-[#FF5A00] hover:bg-[#FF5A00] hover:text-white cursor-pointer"
                                    }`}
                                    title={
                                      isMaxQty
                                        ? "Quantité maximale atteinte (10)"
                                        : isMaxDistinct
                                        ? "Maximum 10 articles par restaurant"
                                        : "Ajouter au panier"
                                    }
                                  >
                                    {isMaxQty ? (
                                      <span>Max 10</span>
                                    ) : (
                                      <Plus className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#FAF8F5] shrink-0 border border-[#0B1020]/5 flex items-center justify-center">
                              {dish.image ? (
                                <img
                                  src={dish.image}
                                  alt={dish.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                  }}
                                />
                              ) : (
                                <span className="text-xl font-black text-[#FF5A00]/40">
                                  {dish.name.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </main>

        <Footer />
      </div>

      {/* Info & Real Reviews Modal */}
      {isInfoModalOpen && (
        <div className="conflict-modal-overlay" onClick={() => setIsInfoModalOpen(false)}>
          <div
            className="bg-white rounded-3xl max-w-lg w-full mx-3 p-5 sm:p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 space-y-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsInfoModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 hover:bg-neutral-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1 border border-neutral-200 shadow-sm shrink-0 flex items-center justify-center">
                {restaurant.logo && !logoFailed ? (
                  <img
                    src={restaurant.logo}
                    alt={restaurant.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xl font-black text-[#FF5A00]">
                    {restaurant.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-black text-[#0B1020] truncate">
                  {restaurant.name}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {restaurant.cuisine}
                  {restaurant.neighborhood ? ` • ${restaurant.neighborhood}, Agadir` : ""}
                </p>
                {restaurant.address && (
                  <p className="text-[11px] text-[#7A8194] mt-0.5">{restaurant.address}</p>
                )}
                <div className="flex items-center gap-2 mt-2 text-xs font-bold text-[#0F172A] flex-wrap">
                  <Clock className="w-3.5 h-3.5 text-[#FF5A00]" />
                  <span>
                    {restaurant.avgPrepMinutes || 20}-{(restaurant.avgPrepMinutes || 20) + 15} min
                  </span>
                  <span>•</span>
                  <Bike className="w-3.5 h-3.5 text-[#FF5A00]" />
                  <span>
                    {restaurant.deliveryFee === 0
                      ? "Livraison gratuite"
                      : `${restaurant.deliveryFee} DH`}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-black uppercase text-emerald-900">
                  Avis 100% Vérifiés
                </h4>
                <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                  Seuls les clients ayant commandé et reçu leur repas peuvent noter cet établissement. Les faux avis sont bloqués automatiquement.
                </p>
              </div>
            </div>

            {/* Real DB Rating Summary */}
            <div className="bg-[#FAF8F5] rounded-2xl p-4 border border-[#0B1020]/6 space-y-4">
              {realRating !== null && verifiedReviewCount > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl font-black text-[#0B1020]">
                        {realRating.toFixed(1)}
                      </span>
                      <div>
                        <div className="flex items-center text-[#FF5A00]">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-4 h-4 ${
                                idx < Math.round(realRating)
                                  ? "fill-[#FF5A00]"
                                  : "text-neutral-300"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-[#7A8194] mt-0.5 block">
                          {verifiedReviewCount} avis vérifié{verifiedReviewCount > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>

                    {satisfactionRate !== null && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#0B1020]/10">
                        <ThumbsUp className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                        <span className="text-sm font-black text-[#0B1020]">
                          {satisfactionRate}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Verified Customer Comments from `reviews` table */}
                  {restaurantReviews.some((rv: any) => rv.restaurant_comment) && (
                    <div className="pt-3 border-t border-[#0B1020]/8 space-y-2.5 max-h-52 overflow-y-auto pr-1">
                      {restaurantReviews
                        .filter((rv: any) => rv.restaurant_comment)
                        .map((rv: any) => (
                          <div
                            key={rv.id}
                            className="p-3 rounded-xl bg-white border border-[#0B1020]/6 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#0B1020]">
                                {rv.customer_name || "Client vérifié"}
                              </span>
                              <div className="flex items-center gap-0.5 text-[#FF5A00]">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3 h-3 ${
                                      i < Number(rv.restaurant_rating)
                                        ? "fill-[#FF5A00]"
                                        : "text-neutral-200"
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-[#3B4256] leading-relaxed flex items-start gap-1.5">
                              <MessageSquareQuote className="w-3.5 h-3.5 text-[#FF5A00] shrink-0 mt-0.5" />
                              <span>{rv.restaurant_comment}</span>
                            </p>
                          </div>
                        ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-2 space-y-1">
                  <div className="text-sm font-black text-[#0B1020]">
                    Nouvel établissement sur Foodi
                  </div>
                  <div className="text-xs text-[#7A8194]">
                    Aucun avis vérifié enregistré pour le moment.
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsInfoModalOpen(false)}
              className="w-full py-3 rounded-xl bg-[#0F172A] text-white font-extrabold text-xs cursor-pointer hover:bg-black transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      <DishModal
        dish={selectedDish}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        onClose={() => setSelectedDish(null)}
      />

      <MobileBottomNav />
    </div>
  );
};