import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  DollarSign,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  History,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu as MenuIcon,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  UtensilsCrossed,
  Wallet,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { OtpInput } from "../components/OtpInput";
import { OrderReceiptModal } from "../components/OrderReceiptModal";
import { getRealRating } from "../components/RestaurantCard";
import {
  apiFetch,
  downloadRestaurantStatisticsPdf,
  fetchOrders,
  fetchRestaurants,
  fetchRestaurant,
  searchOrderDriver,
  updateOrderStatus,
  saveRestaurant
} from "../services/api";
import { Restaurant, RestaurantBranch, Dish, MenuCategory } from "../types";
import { downloadBlobFile } from "../utils/formatters";

type TabType = "orders" | "menu" | "finance" | "history" | "settings";
type OrderStageFilter = "all" | "pending" | "kitchen" | "ready";
type FinancePeriod = "today" | "week" | "month" | "all";
type DishWithCategory = Dish & { categoryName?: string };

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

function getAssignedCourierName(order: any): string {
  if (!order) return "";
  return String(
    order.courierName ||
      order.courier_name ||
      order.driverName ||
      order.driver_name ||
      order.courier?.name ||
      order.driver?.name ||
      ""
  ).trim();
}

function hasAssignedCourier(order: any): boolean {
  if (!order) return false;
  if (getAssignedCourierName(order)) return true;
  const courierId =
    order.courier_id ?? order.courierId ?? order.driver_id ?? order.driverId ?? null;
  return courierId !== null && courierId !== undefined && String(courierId).trim() !== "";
}

export const RestaurantDashboardPage: React.FC = () => {
  const { user, logout, updateUser } = useApp() as any;
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabType>("orders");
  const [tabTransitionKey, setTabTransitionKey] = useState<number>(0);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [detailedRestaurant, setDetailedRestaurant] = useState<Restaurant | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [stageFilter, setStageFilter] = useState<OrderStageFilter>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<any | null>(null);

  const [searchingDrivers, setSearchingDrivers] = useState<
    Record<string, { attempts: number; pinged: number; message: string }>
  >({});
  const driverSearchDisabledRef = useRef<Set<string>>(new Set());

  const [selectedBranchScope, setSelectedBranchScope] = useState<string>("all");
  const [financePeriod, setFinancePeriod] = useState<FinancePeriod>("all");
  const [exportingPdf, setExportingPdf] = useState(false);

  const autoAcceptedIdsRef = useRef<Set<string>>(new Set());
  const autoAcceptDirtyRef = useRef<boolean>(false);
  const autoAcceptRef = useRef<boolean>(false);
  const isOpenDirtyRef = useRef<boolean>(false);

  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<DishWithCategory | null>(null);
  const [savingDish, setSavingDish] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [imageError, setImageError] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dishForm, setDishForm] = useState({
    name: "",
    price: "",
    promoPrice: "",
    category: "",
    description: "",
    image: "/images/cuisines/bigmac.png",
    isAvailable: true
  });

  const [storeForm, setStoreForm] = useState({
    name: "",
    neighborhood: "",
    address: "",
    phone: "",
    deliveryFee: 10,
    isOpen: true,
    autoAcceptOrders: false,
    avgPrepMinutes: 15
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsToast, setSettingsToast] = useState<string>("");

  const [securityModal, setSecurityModal] = useState<"email" | "password" | null>(null);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [emailOtpStep, setEmailOtpStep] = useState<"input" | "otp">("input");
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailCooldown, setEmailCooldown] = useState(0);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [showPwd, setShowPwd] = useState(false);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState("");
  const [securitySuccess, setSecuritySuccess] = useState("");

  useEffect(() => {
    autoAcceptRef.current = storeForm.autoAcceptOrders;
  }, [storeForm.autoAcceptOrders]);

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const t = setTimeout(() => setEmailCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [emailCooldown]);

  useEffect(() => {
    if (!user || user.role !== "restaurant") {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  const selectTab = (tab: TabType) => {
    if (tab === activeTab) {
      setMobileSidebarOpen(false);
      return;
    }
    setActiveTab(tab);
    setTabTransitionKey((k) => k + 1);
    setMobileSidebarOpen(false);
  };

  const activeRestaurant = useMemo(() => {
    if (detailedRestaurant) return detailedRestaurant;
    if (!user || restaurants.length === 0) return null;
    const uAny = user as any;
    const targetRestId = uAny.restaurantId ?? uAny.restaurant_id ?? null;
    const targetBranchId = uAny.branchId ?? uAny.branch_id ?? null;
    const userEmail = (user.email || "").toLowerCase().trim();
    const userName = (user.name || "").toLowerCase().trim();

    if (targetRestId !== null && targetRestId !== undefined && targetRestId !== "") {
      const byParentId = restaurants.find((r) => String(r.id) === String(targetRestId));
      if (byParentId) return byParentId;

      const byChildBranch = restaurants.find((r) =>
        (r.branches as RestaurantBranch[] | undefined)?.some(
          (b: RestaurantBranch) => String(b.id) === String(targetRestId)
        )
      );
      if (byChildBranch) return byChildBranch;
    }

    if (targetBranchId !== null && targetBranchId !== undefined && targetBranchId !== "") {
      const byBranch = restaurants.find((r) =>
        (r.branches as RestaurantBranch[] | undefined)?.some(
          (b: RestaurantBranch) => String(b.id) === String(targetBranchId)
        )
      );
      if (byBranch) return byBranch;
    }

    const byManager = restaurants.find((r: any) => {
      return (
        (r.managerEmail && String(r.managerEmail).toLowerCase().trim() === userEmail) ||
        (r.managerId && String(r.managerId) === String(user.id)) ||
        (r.branches as RestaurantBranch[] | undefined)?.some(
          (b: RestaurantBranch) =>
            (b.managerEmail && String(b.managerEmail).toLowerCase().trim() === userEmail) ||
            (b.managerId && String(b.managerId) === String(user.id))
        )
      );
    });
    if (byManager) return byManager;

    const byName = restaurants.find((r) => {
      const rName = r.name.toLowerCase().trim();
      return (
        rName === userName ||
        userName.includes(rName) ||
        rName.includes(userName) ||
        (r.branches as RestaurantBranch[] | undefined)?.some((b: RestaurantBranch) =>
          userName.includes(b.name.toLowerCase().trim())
        )
      );
    });
    if (byName) return byName;

    return restaurants[0];
  }, [detailedRestaurant, user, restaurants]);

  const restaurantBranches = useMemo<RestaurantBranch[]>(() => {
    return Array.isArray(activeRestaurant?.branches)
      ? (activeRestaurant.branches as RestaurantBranch[])
      : [];
  }, [activeRestaurant]);

  const activeBranch = useMemo<RestaurantBranch | null>(() => {
    if (!user || restaurantBranches.length === 0) return null;
    const uAny = user as any;
    const targetBranchId = uAny.branchId ?? uAny.branch_id ?? null;
    const userEmail = (user.email || "").toLowerCase().trim();
    const userName = (user.name || "").toLowerCase().trim();

    return (
      restaurantBranches.find(
        (b: RestaurantBranch) =>
          (targetBranchId !== null && String(b.id) === String(targetBranchId)) ||
          (b.managerEmail && b.managerEmail.toLowerCase().trim() === userEmail) ||
          (b.managerId && String(b.managerId) === String(user.id)) ||
          b.name.toLowerCase().trim() === userName
      ) || null
    );
  }, [user, restaurantBranches]);

  const isSiege = useMemo(() => {
    if (!user || !activeRestaurant) return false;
    const uAny = user as any;
    const explicitBranchId = uAny.branchId ?? uAny.branch_id ?? null;

    if (explicitBranchId !== null && explicitBranchId !== undefined && explicitBranchId !== "") {
      const firstBranchId = restaurantBranches[0]?.id;
      return firstBranchId !== undefined && String(explicitBranchId) === String(firstBranchId);
    }

    if (activeBranch && restaurantBranches.length > 0) {
      return String(activeBranch.id) === String(restaurantBranches[0].id);
    }

    return true;
  }, [user, activeRestaurant, activeBranch, restaurantBranches]);

  const availableCategories = useMemo<string[]>(() => {
    const names = new Set<string>();
    const source = detailedRestaurant || activeRestaurant;

    if (Array.isArray(source?.categories)) {
      source.categories.forEach((cat: MenuCategory) => {
        if (cat?.name && cat.name.trim()) {
          names.add(cat.name.trim());
        }
      });
    }

    if (names.size === 0) {
      ["Plats", "Burgers", "Tacos", "Pizzas", "Boissons", "Desserts"].forEach((fallback) =>
        names.add(fallback)
      );
    }

    return Array.from(names);
  }, [detailedRestaurant, activeRestaurant]);

  const dishesList = useMemo<DishWithCategory[]>(() => {
    const source = detailedRestaurant || activeRestaurant;
    if (!source) return [];

    if (Array.isArray(source.categories) && source.categories.length > 0) {
      const flattened: DishWithCategory[] = [];
      source.categories.forEach((cat: MenuCategory) => {
        if (Array.isArray(cat?.dishes)) {
          cat.dishes.forEach((dish: Dish) => {
            flattened.push({
              ...dish,
              categoryName: cat.name || "Plats"
            });
          });
        }
      });
      return flattened;
    }

    const legacyMenu = (source as any).menu;
    if (Array.isArray(legacyMenu)) {
      return legacyMenu.map((m: any) => ({
        ...m,
        categoryName: m.category || "Plats"
      }));
    }

    return [];
  }, [detailedRestaurant, activeRestaurant]);

  const filteredDishesList = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return dishesList;
    return dishesList.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.categoryName || "").toLowerCase().includes(q) ||
        (d.description || "").toLowerCase().includes(q)
    );
  }, [dishesList, menuSearch]);

  const dishImageMap = useMemo(() => {
    const map = new Map<string, string>();
    dishesList.forEach((dish) => {
      if (dish.name && dish.image) {
        map.set(dish.name.toLowerCase().trim(), dish.image);
      }
    });
    return map;
  }, [dishesList]);

  const resolveItemImage = useCallback(
    (item: any): string => {
      const rawImg = String(item?.image || "").trim();
      const matchedFromMenu = item?.name
        ? dishImageMap.get(String(item.name).toLowerCase().trim())
        : undefined;

      if (
        rawImg &&
        rawImg !== "/images/cuisines/bigmac.png" &&
        rawImg !== "null" &&
        rawImg !== "undefined"
      ) {
        return rawImg;
      }
      if (matchedFromMenu) {
        return matchedFromMenu;
      }
      return rawImg || activeRestaurant?.logo || "/images/cuisines/bigmac.png";
    },
    [dishImageMap, activeRestaurant]
  );

  const loadDashboardData = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setRefreshing(true);

      try {
        const restList = await fetchRestaurants({ forceRefresh: true });
        setRestaurants(restList);

        const uAny = user as any;
        const targetRestId = uAny.restaurantId ?? uAny.restaurant_id ?? null;
        const targetBranchId = uAny.branchId ?? uAny.branch_id ?? null;
        const userEmail = (user.email || "").toLowerCase().trim();
        const userName = (user.name || "").toLowerCase().trim();

        const resolvedRest =
          (targetRestId &&
            (restList.find((r) => String(r.id) === String(targetRestId)) ||
              restList.find((r) =>
                (r.branches as RestaurantBranch[] | undefined)?.some(
                  (b: RestaurantBranch) => String(b.id) === String(targetRestId)
                )
              ))) ||
          (targetBranchId &&
            restList.find((r) =>
              (r.branches as RestaurantBranch[] | undefined)?.some(
                (b: RestaurantBranch) => String(b.id) === String(targetBranchId)
              )
            )) ||
          restList.find((r: any) => {
            return (
              (r.managerEmail && String(r.managerEmail).toLowerCase().trim() === userEmail) ||
              (r.managerId && String(r.managerId) === String(user.id)) ||
              (r.branches as RestaurantBranch[] | undefined)?.some(
                (b: RestaurantBranch) =>
                  (b.managerEmail && String(b.managerEmail).toLowerCase().trim() === userEmail) ||
                  (b.managerId && String(b.managerId) === String(user.id))
              )
            );
          }) ||
          restList.find((r) => {
            const rName = r.name.toLowerCase().trim();
            return (
              rName === userName ||
              userName.includes(rName) ||
              rName.includes(userName) ||
              (r.branches as RestaurantBranch[] | undefined)?.some((b: RestaurantBranch) =>
                userName.includes(b.name.toLowerCase().trim())
              )
            );
          }) ||
          restList[0];

        if (!resolvedRest) {
          setOrders([]);
          return;
        }

        const fullRest = await fetchRestaurant(resolvedRest.slug || String(resolvedRest.id));
        if (fullRest) {
          setDetailedRestaurant(fullRest);
        }

        const effectiveRest = fullRest || resolvedRest;
        const effectiveBranches: RestaurantBranch[] = Array.isArray(effectiveRest.branches)
          ? (effectiveRest.branches as RestaurantBranch[])
          : [];

        const resolvedBranch =
          effectiveBranches.find(
            (b: RestaurantBranch) =>
              (targetBranchId !== null && String(b.id) === String(targetBranchId)) ||
              (b.managerEmail && b.managerEmail.toLowerCase().trim() === userEmail) ||
              (b.managerId && String(b.managerId) === String(user.id)) ||
              b.name.toLowerCase().trim() === userName
          ) || null;

        const userIsSiege =
          !targetBranchId ||
          (effectiveBranches[0]?.id !== undefined &&
            String(targetBranchId) === String(effectiveBranches[0].id));

        const listFromApi = await fetchOrders(undefined, undefined, undefined, {
          restaurantId: effectiveRest.id,
          branchId: !userIsSiege && resolvedBranch ? resolvedBranch.id : undefined
        });

        const normalizeId = (val: any) =>
          String(val ?? "").replace(/^branch_/i, "").trim();

        const validBrandIds = new Set<string>(
          [
            normalizeId(effectiveRest.id),
            normalizeId((effectiveRest as any).parent_restaurant_id),
            ...effectiveBranches.map((b: RestaurantBranch) => normalizeId(b.id))
          ].filter(Boolean)
        );

        const matchesScope = (o: any) => {
          const orderRestId = normalizeId(o.restaurantId ?? o.restaurant_id);
          const orderBranchId = normalizeId(o.branchId ?? o.branch_id);

          if (!userIsSiege && resolvedBranch) {
            const targetBId = normalizeId(resolvedBranch.id);
            return (
              orderBranchId === targetBId ||
              orderRestId === targetBId ||
              (!orderBranchId && orderRestId === normalizeId(effectiveRest.id))
            );
          }

          if (!orderRestId && !orderBranchId) {
            return true;
          }

          return (
            (orderRestId !== "" && validBrandIds.has(orderRestId)) ||
            (orderBranchId !== "" && validBrandIds.has(orderBranchId))
          );
        };

        const strictlyFiltered = (listFromApi || []).filter(matchesScope);

        const serverAutoAccept = Boolean(
          resolvedBranch?.autoAcceptOrders ??
            resolvedBranch?.auto_accept_orders ??
            effectiveRest.autoAcceptOrders ??
            (effectiveRest as any).auto_accept_orders
        );

        const autoAcceptActive = autoAcceptDirtyRef.current
          ? Boolean(autoAcceptRef.current)
          : Boolean(autoAcceptRef.current || serverAutoAccept);

        if (autoAcceptActive) {
          const pendingToAccept = strictlyFiltered.filter((o: any) => {
            const st = String(o.rawStatus ?? o.status ?? "").toLowerCase().trim();
            const isPending =
              st === "pending" || st === "pending_confirmation" || st === "en_attente";
            const key = String(o.token || o.id);
            return isPending && !autoAcceptedIdsRef.current.has(key);
          });

          if (pendingToAccept.length > 0) {
            pendingToAccept.forEach((o: any) => {
              autoAcceptedIdsRef.current.add(String(o.token || o.id));
            });

            await Promise.all(
              pendingToAccept.map((o: any) =>
                updateOrderStatus({
                  token: o.token,
                  id: String(o.id),
                  status: "accepted",
                  actorId: user?.id
                }).catch(() => null)
              )
            );

            const refreshedList = await fetchOrders(undefined, undefined, undefined, {
              restaurantId: effectiveRest.id,
              branchId: !userIsSiege && resolvedBranch ? resolvedBranch.id : undefined
            });

            const reFiltered = (refreshedList || []).filter(matchesScope);

            setOrders((prev) => {
              if (reFiltered.length === 0 && prev.length > 0) {
                return prev;
              }
              return reFiltered;
            });
            return;
          }
        }

        setOrders((prev) => {
          if (strictlyFiltered.length === 0 && prev.length > 0 && (listFromApi || []).length === 0) {
            return prev;
          }
          const matchedFromPrev = prev.filter((p) => {
            const pId = String(p.id);
            const pDbId = p.dbId ? String(p.dbId) : "";
            const pToken = p.token ? String(p.token) : "";
            const st = String(p.rawStatus ?? p.status ?? "").toLowerCase();
            const isStillActive =
              st !== "completed" &&
              st !== "delivered" &&
              st !== "cancelled" &&
              st !== "rejected";
            const inFiltered = strictlyFiltered.some(
              (f) =>
                String(f.id) === pId ||
                (pDbId && String(f.dbId || f.id) === pDbId) ||
                (pToken && String(f.token) === pToken)
            );
            return isStillActive && !inFiltered;
          });

          return [...strictlyFiltered, ...matchedFromPrev];
        });
      } catch {
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!user) return;
    loadDashboardData(false);
    const interval = setInterval(() => {
      loadDashboardData(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [user, loadDashboardData]);

  useEffect(() => {
    if (!activeRestaurant) return;
    setStoreForm((prev) => {
      const serverOpen = activeBranch
        ? activeBranch.isOpen !== false
        : activeRestaurant.isOpen !== false;
      const serverAutoAccept = Boolean(
        activeBranch?.autoAcceptOrders ??
          activeBranch?.auto_accept_orders ??
          activeRestaurant.autoAcceptOrders ??
          (activeRestaurant as any).auto_accept_orders
      );

      return {
        name: activeBranch?.name || activeRestaurant.name || "",
        neighborhood: activeBranch?.neighborhood || activeRestaurant.neighborhood || "",
        address: activeBranch?.address || activeRestaurant.address || "",
        phone: activeBranch?.phone || activeRestaurant.phone || "",
        deliveryFee: Number(activeRestaurant.deliveryFee ?? 10),
        isOpen: isOpenDirtyRef.current ? prev.isOpen : serverOpen,
        autoAcceptOrders: autoAcceptDirtyRef.current ? prev.autoAcceptOrders : serverAutoAccept,
        avgPrepMinutes: Number(
          activeBranch?.avgPrepMinutes ?? activeRestaurant.avgPrepMinutes ?? 15
        )
      };
    });
  }, [activeRestaurant, activeBranch]);

  const scopedOrders = useMemo(() => {
    if (!isSiege || selectedBranchScope === "all") return orders;
    const norm = (v: any) => String(v ?? "").replace(/^branch_/i, "").trim();
    const target = norm(selectedBranchScope);
    return orders.filter((o) => {
      const bId = norm(o.branchId ?? o.branch_id);
      const rId = norm(o.restaurantId ?? o.restaurant_id);
      return bId === target || rId === target;
    });
  }, [orders, isSiege, selectedBranchScope]);

  const { pendingOrders, kitchenOrders, readyOrders, completedOrders, todayRevenue } = useMemo(() => {
    const pending: any[] = [];
    const kitchen: any[] = [];
    const ready: any[] = [];
    const completed: any[] = [];
    let revenue = 0;

    for (const o of scopedOrders) {
      const raw = String(o.rawStatus ?? "").toLowerCase().trim();
      const front = String(o.status ?? "").toLowerCase().trim();
      const deliv = String(o.delivery_status ?? "").toLowerCase().trim();

      const isHandedOverOrClosed =
        raw === "completed" ||
        raw === "delivered" ||
        raw === "cancelled" ||
        raw === "rejected" ||
        front === "delivered" ||
        front === "cancelled" ||
        deliv === "picked_up" ||
        deliv === "delivered";

      if (isHandedOverOrClosed) {
        completed.push(o);
        if (
          raw === "completed" ||
          front === "delivered" ||
          deliv === "picked_up" ||
          deliv === "delivered"
        ) {
          revenue += Number(o.subtotal ?? o.total ?? 0);
        }
      } else if (
        raw === "pending" ||
        front === "pending_confirmation" ||
        front === "en_attente"
      ) {
        pending.push(o);
      } else if (raw === "ready_for_pickup" || front === "ready" || front === "ready_for_pickup") {
        ready.push(o);
      } else {
        kitchen.push(o);
      }
    }

    return {
      pendingOrders: pending,
      kitchenOrders: kitchen,
      readyOrders: ready,
      completedOrders: completed,
      todayRevenue: revenue
    };
  }, [scopedOrders]);

  useEffect(() => {
    const unassignedActive = [...kitchenOrders, ...readyOrders].filter((o: any) => {
      if (hasAssignedCourier(o)) return false;
      const key = String(o.id);
      if (driverSearchDisabledRef.current.has(key)) return false;
      const candidateId = o.dbId ?? o.id;
      return candidateId !== undefined && candidateId !== null && /^\d+$/.test(String(candidateId));
    });

    if (unassignedActive.length === 0) {
      return;
    }

    let isMounted = true;

    const pingCouriers = async () => {
      for (const ord of unassignedActive) {
        const orderId = ord.dbId ?? ord.id;
        const stateKey = String(ord.id);
        if (driverSearchDisabledRef.current.has(stateKey)) continue;

        try {
          const data: any = await searchOrderDriver(orderId);
          if (!isMounted) return;

          if (data?.assigned || data?.courier || data?.courier_name || data?.driver_name) {
            driverSearchDisabledRef.current.add(stateKey);
            setSearchingDrivers((prev) => {
              const copy = { ...prev };
              delete copy[stateKey];
              return copy;
            });
            loadDashboardData(true);
          } else {
            setSearchingDrivers((prev) => ({
              ...prev,
              [stateKey]: {
                attempts: data?.attempts || (prev[stateKey]?.attempts || 0) + 1,
                pinged: data?.online_couriers_pinged || 0,
                message:
                  data?.message || "Recherche d'un livreur disponible en cours..."
              }
            }));
          }
        } catch (err: any) {
          if (!isMounted) return;
          if (err?.status === 500 || err?.status === 404) {
            driverSearchDisabledRef.current.add(stateKey);
            setSearchingDrivers((prev) => {
              const copy = { ...prev };
              delete copy[stateKey];
              return copy;
            });
          }
        }
      }
    };

    pingCouriers();
    const timer = setInterval(pingCouriers, 10000);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [kitchenOrders, readyOrders, loadDashboardData]);

  const liveQueueOrders = useMemo(() => {
    let base: any[] = [];
    if (stageFilter === "pending") {
      base = pendingOrders.map((o) => ({ ...o, _stage: "pending" }));
    } else if (stageFilter === "kitchen") {
      base = kitchenOrders.map((o) => ({ ...o, _stage: "kitchen" }));
    } else if (stageFilter === "ready") {
      base = readyOrders.map((o) => ({ ...o, _stage: "ready" }));
    } else {
      base = [
        ...pendingOrders.map((o) => ({ ...o, _stage: "pending" })),
        ...kitchenOrders.map((o) => ({ ...o, _stage: "kitchen" })),
        ...readyOrders.map((o) => ({ ...o, _stage: "ready" }))
      ];
    }

    const q = orderSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        String(o.id).toLowerCase().includes(q) ||
        String(o.customerName || "").toLowerCase().includes(q) ||
        String(o.neighborhood || "").toLowerCase().includes(q)
    );
  }, [stageFilter, pendingOrders, kitchenOrders, readyOrders, orderSearch]);

  const selectedLiveOrder = useMemo(() => {
    if (liveQueueOrders.length === 0) return null;
    if (selectedOrderId) {
      const found = liveQueueOrders.find((o) => String(o.id) === String(selectedOrderId));
      if (found) return found;
    }
    return liveQueueOrders[0];
  }, [liveQueueOrders, selectedOrderId]);

  const financeStats = useMemo(() => {
    const validOrders = scopedOrders.filter((o) => {
      const raw = String(o.rawStatus ?? "").toLowerCase();
      const front = String(o.status ?? "").toLowerCase();
      return raw !== "cancelled" && raw !== "rejected" && front !== "cancelled";
    });

    const totalFoodSales = validOrders.reduce(
      (sum, o) => sum + Number(o.subtotal ?? o.total ?? 0),
      0
    );
    const totalDeliveryFees = validOrders.reduce(
      (sum, o) => sum + Number(o.deliveryFee ?? o.delivery_fee ?? 0),
      0
    );
    const avgBasket = validOrders.length > 0 ? totalFoodSales / validOrders.length : 0;

    const branchBreakdown = restaurantBranches.map((branch: RestaurantBranch) => {
      const norm = (v: any) => String(v ?? "").replace(/^branch_/i, "").trim();
      const bId = norm(branch.id);
      const bOrders = orders.filter((o) => {
        const raw = String(o.rawStatus ?? "").toLowerCase();
        if (raw === "cancelled" || raw === "rejected") return false;
        return norm(o.branchId ?? o.branch_id) === bId;
      });
      const bRevenue = bOrders.reduce(
        (sum, o) => sum + Number(o.subtotal ?? o.total ?? 0),
        0
      );
      return {
        id: branch.id,
        name: branch.name,
        neighborhood: branch.neighborhood || "",
        isOpen: branch.isOpen !== false,
        orderCount: bOrders.length,
        revenue: bRevenue
      };
    });

    return {
      orderCount: validOrders.length,
      totalFoodSales,
      totalDeliveryFees,
      avgBasket,
      branchBreakdown
    };
  }, [scopedOrders, orders, restaurantBranches]);

  const { value: realRating, count: verifiedReviewCount } = useMemo(
    () => getRealRating(activeRestaurant),
    [activeRestaurant]
  );

  const restaurantReviews = useMemo(() => {
    const raw = (activeRestaurant as any)?.reviews;
    return Array.isArray(raw) ? raw : [];
  }, [activeRestaurant]);

  const starDistribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    restaurantReviews.forEach((rv: any) => {
      const r = Math.round(Number(rv.restaurant_rating || 0));
      if (r >= 1 && r <= 5) {
        counts[r as 1 | 2 | 3 | 4 | 5] += 1;
      }
    });
    return counts;
  }, [restaurantReviews]);

  const handleExportStatisticsPdf = async () => {
    if (!activeRestaurant || exportingPdf) return;
    setExportingPdf(true);

    try {
      const periodLabels: Record<FinancePeriod, string> = {
        today: "Aujourd'hui",
        week: "7 derniers jours",
        month: "30 derniers jours",
        all: "Historique complet"
      };

      const scopeLabel =
        isSiege && selectedBranchScope === "all"
          ? "Toutes les branches"
          : restaurantBranches.find((b) => String(b.id) === String(selectedBranchScope))?.name ||
            storeForm.name ||
            activeRestaurant.name;

      const validOrdersForPdf = scopedOrders
        .filter((o) => {
          const raw = String(o.rawStatus ?? "").toLowerCase();
          const front = String(o.status ?? "").toLowerCase();
          return raw !== "cancelled" && raw !== "rejected" && front !== "cancelled";
        })
        .slice(0, 25)
        .map((o) => ({
          id: String(o.id),
          date: String(o.date || ""),
          customerName: String(o.customerName || "Client"),
          itemsSummary: (o.items || [])
            .map((it: any) => `${it.quantity}x ${it.name}`)
            .join(", "),
          amount: Number(o.subtotal ?? o.total ?? 0)
        }));

      const blob = await downloadRestaurantStatisticsPdf({
        restaurantName: storeForm.name || activeRestaurant.name,
        isSiege,
        scopeLabel,
        periodLabel: periodLabels[financePeriod],
        totalFoodSales: financeStats.totalFoodSales,
        orderCount: financeStats.orderCount,
        avgBasket: financeStats.avgBasket,
        rating: realRating,
        reviewCount: verifiedReviewCount,
        branchBreakdown: isSiege ? financeStats.branchBreakdown : [],
        recentOrders: validOrdersForPdf
      });

      downloadBlobFile(
        blob,
        `rapport-${(storeForm.name || "restaurant")
          .toLowerCase()
          .replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}.pdf`
      );
    } catch {
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOrderTransition = async (order: any, nextStatus: string) => {
    const prevOrders = [...orders];
    const orderKey = String(order.token || order.id);

    if (nextStatus === "rejected") {
      setOrders((curr) =>
        curr.filter((item) => String(item.token || item.id) !== orderKey)
      );
    } else {
      const mappedRaw = nextStatus === "accepted" ? "accepted" : nextStatus;
      const mappedFront = nextStatus === "accepted" ? "preparing" : nextStatus;
      setOrders((curr) =>
        curr.map((item) =>
          String(item.token || item.id) === orderKey
            ? {
                ...item,
                rawStatus: mappedRaw,
                status: mappedFront,
                isPendingConfirmation: false
              }
            : item
        )
      );
      setSelectedOrderId(String(order.id));
    }

    try {
      const updatedRecord: any = await updateOrderStatus({
        token: order.token,
        id: String(order.id),
        status: nextStatus,
        actorId: user?.id
      });

      if (updatedRecord && nextStatus !== "rejected") {
        setOrders((curr) => {
          const exists = curr.some(
            (item) =>
              String(item.id) === String(updatedRecord.id) ||
              (updatedRecord.token && String(item.token) === String(updatedRecord.token))
          );
          if (exists) {
            return curr.map((item) =>
              String(item.id) === String(updatedRecord.id) ||
              (updatedRecord.token && String(item.token) === String(updatedRecord.token))
                ? { ...item, ...updatedRecord }
                : item
            );
          }
          return [updatedRecord, ...curr];
        });
      }

      await loadDashboardData(true);
    } catch {
      setOrders(prevOrders);
    }
  };

  const handleDishImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError("");
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/jpg"];
    const lowerName = file.name.toLowerCase();
    const hasValidExt =
      lowerName.endsWith(".png") || lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg");

    if (!allowedTypes.includes(file.type) && !hasValidExt) {
      setImageError("Format invalide : uniquement les fichiers PNG ou JPG sont autorisés.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setImageError("Image trop lourde : la taille maximale est de 1,5 Mo.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const outputMime = file.type === "image/png" ? "image/png" : "image/jpeg";
          const compressed = canvas.toDataURL(outputMime, 0.82);
          setDishForm((prev) => ({ ...prev, image: compressed }));
        } else {
          setDishForm((prev) => ({ ...prev, image: dataUrl }));
        }
      };
      img.onerror = () => {
        setImageError("Impossible de lire cette image PNG/JPG.");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const openAddDishModal = () => {
    if (!isSiege) return;
    setEditingDish(null);
    setImageError("");
    setDishForm({
      name: "",
      price: "",
      promoPrice: "",
      category: availableCategories[0] || "Plats",
      description: "",
      image: "/images/cuisines/bigmac.png",
      isAvailable: true
    });
    setIsDishModalOpen(true);
  };

  const openEditDishModal = (dish: DishWithCategory) => {
    if (!isSiege) return;
    setEditingDish(dish);
    setImageError("");
    setDishForm({
      name: dish.name,
      price: String(dish.price),
      promoPrice: dish.promoPrice ? String(dish.promoPrice) : "",
      category: dish.categoryName || availableCategories[0] || "Plats",
      description: dish.description || "",
      image: dish.image || "/images/cuisines/bigmac.png",
      isAvailable: dish.isAvailable !== false
    });
    setIsDishModalOpen(true);
  };

  const handleToggleDishAvailability = async (dish: DishWithCategory) => {
    if (!isSiege || !activeRestaurant) return;
    const nextCategories = (activeRestaurant.categories || []).map((c) => ({
      ...c,
      dishes: (c.dishes || []).map((d) =>
        String(d.id) === String(dish.id)
          ? { ...d, isAvailable: d.isAvailable === false ? true : false }
          : d
      )
    }));

    setDetailedRestaurant((prev) => (prev ? { ...prev, categories: nextCategories } : prev));
    try {
      await saveRestaurant({
        id: activeRestaurant.id,
        categories: nextCategories
      });
      await loadDashboardData(true);
    } catch {}
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSiege || !activeRestaurant || !dishForm.name.trim() || !dishForm.price) return;
    setSavingDish(true);

    try {
      const categoryLabel = dishForm.category.trim() || availableCategories[0] || "Plats";
      const parsedPromo = Number(dishForm.promoPrice);
      const dishPayload: Dish = {
        id: editingDish?.id || `dish_${Date.now()}`,
        name: dishForm.name.trim(),
        price: Number(dishForm.price),
        promoPrice: parsedPromo > 0 && parsedPromo < Number(dishForm.price) ? parsedPromo : undefined,
        description: dishForm.description.trim(),
        image: dishForm.image.trim() || "/images/cuisines/bigmac.png",
        isAvailable: dishForm.isAvailable
      };

      const currentCategories: MenuCategory[] = Array.isArray(activeRestaurant.categories)
        ? activeRestaurant.categories.map((c) => ({ ...c, dishes: [...(c.dishes || [])] }))
        : [];

      let nextCategories: MenuCategory[];

      if (editingDish) {
        const withoutOld = currentCategories.map((c) => ({
          ...c,
          dishes: c.dishes.filter((d) => String(d.id) !== String(editingDish.id))
        }));
        const targetIdx = withoutOld.findIndex(
          (c) => c.name.toLowerCase().trim() === categoryLabel.toLowerCase().trim()
        );
        if (targetIdx >= 0) {
          withoutOld[targetIdx].dishes.push(dishPayload);
        } else {
          withoutOld.push({
            id: `cat_${Date.now()}`,
            name: categoryLabel,
            dishes: [dishPayload]
          });
        }
        nextCategories = withoutOld.filter((c) => c.dishes.length > 0 || c.name === categoryLabel);
      } else {
        const targetIdx = currentCategories.findIndex(
          (c) => c.name.toLowerCase().trim() === categoryLabel.toLowerCase().trim()
        );
        if (targetIdx >= 0) {
          currentCategories[targetIdx].dishes.push(dishPayload);
          nextCategories = currentCategories;
        } else {
          nextCategories = [
            ...currentCategories,
            {
              id: `cat_${Date.now()}`,
              name: categoryLabel,
              dishes: [dishPayload]
            }
          ];
        }
      }

      await saveRestaurant({
        id: activeRestaurant.id,
        categories: nextCategories
      });

      setDetailedRestaurant((prev) => (prev ? { ...prev, categories: nextCategories } : prev));
      setIsDishModalOpen(false);
      await loadDashboardData(true);
    } catch {
    } finally {
      setSavingDish(false);
    }
  };

  const handleDeleteDish = async (dishId: string) => {
    if (!isSiege || !activeRestaurant) return;
    try {
      const nextCategories = (activeRestaurant.categories || [])
        .map((c) => ({
          ...c,
          dishes: (c.dishes || []).filter((d) => String(d.id) !== String(dishId))
        }))
        .filter((c) => c.dishes.length > 0);

      await saveRestaurant({
        id: activeRestaurant.id,
        categories: nextCategories
      });

      setDetailedRestaurant((prev) => (prev ? { ...prev, categories: nextCategories } : prev));
      await loadDashboardData(true);
    } catch {}
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    setSavingSettings(true);
    setSettingsToast("");
    try {
      const nextAutoAccept = Boolean(storeForm.autoAcceptOrders);
      const nextPrep = Number(storeForm.avgPrepMinutes) || 15;
      const nextIsOpen = Boolean(storeForm.isOpen);

      const payload: any = {
        id: activeRestaurant.id,
        ...(activeBranch ? { branchId: activeBranch.id } : {}),
        isOpen: nextIsOpen,
        autoAcceptOrders: nextAutoAccept,
        auto_accept_orders: nextAutoAccept,
        avgPrepMinutes: nextPrep,
        ...(isSiege
          ? {
              phone: storeForm.phone.trim(),
              deliveryFee: Math.max(0, Number(storeForm.deliveryFee) || 0)
            }
          : {})
      };

      await saveRestaurant(payload);

      setDetailedRestaurant((prev) =>
        prev
          ? {
              ...prev,
              isOpen: nextIsOpen,
              autoAcceptOrders: nextAutoAccept,
              avgPrepMinutes: nextPrep,
              ...(isSiege
                ? {
                    phone: storeForm.phone.trim(),
                    deliveryFee: Math.max(0, Number(storeForm.deliveryFee) || 0)
                  }
                : {})
            }
          : prev
      );

      isOpenDirtyRef.current = false;
      setSettingsToast("Paramètres enregistrés avec succès.");
      setTimeout(() => setSettingsToast(""), 3500);
      await loadDashboardData(true);
    } catch {
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRequestEmailOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSecurityError("");
    setSecuritySuccess("");

    const cleanEmail = newEmailInput.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSecurityError("Veuillez saisir une nouvelle adresse e-mail valide.");
      return;
    }
    if (cleanEmail === (user?.email || "").toLowerCase()) {
      setSecurityError("Cette adresse e-mail est déjà associée à votre compte.");
      return;
    }

    setSecurityLoading(true);
    try {
      await apiFetch("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          user_id: user?.id,
          name: user?.name,
          new_email: cleanEmail,
          type: "email_change"
        })
      });
      setEmailOtpCode("");
      setEmailOtpStep("otp");
      setEmailCooldown(30);
    } catch (err: any) {
      setSecurityError(err?.message || "Impossible d'envoyer le code OTP.");
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleConfirmEmailOtp = useCallback(
    async (code: string) => {
      if (securityLoading || code.length < 6) return;
      setSecurityLoading(true);
      setSecurityError("");

      const cleanEmail = newEmailInput.trim().toLowerCase();
      try {
        const res: any = await apiFetch("/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({
            user_id: user?.id,
            current_email: user?.email,
            new_email: cleanEmail,
            code
          })
        });

        if (res.success) {
          if (typeof updateUser === "function") {
            updateUser({ email: cleanEmail });
          }
          setSecuritySuccess("Adresse e-mail mise à jour avec succès.");
          setTimeout(() => {
            setSecurityModal(null);
            setSecuritySuccess("");
            setEmailOtpStep("input");
            setNewEmailInput("");
            setEmailOtpCode("");
          }, 1500);
        } else {
          setEmailOtpCode("");
          setSecurityError(res.message || "Code OTP incorrect.");
        }
      } catch (err: any) {
        setEmailOtpCode("");
        setSecurityError(err?.message || "Code OTP invalide ou expiré.");
      } finally {
        setSecurityLoading(false);
      }
    },
    [securityLoading, newEmailInput, user, updateUser]
  );

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError("");
    setSecuritySuccess("");

    if (!pwdForm.currentPassword) {
      setSecurityError("Veuillez saisir votre mot de passe actuel.");
      return;
    }
    if (pwdForm.newPassword.length < 6) {
      setSecurityError("Le nouveau mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setSecurityError("Les nouveaux mots de passe ne correspondent pas.");
      return;
    }

    setSecurityLoading(true);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          user_id: user?.id,
          email: user?.email,
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword
        })
      });
      setSecuritySuccess("Mot de passe modifié avec succès.");
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setTimeout(() => {
        setSecurityModal(null);
        setSecuritySuccess("");
      }, 1500);
    } catch (err: any) {
      setSecurityError(err?.message || "Le mot de passe actuel est incorrect.");
    } finally {
      setSecurityLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 space-y-3">
        <div className="w-10 h-10 rounded-full border-3 border-[#FF5A00]/20 border-t-[#FF5A00] animate-spin" />
        <p className="text-xs font-bold text-[#7A8194]">Chargement de l'espace partenaire...</p>
      </div>
    );
  }

  const navItems: {
    id: TabType;
    label: string;
    subtitle: string;
    icon: React.ElementType;
    badge?: number;
    badgeTone?: "orange" | "neutral";
  }[] = [
    {
      id: "orders",
      label: "Commandes en direct",
      subtitle: "File cuisine & PIN",
      icon: LayoutDashboard,
      badge: pendingOrders.length + kitchenOrders.length + readyOrders.length,
      badgeTone: pendingOrders.length > 0 ? "orange" : "neutral"
    },
    {
      id: "menu",
      label: "Carte & Produits",
      subtitle: isSiege ? "Contrôle complet Siège" : "Catalogue (lecture seule)",
      icon: UtensilsCrossed,
      badge: dishesList.length,
      badgeTone: "neutral"
    },
    {
      id: "finance",
      label: "Revenus & Avis",
      subtitle: "Chiffre d'affaires & notes",
      icon: BarChart3
    },
    {
      id: "history",
      label: "Historique",
      subtitle: "Commandes terminées",
      icon: History,
      badge: completedOrders.length,
      badgeTone: "neutral"
    },
    {
      id: "settings",
      label: "Paramètres & Compte",
      subtitle: "Branche, e-mail & sécurité",
      icon: Settings
    }
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#0B1020]/8">
      <div className="p-5 border-b border-[#0B1020]/8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <img src="/images/logo.png" alt="Foodi" className="w-8 h-8 object-contain" />
            <div>
              <span className="font-black text-base tracking-tight text-[#0B1020] block leading-none">
                Foodi <span className="text-[#FF5A00]">Partner</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 mt-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                  isSiege
                    ? "bg-[#FFF3EA] text-[#FF5A00]"
                    : "bg-[#F1F5F9] text-[#64748B]"
                }`}
              >
                {isSiege ? "Siège • Contrôle Total" : "Branche Secondaire"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white border border-[#0B1020]/10 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
            {activeRestaurant?.logo ? (
              <img
                src={activeRestaurant.logo}
                alt={activeRestaurant.name}
                className="w-full h-full object-contain"
              />
            ) : (
              <Store className="w-5 h-5 text-[#FF5A00]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-black text-xs text-[#0B1020] truncate">
              {storeForm.name || "Restaurant"}
            </h2>
            <p className="text-[11px] text-[#7A8194] truncate">
              {storeForm.neighborhood || "Agadir"}
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  storeForm.isOpen ? "bg-[#12A150]" : "bg-red-500"
                }`}
              />
              <span
                className={`text-[10px] font-black uppercase ${
                  storeForm.isOpen ? "text-[#12A150]" : "text-red-600"
                }`}
              >
                {storeForm.isOpen ? "Ouvert" : "Fermé"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                isActive
                  ? "bg-[#0B1020] text-white shadow-sm"
                  : "text-[#0B1020] hover:bg-[#FAF8F5]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? "bg-[#FF5A00] text-white"
                      : "bg-[#FAF8F5] text-[#0B1020] border border-[#0B1020]/6"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-black block truncate">{item.label}</span>
                  <span
                    className={`text-[10px] block truncate ${
                      isActive ? "text-white/65" : "text-[#7A8194]"
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </div>
              </div>

              {typeof item.badge === "number" && (
                <span
                  className={`text-[11px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                    item.badgeTone === "orange"
                      ? "bg-[#FF5A00] text-white"
                      : isActive
                      ? "bg-white/15 text-white"
                      : "bg-[#FAF8F5] text-[#0B1020] border border-[#0B1020]/8"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#0B1020]/8 space-y-2.5 bg-[#FAF8F5]/60">
        <div className="px-1">
          <p className="text-xs font-black text-[#0B1020] truncate">{user?.name}</p>
          <p className="text-[11px] text-[#7A8194] truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/login", { replace: true });
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );

  const selectedCourierName = getAssignedCourierName(selectedLiveOrder);
  const selectedOrderHasDriver = hasAssignedCourier(selectedLiveOrder);
  const selectedOrderSearchState = selectedLiveOrder
    ? searchingDrivers[String(selectedLiveOrder.id)]
    : undefined;

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex font-sans text-[#0B1020]">
      <style>{`
        @keyframes tabFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .tab-panel-anim {
          animation: tabFadeIn 0.18s ease-out both;
        }
      `}</style>

      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      <OrderReceiptModal
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
        viewerRole="restaurant"
        restaurantFallback={{
          name: storeForm.name || activeRestaurant?.name,
          logo: activeRestaurant?.logo,
          cover: activeRestaurant?.cover,
          address: storeForm.address || activeRestaurant?.address
        }}
        resolveItemImage={resolveItemImage}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white/95 backdrop-blur-md border-b border-[#0B1020]/8 sticky top-0 z-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/8 text-[#0B1020] cursor-pointer"
              >
                <MenuIcon className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-black text-base sm:text-lg text-[#0B1020] truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
                <p className="text-[11px] text-[#7A8194] hidden sm:block truncate">
                  {storeForm.name || activeRestaurant?.name} •{" "}
                  {isSiege ? "Mode Siège" : "Mode Branche"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {isSiege && restaurantBranches.length > 1 && (
                <div className="flex items-center gap-1.5 bg-[#FAF8F5] border border-[#0B1020]/10 rounded-xl px-2.5 py-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#FF5A00] shrink-0" />
                  <select
                    value={selectedBranchScope}
                    onChange={(e) => setSelectedBranchScope(e.target.value)}
                    className="bg-transparent text-xs font-black text-[#0B1020] outline-none cursor-pointer"
                  >
                    <option value="all">
                      Toutes les branches ({restaurantBranches.length})
                    </option>
                    {restaurantBranches.map((b: RestaurantBranch) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name} ({b.neighborhood})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => loadDashboardData(false)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/8 text-[#0B1020] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                title="Actualiser"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#FF5A00]" : ""}`}
                />
                <span className="hidden sm:inline">Actualiser</span>
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 flex-1 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white px-4 py-3.5 rounded-2xl border border-[#0B1020]/8 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  À accepter
                </span>
                <span className="text-xl font-black text-[#0B1020]">{pendingOrders.length}</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white px-4 py-3.5 rounded-2xl border border-[#0B1020]/8 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  En cuisine
                </span>
                <span className="text-xl font-black text-[#0B1020]">{kitchenOrders.length}</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <ChefHat className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white px-4 py-3.5 rounded-2xl border border-[#0B1020]/8 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Prêtes & PIN
                </span>
                <span className="text-xl font-black text-[#0B1020]">{readyOrders.length}</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#12A150] flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white px-4 py-3.5 rounded-2xl border border-[#0B1020]/8 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Revenus plats
                </span>
                <span className="text-xl font-black text-[#0B1020]">{todayRevenue} DH</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div key={tabTransitionKey} className="tab-panel-anim">
            {activeTab === "orders" && (
              <div className="space-y-4">
                <div className="bg-white p-3 rounded-2xl border border-[#0B1020]/8 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {[
                      {
                        id: "all" as OrderStageFilter,
                        label: "Toutes actives",
                        count: pendingOrders.length + kitchenOrders.length + readyOrders.length
                      },
                      {
                        id: "pending" as OrderStageFilter,
                        label: "1. À accepter",
                        count: pendingOrders.length
                      },
                      {
                        id: "kitchen" as OrderStageFilter,
                        label: "2. En cuisine",
                        count: kitchenOrders.length
                      },
                      {
                        id: "ready" as OrderStageFilter,
                        label: "3. Prêtes & PIN",
                        count: readyOrders.length
                      }
                    ].map((pill) => {
                      const active = stageFilter === pill.id;
                      return (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setStageFilter(pill.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                            active
                              ? "bg-[#0B1020] text-white"
                              : "bg-[#FAF8F5] text-[#3B4256] hover:bg-[#0B1020]/5"
                          }`}
                        >
                          <span>{pill.label}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                              active
                                ? "bg-[#FF5A00] text-white"
                                : "bg-white text-[#0B1020] border border-[#0B1020]/10"
                            }`}
                          >
                            {pill.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="N° commande, client, quartier..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/10 text-xs font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                  </div>
                </div>

                {liveQueueOrders.length === 0 ? (
                  <div className="bg-white rounded-3xl p-14 border border-[#0B1020]/8 text-center space-y-2">
                    <ShoppingBag className="w-9 h-9 mx-auto text-[#7A8194]/40" />
                    <p className="text-sm font-black text-[#0B1020]">
                      Aucune commande active dans cette file
                    </p>
                    <p className="text-xs text-[#7A8194]">
                      Les nouvelles commandes s'affichent automatiquement en temps réel.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 bg-white rounded-3xl border border-[#0B1020]/8 overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#0B1020]/8 flex items-center justify-between bg-[#FAF8F5]/60">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#7A8194]">
                          File active ({liveQueueOrders.length})
                        </span>
                        <span className="text-[10px] font-bold text-[#7A8194]">
                          Cliquez pour inspecter
                        </span>
                      </div>

                      <div className="divide-y divide-[#0B1020]/6 max-h-[640px] overflow-y-auto">
                        {liveQueueOrders.map((order) => {
                          const isSelected =
                            selectedLiveOrder && String(selectedLiveOrder.id) === String(order.id);
                          const itemCount = (order.items || []).reduce(
                            (acc: number, it: any) => acc + Number(it.quantity || 1),
                            0
                          );
                          const courierName = getAssignedCourierName(order);
                          const hasCourier = hasAssignedCourier(order);
                          const searchInfo = searchingDrivers[String(order.id)];

                          return (
                            <div
                              key={order.id}
                              onClick={() => setSelectedOrderId(String(order.id))}
                              className={`p-3.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                isSelected
                                  ? "bg-[#FFF3EA]/70 border-l-4 border-l-[#FF5A00]"
                                  : "hover:bg-[#FAF8F5]"
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-black text-xs text-[#0B1020]">
                                    #{order.id}
                                  </span>

                                  {order._stage === "pending" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FFF3EA] text-[#FF5A00]">
                                      Nouvelle
                                    </span>
                                  )}
                                  {order._stage === "kitchen" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                      En cuisine
                                    </span>
                                  )}
                                  {order._stage === "ready" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-[#12A150]">
                                      PIN {order.pickupVerificationCode || "----"}
                                    </span>
                                  )}
                                  {(order._stage === "kitchen" || order._stage === "ready") &&
                                    hasCourier && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#12A150] inline-flex items-center gap-1">
                                        <Truck className="w-3 h-3" />
                                        <span>{courierName || "Livreur assigné"}</span>
                                      </span>
                                    )}
                                  {(order._stage === "kitchen" || order._stage === "ready") &&
                                    !hasCourier &&
                                    searchInfo && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FFF3EA] text-[#FF5A00] inline-flex items-center gap-1 animate-pulse">
                                        <Truck className="w-3 h-3" />
                                        <span>
                                          Recherche livreur #{searchInfo.attempts}
                                        </span>
                                      </span>
                                    )}
                                </div>

                                <p className="text-xs font-extrabold text-[#0B1020] truncate">
                                  {order.customerName} •{" "}
                                  <span className="font-normal text-[#7A8194]">
                                    {itemCount} article{itemCount > 1 ? "s" : ""}
                                  </span>
                                </p>

                                <p className="text-[11px] text-[#7A8194] truncate">
                                  {order.neighborhood} • {order.date}
                                </p>
                              </div>

                              <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <span className="text-sm font-black text-[#0B1020]">
                                  {order.subtotal ?? order.total} DH
                                </span>

                                {order._stage === "pending" && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOrderTransition(order, "accepted");
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#FF5A00] text-white text-[10px] font-black cursor-pointer hover:bg-[#e04f00]"
                                  >
                                    Accepter
                                  </button>
                                )}

                                {order._stage === "kitchen" && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOrderTransition(order, "ready_for_pickup");
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#12A150] text-white text-[10px] font-black cursor-pointer hover:bg-[#0f8a44]"
                                  >
                                    Prêt
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {selectedLiveOrder && (
                      <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-5 lg:sticky lg:top-20">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0B1020]/8">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-base text-[#0B1020]">
                                Commande #{selectedLiveOrder.id}
                              </span>
                              <span className="text-xs font-bold text-[#7A8194]">
                                • {selectedLiveOrder.date}
                              </span>
                            </div>
                            <p className="text-xs text-[#7A8194] mt-0.5">
                              Client :{" "}
                              <strong className="text-[#0B1020]">
                                {selectedLiveOrder.customerName}
                              </strong>{" "}
                              ({selectedLiveOrder.neighborhood})
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setReceiptOrder(selectedLiveOrder)}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 border border-[#0B1020]/10 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#FF5A00]" />
                            <span>Ticket / Reçu</span>
                          </button>
                        </div>

                        {(selectedLiveOrder._stage === "kitchen" ||
                          selectedLiveOrder._stage === "ready") &&
                          hasAssignedCourier(selectedLiveOrder) && (
                            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 text-xs font-black text-[#12A150]">
                                <Truck className="w-4 h-4 shrink-0" />
                                <span>
                                  Livreur assigné :{" "}
                                  {selectedCourierName || "Livreur en route"}
                                </span>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-white text-[#12A150] border border-emerald-200 text-[10px] font-black shrink-0">
                                Confirmé
                              </span>
                            </div>
                          )}

                        {(selectedLiveOrder._stage === "kitchen" ||
                          selectedLiveOrder._stage === "ready") &&
                          !selectedOrderHasDriver &&
                          selectedOrderSearchState && (
                            <div className="p-3.5 rounded-2xl bg-[#FFF3EA] border border-[#FF5A00]/30 flex items-center justify-between gap-3 animate-pulse">
                              <div className="flex items-center gap-2.5 text-xs font-black text-[#FF5A00]">
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                <span>{selectedOrderSearchState.message}</span>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-white text-[#0B1020] border border-[#0B1020]/10 text-[10px] font-black shrink-0">
                                Alerte #{selectedOrderSearchState.attempts}
                              </span>
                            </div>
                          )}

                        {selectedLiveOrder._stage === "ready" && (
                          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                                Code PIN Remise Livreur
                              </span>
                              <span className="text-xs text-emerald-700 font-semibold">
                                {selectedCourierName
                                  ? `Livreur assigné : ${selectedCourierName}`
                                  : "En attente d'arrivée du livreur"}
                              </span>
                            </div>
                            <span className="font-mono text-2xl font-black tracking-[0.25em] bg-white px-4 py-2 rounded-xl border border-emerald-200 text-[#0B1020]">
                              {selectedLiveOrder.pickupVerificationCode || "----"}
                            </span>
                          </div>
                        )}

                        {selectedLiveOrder.instructions && (
                          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              <strong>Note cuisine :</strong> {selectedLiveOrder.instructions}
                            </span>
                          </div>
                        )}

                        <div className="space-y-2.5">
                          <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194]">
                            Détail des plats ({(selectedLiveOrder.items || []).length})
                          </h3>
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {(selectedLiveOrder.items || []).map((it: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={resolveItemImage(it)}
                                    alt={it.name}
                                    className="w-11 h-11 rounded-xl object-cover border border-[#0B1020]/8 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-black text-[#0B1020] truncate">
                                      <span className="text-[#FF5A00]">{it.quantity}x</span>{" "}
                                      {it.name}
                                    </p>
                                    {it.options && (
                                      <p className="text-[11px] text-[#7A8194] truncate">
                                        {it.options}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-black shrink-0">
                                  {it.price * it.quantity} DH
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#0B1020]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <span className="text-[11px] font-bold text-[#7A8194] block">
                              Total plats hors livraison
                            </span>
                            <span className="text-xl font-black text-[#0B1020]">
                              {selectedLiveOrder.subtotal ?? selectedLiveOrder.total} DH
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {selectedLiveOrder._stage === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOrderTransition(selectedLiveOrder, "rejected")
                                  }
                                  className="px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black cursor-pointer"
                                >
                                  Refuser
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOrderTransition(selectedLiveOrder, "accepted")
                                  }
                                  className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                                >
                                  <Check className="w-4 h-4" />
                                  <span>Accepter & Lancer en cuisine</span>
                                </button>
                              </>
                            )}

                            {selectedLiveOrder._stage === "kitchen" && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOrderTransition(selectedLiveOrder, "ready_for_pickup")
                                }
                                className="px-6 py-3 rounded-2xl bg-[#12A150] hover:bg-[#0f8a44] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Marquer Prêt & Générer PIN</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "menu" && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0B1020]/8">
                  <div>
                    <h2 className="font-black text-base">Carte du restaurant</h2>
                    <p className="text-xs text-[#7A8194]">
                      {dishesList.length} produit(s) •{" "}
                      {isSiege
                        ? "Vous avez le contrôle total (ajout, prix, disponibilité, suppression)."
                        : "Catalogue synchronisé depuis le Siège (lecture seule)."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#7A8194] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={menuSearch}
                        onChange={(e) => setMenuSearch(e.target.value)}
                        placeholder="Filtrer un plat..."
                        className="pl-8 pr-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/10 text-xs font-bold focus:outline-none focus:border-[#FF5A00]"
                      />
                    </div>

                    {isSiege ? (
                      <button
                        type="button"
                        onClick={openAddDishModal}
                        className="foodi-btn-primary px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Ajouter un produit</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/10 text-[11px] font-black text-[#7A8194]">
                        <Lock className="w-3.5 h-3.5 text-[#FF5A00]" />
                        <span>Réservé au Siège</span>
                      </span>
                    )}
                  </div>
                </div>

                {filteredDishesList.length === 0 ? (
                  <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                    <UtensilsCrossed className="w-9 h-9 mx-auto opacity-30" />
                    <p className="font-bold">Aucun produit trouvé</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                          <th className="py-3 px-3">Image</th>
                          <th className="py-3 px-3">Produit</th>
                          <th className="py-3 px-3">Catégorie</th>
                          <th className="py-3 px-3">Prix</th>
                          <th className="py-3 px-3">Disponibilité</th>
                          {isSiege && <th className="py-3 px-3 text-right">Actions Siège</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1020]/6">
                        {filteredDishesList.map((dish) => {
                          const available = dish.isAvailable !== false;
                          return (
                            <tr key={dish.id} className="hover:bg-[#FAF8F5] transition-colors">
                              <td className="py-3 px-3 w-16">
                                <img
                                  src={dish.image || "/images/cuisines/bigmac.png"}
                                  alt={dish.name}
                                  className="w-11 h-11 rounded-xl object-cover border border-[#0B1020]/8 bg-[#FAF8F5]"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-black text-sm text-[#0B1020]">{dish.name}</p>
                                <p className="text-[11px] text-[#7A8194] line-clamp-1">
                                  {dish.description || "Préparé à la commande."}
                                </p>
                              </td>
                              <td className="py-3 px-3">
                                <span className="text-[10px] font-black uppercase tracking-wider bg-[#FFF3EA] text-[#FF5A00] px-2.5 py-1 rounded-full">
                                  {dish.categoryName || "Plats"}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-black text-sm text-[#0B1020]">
                                {dish.promoPrice ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[#FF5A00]">{dish.promoPrice} DH</span>
                                    <span className="text-[11px] text-[#94A3B8] line-through">
                                      {dish.price} DH
                                    </span>
                                  </div>
                                ) : (
                                  <span>{dish.price} DH</span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                {isSiege ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleDishAvailability(dish)}
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer transition-colors ${
                                      available
                                        ? "bg-emerald-50 text-[#12A150] hover:bg-emerald-100"
                                        : "bg-red-50 text-red-600 hover:bg-red-100"
                                    }`}
                                  >
                                    {available ? "En stock" : "Épuisé"}
                                  </button>
                                ) : (
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                                      available
                                        ? "bg-emerald-50 text-[#12A150]"
                                        : "bg-red-50 text-red-600"
                                    }`}
                                  >
                                    {available ? "En stock" : "Épuisé"}
                                  </span>
                                )}
                              </td>
                              {isSiege && (
                                <td className="py-3 px-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditDishModal(dish)}
                                      className="p-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 text-[#0B1020] cursor-pointer"
                                      title="Modifier"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDish(dish.id)}
                                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                                      title="Supprimer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "finance" && (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                    <div>
                      <h2 className="font-black text-base">Performance financière</h2>
                      <p className="text-xs text-[#7A8194]">
                        {isSiege && selectedBranchScope === "all"
                          ? "Chiffre d'affaires consolidé de toutes vos branches"
                          : "Revenus générés sur les commandes validées"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1 bg-[#FAF8F5] p-1 rounded-xl border border-[#0B1020]/8 text-[11px] font-black">
                        {[
                          { id: "today" as FinancePeriod, label: "Aujourd'hui" },
                          { id: "week" as FinancePeriod, label: "7 jours" },
                          { id: "month" as FinancePeriod, label: "30 jours" },
                          { id: "all" as FinancePeriod, label: "Total" }
                        ].map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setFinancePeriod(p.id)}
                            className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                              financePeriod === p.id
                                ? "bg-[#0B1020] text-white"
                                : "text-[#7A8194] hover:text-[#0B1020]"
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleExportStatisticsPdf}
                        disabled={exportingPdf}
                        className="px-3.5 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#e04f00] disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{exportingPdf ? "Exportation..." : "Exporter PDF"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1">
                      <div className="flex items-center justify-between text-[#7A8194]">
                        <span className="text-[11px] font-black uppercase">Revenus nets plats</span>
                        <Wallet className="w-4 h-4 text-[#FF5A00]" />
                      </div>
                      <p className="text-2xl font-black text-[#0B1020]">
                        {financeStats.totalFoodSales.toFixed(2)} DH
                      </p>
                      <span className="text-[11px] text-[#12A150] font-bold inline-flex items-center gap-0.5">
                        <ArrowUpRight className="w-3.5 h-3.5" /> 100% part restaurant
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1">
                      <div className="flex items-center justify-between text-[#7A8194]">
                        <span className="text-[11px] font-black uppercase">Commandes valides</span>
                        <TrendingUp className="w-4 h-4 text-blue-600" />
                      </div>
                      <p className="text-2xl font-black text-[#0B1020]">{financeStats.orderCount}</p>
                      <span className="text-[11px] text-[#7A8194] font-semibold">
                        Hors commandes annulées/refusées
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1">
                      <div className="flex items-center justify-between text-[#7A8194]">
                        <span className="text-[11px] font-black uppercase">Panier moyen</span>
                        <Award className="w-4 h-4 text-emerald-600" />
                      </div>
                      <p className="text-2xl font-black text-[#0B1020]">
                        {financeStats.avgBasket.toFixed(1)} DH
                      </p>
                      <span className="text-[11px] text-[#7A8194] font-semibold">
                        Moyenne par commande
                      </span>
                    </div>
                  </div>

                  {isSiege && financeStats.branchBreakdown.length > 0 && (
                    <div className="pt-2 space-y-3">
                      <h3 className="text-xs font-black uppercase tracking-wider text-[#7A8194]">
                        Répartition par branche (Vue Siège)
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase text-[#7A8194]">
                              <th className="py-2.5 px-3">Branche</th>
                              <th className="py-2.5 px-3">Quartier</th>
                              <th className="py-2.5 px-3">Statut</th>
                              <th className="py-2.5 px-3">Commandes</th>
                              <th className="py-2.5 px-3 text-right">Revenus plats</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#0B1020]/6">
                            {financeStats.branchBreakdown.map((br) => (
                              <tr key={br.id} className="hover:bg-[#FAF8F5]">
                                <td className="py-3 px-3 font-black text-[#0B1020]">{br.name}</td>
                                <td className="py-3 px-3 text-[#7A8194]">{br.neighborhood}</td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                      br.isOpen
                                        ? "bg-emerald-50 text-[#12A150]"
                                        : "bg-red-50 text-red-600"
                                    }`}
                                  >
                                    {br.isOpen ? "Ouverte" : "Fermée"}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-bold">{br.orderCount}</td>
                                <td className="py-3 px-3 text-right font-black text-[#FF5A00]">
                                  {br.revenue.toFixed(2)} DH
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                    <div>
                      <h2 className="font-black text-base">Notes & Avis clients vérifiés</h2>
                      <p className="text-xs text-[#7A8194]">
                        Évaluations issues uniquement des commandes livrées
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#12A150] text-[11px] font-black">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>100% Vérifiés</span>
                    </span>
                  </div>

                  {realRating !== null && verifiedReviewCount > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-4 p-5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-4">
                        <div className="flex items-center gap-4">
                          <span className="text-4xl font-black text-[#0B1020]">
                            {realRating.toFixed(1)}
                          </span>
                          <div>
                            <div className="flex items-center gap-0.5 text-[#FF5A00]">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-4 h-4 ${
                                    i < Math.round(realRating)
                                      ? "fill-[#FF5A00]"
                                      : "text-neutral-300"
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-xs text-[#7A8194] font-bold mt-1">
                              Basé sur {verifiedReviewCount} avis vérifié
                              {verifiedReviewCount > 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          {[5, 4, 3, 2, 1].map((star) => {
                            const count = starDistribution[star as 1 | 2 | 3 | 4 | 5];
                            const pct =
                              restaurantReviews.length > 0
                                ? Math.round((count / restaurantReviews.length) * 100)
                                : 0;
                            return (
                              <div key={star} className="flex items-center gap-2 text-xs">
                                <span className="font-black w-6 text-[#0B1020]">{star}★</span>
                                <div className="flex-1 h-2 rounded-full bg-neutral-200 overflow-hidden">
                                  <div
                                    className="h-full bg-[#FF5A00] rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="w-8 text-right text-[11px] font-bold text-[#7A8194]">
                                  {count}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-8 space-y-3 max-h-96 overflow-y-auto pr-1">
                        {restaurantReviews.length === 0 ? (
                          <p className="text-xs text-[#7A8194] py-6 text-center">
                            Aucun commentaire écrit n'a encore été laissé.
                          </p>
                        ) : (
                          restaurantReviews.map((rv: any) => (
                            <div
                              key={rv.id}
                              className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#0B1020]">
                                  {rv.customer_name || "Client Foodi"}
                                </span>
                                <div className="flex items-center gap-0.5 text-[#FF5A00]">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`w-3.5 h-3.5 ${
                                        i < Number(rv.restaurant_rating)
                                          ? "fill-[#FF5A00]"
                                          : "text-neutral-300"
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                              {rv.restaurant_comment && (
                                <p className="text-xs text-[#3B4256] flex items-start gap-1.5 leading-relaxed">
                                  <MessageSquareQuote className="w-3.5 h-3.5 text-[#FF5A00] shrink-0 mt-0.5" />
                                  <span>{rv.restaurant_comment}</span>
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-10 text-center space-y-1">
                      <Star className="w-8 h-8 mx-auto text-[#7A8194]/30" />
                      <p className="text-sm font-black text-[#0B1020]">Aucun avis enregistré</p>
                      <p className="text-xs text-[#7A8194]">
                        Les notes clients apparaîtront ici dès les premières livraisons terminées.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "history" && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-black text-base">Historique des commandes</h2>
                    <p className="text-xs text-[#7A8194]">
                      Commandes remises au livreur, livrées ou annulées.
                    </p>
                  </div>
                  <span className="text-xs font-black px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#0B1020]/8">
                    {completedOrders.length} commande(s)
                  </span>
                </div>

                {completedOrders.length === 0 ? (
                  <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                    <History className="w-8 h-8 mx-auto opacity-25" />
                    <p className="font-bold">Aucune commande dans l'historique</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                          <th className="py-3 px-3">Référence</th>
                          <th className="py-3 px-3">Articles</th>
                          <th className="py-3 px-3">Client</th>
                          <th className="py-3 px-3">Livreur</th>
                          <th className="py-3 px-3">Total plats</th>
                          <th className="py-3 px-3">Statut</th>
                          <th className="py-3 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1020]/6">
                        {completedOrders.map((o) => {
                          const isCancelled =
                            o.rawStatus === "cancelled" ||
                            o.rawStatus === "rejected" ||
                            o.status === "cancelled";
                          const isDelivered =
                            o.rawStatus === "completed" ||
                            o.status === "delivered" ||
                            o.delivery_status === "delivered";
                          return (
                            <tr key={o.id} className="hover:bg-[#FAF8F5]/70 transition-colors">
                              <td className="py-3.5 px-3">
                                <span className="font-mono font-black block">{o.id}</span>
                                <span className="text-[10px] text-[#7A8194]">{o.date}</span>
                              </td>
                              <td className="py-3.5 px-3">
                                <span className="text-[11px] font-bold text-[#0B1020] block truncate max-w-[210px]">
                                  {(o.items || [])
                                    .map((it: any) => `${it.quantity}x ${it.name}`)
                                    .join(", ")}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 font-bold">{o.customerName}</td>
                              <td className="py-3.5 px-3 text-[#7A8194] font-semibold">
                                {getAssignedCourierName(o) || "—"}
                              </td>
                              <td className="py-3.5 px-3 font-black">
                                {o.subtotal ?? o.total} DH
                              </td>
                              <td className="py-3.5 px-3">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                                    isCancelled
                                      ? "bg-red-50 text-red-600"
                                      : isDelivered
                                      ? "bg-emerald-50 text-[#12A150]"
                                      : "bg-blue-50 text-blue-600"
                                  }`}
                                >
                                  {isCancelled
                                    ? "Refusée / Annulée"
                                    : isDelivered
                                    ? "Livrée"
                                    : "Remise au livreur"}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setReceiptOrder(o)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-[11px] font-black cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Reçu</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "settings" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveSettings}
                  className="lg:col-span-7 bg-white rounded-3xl p-6 border border-[#0B1020]/8 space-y-5"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                    <div>
                      <h2 className="font-black text-base">
                        {isSiege
                          ? "Configuration Siège & Service"
                          : "Configuration de la branche"}
                      </h2>
                      <p className="text-xs text-[#7A8194]">
                        Gérez l'ouverture, le temps de préparation et l'acceptation automatique.
                      </p>
                    </div>
                    {settingsToast && (
                      <span className="text-xs font-black text-[#12A150] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                        {settingsToast}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                        <span>Établissement</span>
                        <Lock className="w-3 h-3" />
                      </label>
                      <input
                        type="text"
                        disabled
                        value={storeForm.name}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/8 bg-[#FAF8F5] text-[#7A8194] font-bold cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                        <span>Quartier</span>
                        <Lock className="w-3 h-3" />
                      </label>
                      <input
                        type="text"
                        disabled
                        value={storeForm.neighborhood}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/8 bg-[#FAF8F5] text-[#7A8194] font-bold cursor-not-allowed"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                        <span>Adresse</span>
                        <Lock className="w-3 h-3" />
                      </label>
                      <input
                        type="text"
                        disabled
                        value={storeForm.address}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/8 bg-[#FAF8F5] text-[#7A8194] font-bold cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-[#0B1020] block mb-1">
                        Temps moyen de préparation (min)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={90}
                        value={storeForm.avgPrepMinutes}
                        onChange={(e) =>
                          setStoreForm({ ...storeForm, avgPrepMinutes: Number(e.target.value) })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
                      />
                    </div>

                    {isSiege ? (
                      <div>
                        <label className="font-bold text-[#0B1020] block mb-1">
                          Frais de livraison par défaut (DH)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={storeForm.deliveryFee}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, deliveryFee: Number(e.target.value) })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 bg-white font-bold focus:outline-none focus:border-[#FF5A00]"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                        <div>
                          <span className="font-black block">Service ouvert</span>
                          <span className="text-[10px] text-[#7A8194]">Recevoir des commandes</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            isOpenDirtyRef.current = true;
                            setStoreForm((prev) => ({ ...prev, isOpen: !prev.isOpen }));
                          }}
                          className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
                            storeForm.isOpen ? "bg-[#12A150]" : "bg-[#0B1020]/20"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              storeForm.isOpen ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    {isSiege && (
                      <div className="sm:col-span-2 flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                        <div>
                          <span className="font-black block">Établissement ouvert</span>
                          <span className="text-[11px] text-[#7A8194]">
                            Active ou met en pause la réception de commandes
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            isOpenDirtyRef.current = true;
                            setStoreForm((prev) => ({ ...prev, isOpen: !prev.isOpen }));
                          }}
                          className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
                            storeForm.isOpen ? "bg-[#12A150]" : "bg-[#0B1020]/20"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              storeForm.isOpen ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    <div className="sm:col-span-2 flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#FF5A00]" />
                        <div>
                          <span className="font-black block">
                            Acceptation automatique des commandes
                          </span>
                          <span className="text-[11px] text-[#7A8194]">
                            Envoie directement les nouvelles commandes en cuisine sans attente
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          autoAcceptDirtyRef.current = true;
                          setStoreForm((prev) => {
                            const nextVal = !prev.autoAcceptOrders;
                            autoAcceptRef.current = nextVal;
                            return { ...prev, autoAcceptOrders: nextVal };
                          });
                        }}
                        className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
                          storeForm.autoAcceptOrders ? "bg-[#FF5A00]" : "bg-[#0B1020]/20"
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            storeForm.autoAcceptOrders ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black cursor-pointer"
                  >
                    {savingSettings ? "Enregistrement..." : "Enregistrer les paramètres"}
                  </button>
                </form>

                <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#0B1020]/8 space-y-5">
                  <div className="pb-3 border-b border-[#0B1020]/8">
                    <h2 className="font-black text-base">Profil & Sécurité du compte</h2>
                    <p className="text-xs text-[#7A8194]">
                      Identifiants de connexion du responsable
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                          Adresse e-mail
                        </span>
                        <span className="text-xs font-black text-[#0B1020] truncate block mt-0.5">
                          {user?.email}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSecurityError("");
                          setSecuritySuccess("");
                          setEmailOtpStep("input");
                          setNewEmailInput("");
                          setEmailOtpCode("");
                          setSecurityModal("email");
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black shrink-0 cursor-pointer transition-colors"
                      >
                        Modifier
                      </button>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/6 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-black uppercase text-[#7A8194] block">
                          Mot de passe
                        </span>
                        <span className="text-xs font-black text-[#0B1020] block mt-0.5 tracking-widest">
                          ••••••••••••
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSecurityError("");
                          setSecuritySuccess("");
                          setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                          setSecurityModal("password");
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/10 text-xs font-black shrink-0 cursor-pointer transition-colors"
                      >
                        Changer
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {securityModal === "email" && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl tab-panel-anim">
            <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
              <h3 className="font-black text-base">Modifier l'adresse e-mail</h3>
              <button
                type="button"
                onClick={() => setSecurityModal(null)}
                className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {securityError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{securityError}</span>
              </div>
            )}

            {securitySuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{securitySuccess}</span>
              </div>
            )}

            {emailOtpStep === "input" ? (
              <form onSubmit={handleRequestEmailOtp} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">
                    Nouvelle adresse e-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#7A8194] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      autoFocus
                      value={newEmailInput}
                      onChange={(e) => setNewEmailInput(e.target.value)}
                      placeholder="nouveau@email.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#0B1020]/15 font-bold focus:outline-none focus:border-[#FF5A00]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={securityLoading}
                  className="foodi-btn-primary w-full py-3 rounded-xl text-xs font-black cursor-pointer"
                >
                  {securityLoading ? "Envoi du code..." : "Envoyer le code OTP"}
                </button>
              </form>
            ) : (
              <div className="space-y-4 text-xs">
                <p className="text-[#7A8194] text-center">
                  Entrez le code à 6 chiffres envoyé à{" "}
                  <strong className="text-[#0B1020]">{newEmailInput.trim()}</strong>
                </p>

                <OtpInput
                  value={emailOtpCode}
                  onChange={(val) => {
                    setEmailOtpCode(val);
                    if (securityError) setSecurityError("");
                  }}
                  onComplete={handleConfirmEmailOtp}
                  hasError={Boolean(securityError)}
                  disabled={securityLoading}
                />

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOtpStep("input");
                      setSecurityError("");
                    }}
                    className="text-[#7A8194] font-bold hover:text-[#0B1020] cursor-pointer"
                  >
                    Changer d'e-mail
                  </button>
                  <button
                    type="button"
                    disabled={emailCooldown > 0 || securityLoading}
                    onClick={() => handleRequestEmailOtp()}
                    className="text-[#FF5A00] font-black disabled:text-[#94A3B8] cursor-pointer"
                  >
                    {emailCooldown > 0 ? `Renvoyer (${emailCooldown}s)` : "Renvoyer le code"}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={securityLoading || emailOtpCode.length < 6}
                  onClick={() => handleConfirmEmailOtp(emailOtpCode)}
                  className="foodi-btn-primary w-full py-3 rounded-xl text-xs font-black cursor-pointer disabled:opacity-60"
                >
                  {securityLoading ? "Vérification..." : "Confirmer le nouvel e-mail"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {securityModal === "password" && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handlePasswordChangeSubmit}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl tab-panel-anim text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
              <h3 className="font-black text-base">Changer le mot de passe</h3>
              <button
                type="button"
                onClick={() => setSecurityModal(null)}
                className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {securityError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{securityError}</span>
              </div>
            )}

            {securitySuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{securitySuccess}</span>
              </div>
            )}

            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Mot de passe actuel</label>
              <div className="relative">
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8194] cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#7A8194] block mb-1">Nouveau mot de passe</label>
              <input
                type={showPwd ? "text" : "password"}
                required
                minLength={6}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-[#7A8194] block mb-1">
                Confirmer le nouveau mot de passe
              </label>
              <input
                type={showPwd ? "text" : "password"}
                required
                minLength={6}
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/15 font-bold"
              />
            </div>

            <button
              type="submit"
              disabled={securityLoading}
              className="foodi-btn-primary w-full py-3 rounded-xl font-black cursor-pointer"
            >
              {securityLoading ? "Mise à jour..." : "Mettre à jour le mot de passe"}
            </button>
          </form>
        </div>
      )}

      {isDishModalOpen && isSiege && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDish}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl tab-panel-anim"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
              <h3 className="font-black text-base">
                {editingDish ? "Modifier le produit" : "Nouveau produit"}
              </h3>
              <button
                type="button"
                onClick={() => setIsDishModalOpen(false)}
                className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Nom du produit</label>
                <input
                  type="text"
                  required
                  value={dishForm.name}
                  onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/10 font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Prix (DH)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={dishForm.price}
                    onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#0B1020]/10 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Promo (opt.)</label>
                  <input
                    type="number"
                    min={1}
                    value={dishForm.promoPrice}
                    onChange={(e) => setDishForm({ ...dishForm, promoPrice: e.target.value })}
                    placeholder="—"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#0B1020]/10 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Catégorie</label>
                  <select
                    value={dishForm.category}
                    onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-[#0B1020]/10 bg-white font-bold cursor-pointer"
                  >
                    {availableCategories.map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={dishForm.description}
                  onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/10 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-[#7A8194] block mb-1.5">
                  Photo du produit (PNG ou JPG • max 1,5 Mo)
                </label>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                  <img
                    src={dishForm.image || "/images/cuisines/bigmac.png"}
                    alt="Aperçu"
                    className="w-14 h-14 rounded-xl object-cover border border-[#0B1020]/10 bg-white shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                      onChange={handleDishImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white border border-[#0B1020]/15 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#FF5A00]" />
                      <span>Importer PNG / JPG</span>
                    </button>
                  </div>
                </div>

                {imageError && (
                  <p className="mt-1.5 text-[11px] font-bold text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{imageError}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDishModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#7A8194] hover:text-[#0B1020] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingDish}
                className="foodi-btn-primary px-5 py-2.5 rounded-xl text-xs font-black cursor-pointer"
              >
                {savingDish ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default RestaurantDashboardPage;