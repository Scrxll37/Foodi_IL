import React, { createContext, useContext, useState, useEffect } from "react";
import { CartItem, UserAddress, UserProfile, FoodiNotification } from "../types";
import {
  saveCustomerAddress,
  fetchCustomerAddresses,
  setSessionCookie,
  getSessionCookie,
  clearSessionCookie,
  clearAuthToken,
  preloadBrandAssets,
  fetchNotifications,
  markNotificationAsRead,
  apiGetProfile,
  apiUpdateProfile,
} from "../services/api";

export interface CartConflictData {
  pendingItem: Omit<CartItem, "id">;
  currentRestaurantName: string;
  newRestaurantName: string;
}

interface LoginDetails {
  name?: string;
  phone?: string;
  email?: string;
  role?: "client" | "driver" | "restaurant" | "admin";
  id?: string | number;
  remember?: boolean;
  restaurantId?: string | number | null;
  restaurant_id?: string | number | null;
  branchId?: string | number | null;
  branch_id?: string | number | null;
  restaurantSlug?: string | null;
  [key: string]: any;
}

interface AppContextType {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "id">, source?: HTMLElement | { x: number; y: number } | null) => void;
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCartAnimating: boolean;
  isNotifOpen: boolean;
  setIsNotifOpen: (open: boolean) => void;
  user: UserProfile;
  login: (identifier: string, details?: LoginDetails) => void;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  logout: () => void;
  address: UserAddress;
  saveAddress: (addr: UserAddress) => void;
  notifications: FoodiNotification[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  refreshNotifications: () => Promise<void>;
  conflictData: CartConflictData | null;
  confirmConflictReplace: () => void;
  cancelConflict: () => void;
  favorites: string[];
  toggleFavorite: (slug: string) => void;
  isFavorite: (slug: string) => boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const defaultGuestUser: UserProfile = {
  name: "",
  phone: "",
  email: "",
  isLoggedIn: false,
};

const defaultAddr: UserAddress = {
  id: "",
  type: "apartment",
  neighborhood: "Agadir",
  street: "",
  city: "Agadir",
  buildingNameNumber: "",
  floorNumber: "",
  doorNumber: "",
  instructions: "",
  lat: 30.4278,
  lng: -9.5981,
  isDefault: true,
};

function purgeNonEssentialStorage() {
  if (typeof window === "undefined") return;
  const ALLOWED_KEYS = new Set([
    "foodi_authenticated",
    "foodi_user",
    "foodi_cart",
    "foodi_favorites",
  ]);
  try {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("foodi_") && !ALLOWED_KEYS.has(key)) {
        localStorage.removeItem(key);
      }
    });
  } catch {}
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    purgeNonEssentialStorage();
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem("foodi_cart");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [rememberSession, setRememberSession] = useState<boolean>(() => {
    try {
      return localStorage.getItem("foodi_authenticated") === "true";
    } catch {
      return true;
    }
  });

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      if (localStorage.getItem("foodi_authenticated") === "true") {
        const stored = localStorage.getItem("foodi_user");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.isLoggedIn) return parsed;
        }
      }
      if (sessionStorage.getItem("foodi_authenticated") === "true") {
        const stored = sessionStorage.getItem("foodi_user");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.isLoggedIn) return parsed;
        }
      }
      const cookieUser = getSessionCookie();
      if (cookieUser && cookieUser.isLoggedIn) {
        return cookieUser;
      }
      return defaultGuestUser;
    } catch {
      return defaultGuestUser;
    }
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("foodi_favorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [address, setAddress] = useState<UserAddress>(defaultAddr);
  const [notifications, setNotifications] = useState<FoodiNotification[]>([]);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCartAnimating, setIsCartAnimating] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [conflictData, setConflictData] = useState<CartConflictData | null>(null);

  useEffect(() => {
    let active = true;
    preloadBrandAssets();
    if (!user?.isLoggedIn) {
      setAddress(defaultAddr);
      return;
    }

    if (user.id) {
      apiGetProfile(user.id)
        .then((res) => {
          if (!active || !res?.success || !res.user) return;
          setUser((prev) => {
            if (!prev.isLoggedIn) return prev;
            const nextRole = res.user.role ?? prev.role;
            const changed =
              prev.role !== nextRole ||
              prev.restaurantId !== res.user.restaurantId ||
              prev.branchId !== res.user.branchId ||
              prev.name !== res.user.name;
            return changed ? { ...prev, ...res.user, isLoggedIn: true } : prev;
          });
        })
        .catch(() => {});
    }

    if (!user.role || user.role === "client") {
      fetchCustomerAddresses()
        .then((addresses) => {
          if (active && addresses && addresses.length > 0) {
            const def = addresses.find((a) => a.isDefault) || addresses[0];
            setAddress(def);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user?.id, user?.isLoggedIn, user?.role]);

  const refreshNotifications = async () => {
    if (!user?.isLoggedIn || !user?.id) {
      setNotifications([]);
      return;
    }
    try {
      const notifs = await fetchNotifications(user.id);
      if (Array.isArray(notifs)) {
        setNotifications(notifs);
      }
    } catch {}
  };

  useEffect(() => {
    refreshNotifications();
  }, [user?.id, user?.isLoggedIn]);

  useEffect(() => {
    try {
      localStorage.setItem("foodi_favorites", JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  const toggleFavorite = (slug: string) => {
    setFavorites((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const isFavorite = (slug: string) => favorites.includes(slug);

  useEffect(() => {
    try {
      localStorage.setItem("foodi_cart", JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      if (user.isLoggedIn) {
        const targetStorage = rememberSession ? localStorage : sessionStorage;
        const otherStorage = rememberSession ? sessionStorage : localStorage;
        targetStorage.setItem("foodi_user", JSON.stringify(user));
        targetStorage.setItem("foodi_authenticated", "true");
        otherStorage.removeItem("foodi_user");
        otherStorage.removeItem("foodi_authenticated");
        setSessionCookie(user);
      } else {
        localStorage.removeItem("foodi_user");
        localStorage.removeItem("foodi_authenticated");
        sessionStorage.removeItem("foodi_user");
        sessionStorage.removeItem("foodi_authenticated");
        clearSessionCookie();
      }
    } catch {}
  }, [user, rememberSession]);

  const applyItemToCart = (item: Omit<CartItem, "id">, source?: HTMLElement | { x: number; y: number } | null) => {
    const existingIndex = cart.findIndex(
      (c) =>
        c.dishId === item.dishId &&
        JSON.stringify(c.selectedOptions || {}) === JSON.stringify(item.selectedOptions || {})
    );

    if (existingIndex > -1) {
      setCart((prev) =>
        prev.map((c, idx) =>
          idx === existingIndex ? { ...c, quantity: c.quantity + item.quantity } : c
        )
      );
    } else {
      const newItem: CartItem = {
        ...item,
        id: `${item.dishId}-${Date.now()}`,
      };
      setCart((prev) => [...prev, newItem]);
    }
    flyToCart(source);
  };

  const flyToCart = (source?: HTMLElement | { x: number; y: number } | null) => {
    if (typeof window === "undefined") return;

    let startX = window.innerWidth / 2;
    let startY = window.innerHeight / 2;

    if (source instanceof HTMLElement) {
      const rect = source.getBoundingClientRect();
      startX = rect.left + rect.width / 2;
      startY = rect.top + rect.height / 2;
    } else if (source && typeof source === "object" && "x" in source) {
      startX = source.x;
      startY = source.y;
    } else if ((window as any).event && (window as any).event.clientX) {
      startX = (window as any).event.clientX;
      startY = (window as any).event.clientY;
    }

    const isMobile = window.innerWidth < 768;
    const cartBtn = isMobile
      ? document.getElementById("bottom-cart-btn") || document.getElementById("header-cart-btn")
      : document.getElementById("header-cart-btn") || document.getElementById("bottom-cart-btn");

    let targetX = isMobile ? window.innerWidth / 2 : window.innerWidth - 60;
    let targetY = isMobile ? window.innerHeight - 35 : 30;

    if (cartBtn) {
      const rect = cartBtn.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targetX = rect.left + rect.width / 2;
        targetY = rect.top + rect.height / 2;
      }
    }

    const flyer = document.createElement("div");
    flyer.style.position = "fixed";
    flyer.style.left = `${startX}px`;
    flyer.style.top = `${startY}px`;
    flyer.style.width = isMobile ? "36px" : "32px";
    flyer.style.height = isMobile ? "36px" : "32px";
    flyer.style.marginLeft = isMobile ? "-18px" : "-16px";
    flyer.style.marginTop = isMobile ? "-18px" : "-16px";
    flyer.style.backgroundColor = "#FF5A00";
    flyer.style.color = "#FFFFFF";
    flyer.style.borderRadius = "9999px";
    flyer.style.display = "flex";
    flyer.style.alignItems = "center";
    flyer.style.justifyContent = "center";
    flyer.style.boxShadow = "0 8px 24px rgba(255, 90, 0, 0.55)";
    flyer.style.zIndex = "99999";
    flyer.style.pointerEvents = "none";
    flyer.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`;

    document.body.appendChild(flyer);

    const deltaX = targetX - startX;
    const deltaY = targetY - startY;

    if (isMobile) {
      const midY = deltaY < 0 ? deltaY * 0.4 - 30 : -35;
      const anim = flyer.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          { transform: `translate3d(${deltaX * 0.45}px, ${midY}px, 0) scale(1.15)`, opacity: 0.95, offset: 0.35 },
          { transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(0.2)`, opacity: 0 },
        ],
        {
          duration: 650,
          easing: "cubic-bezier(0.25, 0.9, 0.3, 1)",
          fill: "forwards",
        }
      );
      anim.onfinish = () => {
        if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
        setIsCartAnimating(true);
        setTimeout(() => {
          setIsCartAnimating(false);
        }, 700);
      };
    } else {
      flyer.style.transition = "transform 0.65s cubic-bezier(0.2, 0.8, 0.25, 1), opacity 0.65s ease-in";
      flyer.style.transform = "translate3d(0, 0, 0) scale(1)";
      requestAnimationFrame(() => {
        flyer.style.transform = `translate3d(${deltaX}px, ${deltaY}px, 0) scale(0.35)`;
        flyer.style.opacity = "0.7";
      });
      setTimeout(() => {
        if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
        setIsCartAnimating(true);
        setTimeout(() => {
          setIsCartAnimating(false);
        }, 700);
      }, 650);
    }
  };

  const addToCart = (item: Omit<CartItem, "id">, source?: HTMLElement | { x: number; y: number } | null) => {
    if (!user.isLoggedIn) {
      const currentUrl = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?redirect=${currentUrl}`;
      return;
    }

    if (cart.length > 0 && cart[0].restaurantId && item.restaurantId && cart[0].restaurantId !== item.restaurantId) {
      setConflictData({
        pendingItem: item,
        currentRestaurantName: cart[0].restaurantName || "le restaurant actuel",
        newRestaurantName: item.restaurantName || "le nouveau restaurant",
      });
      return;
    }

    applyItemToCart(item, source);
  };

  const confirmConflictReplace = () => {
    if (!conflictData) return;
    const itemToInsert = conflictData.pendingItem;
    const newItem: CartItem = {
      ...itemToInsert,
      id: `${itemToInsert.dishId}-${Date.now()}`,
    };
    setCart([newItem]);
    setConflictData(null);
    flyToCart();
  };

  const cancelConflict = () => {
    setConflictData(null);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQ = item.quantity + delta;
            return newQ > 0 ? { ...item, quantity: newQ } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
  };

  const login = (identifier: string, details?: LoginDetails) => {
    purgeNonEssentialStorage();
    sessionStorage.clear();
    const { remember, ...userDetails } = details || {};
    const shouldRemember = remember !== false;
    const isPhone = identifier.includes("+") || /^\d+$/.test(identifier.replace(/\s+/g, ""));
    const updated: UserProfile = {
      ...userDetails,
      id: userDetails.id,
      name: userDetails.name || "",
      email: userDetails.email || (!isPhone ? identifier : ""),
      phone: userDetails.phone || (isPhone ? identifier : ""),
      role: userDetails.role || "client",
      restaurantId: userDetails.restaurantId ? String(userDetails.restaurantId) : (userDetails.restaurant_id ? String(userDetails.restaurant_id) : undefined),
      branchId: userDetails.branchId ? String(userDetails.branchId) : (userDetails.branch_id ? String(userDetails.branch_id) : undefined),
      isLoggedIn: true,
    };
    setRememberSession(shouldRemember);
    setUser(updated);
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...data }));

    try {
      const payload: any = {
        id: user.id || data.id,
        current_email: user.email,
        current_phone: user.phone,
        name: data.name ?? user.name,
        email: data.email ?? user.email,
        phone: data.phone ?? user.phone,
        phone_number: data.phone ?? user.phone,
      };
      if (data.email && user.email && data.email !== user.email) {
        payload.current_email = user.email;
        payload.new_email = data.email;
      }
      const res = await apiUpdateProfile(payload);
      if (res && res.user) {
        setUser((prev) => ({ ...prev, ...res.user, isLoggedIn: true }));
      }
    } catch (err) {
      console.warn("Could not sync profile to MySQL:", err);
    }
  };

  const logout = () => {
    localStorage.removeItem("foodi_authenticated");
    localStorage.removeItem("foodi_user");
    localStorage.removeItem("foodi_cart");
    clearAuthToken();
    clearSessionCookie();
    purgeNonEssentialStorage();
    sessionStorage.clear();
    setRememberSession(true);
    setUser(defaultGuestUser);
    setAddress(defaultAddr);
    setNotifications([]);
    setCart([]);
  };

  const saveAddress = (addr: UserAddress) => {
    setAddress(addr);
    saveCustomerAddress(addr).catch((err) => {
      console.warn("Could not sync address to server:", err);
    });
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    markNotificationAsRead(id, false, user?.id).catch((err) => {
      console.warn("Could not mark notification read in MySQL:", err);
    });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    markNotificationAsRead(undefined, true, user?.id).catch((err) => {
      console.warn("Could not mark all notifications read in MySQL:", err);
    });
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartTotal,
        cartCount,
        isCartOpen,
        setIsCartOpen,
        isCartAnimating,
        isNotifOpen,
        setIsNotifOpen,
        user,
        login,
        updateProfile,
        logout,
        address,
        saveAddress,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        refreshNotifications,
        conflictData,
        confirmConflictReplace,
        cancelConflict,
        favorites,
        toggleFavorite,
        isFavorite,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};