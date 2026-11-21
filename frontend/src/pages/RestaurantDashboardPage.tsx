import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  DollarSign,
  Edit3,
  FileText,
  History,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu as MenuIcon,
  Phone,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  UtensilsCrossed,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  fetchOrders,
  fetchRestaurants,
  fetchRestaurant,
  updateOrderStatus,
  saveRestaurant
} from "../services/api";
import { Restaurant, Dish, MenuCategory } from "../types";

type TabType = "orders" | "menu" | "history" | "settings";

type DishWithCategory = Dish & { categoryName?: string };

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB max upload size

export const RestaurantDashboardPage: React.FC = () => {
  const { user, logout } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabType>("orders");
  const [tabTransitionKey, setTabTransitionKey] = useState<number>(0);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [detailedRestaurant, setDetailedRestaurant] = useState<Restaurant | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Selected order for "Reçu" button
  const [receiptOrder, setReceiptOrder] = useState<any | null>(null);

  // Auto-accept tracking refs so 3s polling never overwrites the toggle state
  const autoAcceptedIdsRef = useRef<Set<string>>(new Set());
  const autoAcceptDirtyRef = useRef<boolean>(false);
  const autoAcceptRef = useRef<boolean>(false);
  const isOpenDirtyRef = useRef<boolean>(false);

  // Dish modal state
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<DishWithCategory | null>(null);
  const [savingDish, setSavingDish] = useState(false);
  const [imageError, setImageError] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dishForm, setDishForm] = useState({
    name: "",
    price: "",
    category: "",
    description: "",
    image: "/images/cuisines/bigmac.png"
  });

  // Settings form state (name & address stay locked; prep time & toggles are editable)
  const [storeForm, setStoreForm] = useState({
    name: "",
    neighborhood: "",
    address: "",
    phone: "",
    isOpen: true,
    autoAcceptOrders: false,
    avgPrepMinutes: 15
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);

  useEffect(() => {
    autoAcceptRef.current = storeForm.autoAcceptOrders;
  }, [storeForm.autoAcceptOrders]);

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
        r.branches?.some((b) => String(b.id) === String(targetRestId))
      );
      if (byChildBranch) return byChildBranch;
    }

    if (targetBranchId !== null && targetBranchId !== undefined && targetBranchId !== "") {
      const byBranch = restaurants.find((r) =>
        r.branches?.some((b) => String(b.id) === String(targetBranchId))
      );
      if (byBranch) return byBranch;
    }

    const byManager = restaurants.find((r: any) => {
      return (
        (r.managerEmail && String(r.managerEmail).toLowerCase().trim() === userEmail) ||
        (r.managerId && String(r.managerId) === String(user.id)) ||
        r.branches?.some(
          (b: any) =>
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
        r.branches?.some((b) => userName.includes(b.name.toLowerCase().trim()))
      );
    });
    if (byName) return byName;

    return restaurants[0];
  }, [detailedRestaurant, user, restaurants]);

  const activeBranch = useMemo(() => {
    if (!user || !activeRestaurant?.branches?.length) return null;
    const uAny = user as any;
    const targetBranchId = uAny.branchId ?? uAny.branch_id ?? null;
    const userEmail = (user.email || "").toLowerCase().trim();
    const userName = (user.name || "").toLowerCase().trim();

    return (
      activeRestaurant.branches.find(
        (b) =>
          (targetBranchId !== null && String(b.id) === String(targetBranchId)) ||
          (b.managerEmail && b.managerEmail.toLowerCase().trim() === userEmail) ||
          (b.managerId && String(b.managerId) === String(user.id)) ||
          b.name.toLowerCase().trim() === userName
      ) || null
    );
  }, [user, activeRestaurant]);

  // Only the main branch / primary restaurant account can add, edit, or delete menu items
  const canEditMenu = useMemo(() => {
    if (!user || !activeRestaurant) return false;
    const uAny = user as any;
    const explicitBranchId = uAny.branchId ?? uAny.branch_id ?? null;

    // If user is explicitly tied to a secondary branch, lock menu editing
    if (explicitBranchId !== null && explicitBranchId !== undefined && explicitBranchId !== "") {
      const firstBranchId = activeRestaurant.branches?.[0]?.id;
      return firstBranchId !== undefined && String(explicitBranchId) === String(firstBranchId);
    }

    // If matched to a branch via managerEmail/name, allow only if it's the primary (first) branch
    if (activeBranch && activeRestaurant.branches && activeRestaurant.branches.length > 0) {
      return String(activeBranch.id) === String(activeRestaurant.branches[0].id);
    }

    return true;
  }, [user, activeRestaurant, activeBranch]);

  // Available categories for the dropdown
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
                r.branches?.some((b) => String(b.id) === String(targetRestId))
              ))) ||
          (targetBranchId &&
            restList.find((r) =>
              r.branches?.some((b) => String(b.id) === String(targetBranchId))
            )) ||
          restList.find((r: any) => {
            return (
              (r.managerEmail && String(r.managerEmail).toLowerCase().trim() === userEmail) ||
              (r.managerId && String(r.managerId) === String(user.id)) ||
              r.branches?.some(
                (b: any) =>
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
              r.branches?.some((b) => userName.includes(b.name.toLowerCase().trim()))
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

        const resolvedBranch =
          effectiveRest.branches?.find(
            (b) =>
              (targetBranchId !== null && String(b.id) === String(targetBranchId)) ||
              (b.managerEmail && b.managerEmail.toLowerCase().trim() === userEmail) ||
              (b.managerId && String(b.managerId) === String(user.id)) ||
              b.name.toLowerCase().trim() === userName
          ) || null;

        const scopedFromApi = await fetchOrders(undefined, undefined, undefined, {
          restaurantId: effectiveRest.id,
          branchId: resolvedBranch ? resolvedBranch.id : undefined
        });

        const normalizeId = (val: any) =>
          String(val ?? "").replace(/^branch_/i, "").trim();

        const strictlyFiltered = (scopedFromApi || []).filter((o: any) => {
          const orderRestId = normalizeId(o.restaurantId ?? o.restaurant_id);
          const orderBranchId = normalizeId(o.branchId ?? o.branch_id);

          if (resolvedBranch) {
            const targetBId = normalizeId(resolvedBranch.id);
            return (
              orderBranchId === targetBId ||
              orderRestId === targetBId ||
              (!orderBranchId && orderRestId === normalizeId(effectiveRest.id))
            );
          }

          return (
            orderRestId === normalizeId(effectiveRest.id) ||
            effectiveRest.branches?.some((b) => normalizeId(b.id) === orderBranchId)
          );
        });

        const serverAutoAccept = Boolean(
          (resolvedBranch as any)?.autoAcceptOrders ??
            (resolvedBranch as any)?.auto_accept_orders ??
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
                  id: o.id,
                  status: "accepted",
                  actorId: user?.id
                }).catch(() => null)
              )
            );

            const refreshedAfterAccept = await fetchOrders(undefined, undefined, undefined, {
              restaurantId: effectiveRest.id,
              branchId: resolvedBranch ? resolvedBranch.id : undefined
            });

            const reFiltered = (refreshedAfterAccept || []).filter((o: any) => {
              const orderRestId = normalizeId(o.restaurantId ?? o.restaurant_id);
              const orderBranchId = normalizeId(o.branchId ?? o.branch_id);
              if (resolvedBranch) {
                const targetBId = normalizeId(resolvedBranch.id);
                return (
                  orderBranchId === targetBId ||
                  orderRestId === targetBId ||
                  (!orderBranchId && orderRestId === normalizeId(effectiveRest.id))
                );
              }
              return (
                orderRestId === normalizeId(effectiveRest.id) ||
                effectiveRest.branches?.some((b) => normalizeId(b.id) === orderBranchId)
              );
            });

            setOrders(reFiltered);
            return;
          }
        }

        setOrders(strictlyFiltered);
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
        (activeBranch as any)?.autoAcceptOrders ??
          (activeBranch as any)?.auto_accept_orders ??
          activeRestaurant.autoAcceptOrders ??
          (activeRestaurant as any).auto_accept_orders
      );

      return {
        name: activeBranch?.name || activeRestaurant.name || "",
        neighborhood: activeBranch?.neighborhood || activeRestaurant.neighborhood || "",
        address: activeBranch?.address || activeRestaurant.address || "",
        phone: activeBranch?.phone || activeRestaurant.phone || "",
        isOpen: isOpenDirtyRef.current ? prev.isOpen : serverOpen,
        autoAcceptOrders: autoAcceptDirtyRef.current ? prev.autoAcceptOrders : serverAutoAccept,
        avgPrepMinutes: Number(
          (activeBranch as any)?.avgPrepMinutes ?? activeRestaurant.avgPrepMinutes ?? 15
        )
      };
    });
  }, [activeRestaurant, activeBranch]);

  const { pendingOrders, kitchenOrders, readyOrders, completedOrders, todayRevenue } = useMemo(() => {
    const pending: any[] = [];
    const kitchen: any[] = [];
    const ready: any[] = [];
    const completed: any[] = [];
    let revenue = 0;

    for (const o of orders) {
      const raw = String(o.rawStatus ?? "").toLowerCase().trim();
      const front = String(o.status ?? "").toLowerCase().trim();
      const deliv = String(o.delivery_status ?? "").toLowerCase().trim();

      const isHandedOverOrClosed =
        raw === "completed" ||
        raw === "delivered" ||
        raw === "cancelled" ||
        raw === "rejected" ||
        front === "in_delivery" ||
        front === "delivered" ||
        front === "cancelled" ||
        deliv === "picked_up" ||
        deliv === "delivered";

      if (isHandedOverOrClosed) {
        completed.push(o);
        if (
          raw === "completed" ||
          front === "delivered" ||
          front === "in_delivery" ||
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
  }, [orders]);

  const handleOrderTransition = async (order: any, nextStatus: string) => {
    const prevOrders = [...orders];

    if (nextStatus === "rejected") {
      setOrders((curr) => curr.filter((item) => item.id !== order.id));
    } else {
      setOrders((curr) =>
        curr.map((item) =>
          item.id === order.id
            ? {
                ...item,
                rawStatus: nextStatus === "accepted" ? "preparing" : nextStatus,
                status: nextStatus === "accepted" ? "preparing" : nextStatus
              }
            : item
        )
      );
    }

    try {
      await updateOrderStatus({
        token: order.token,
        id: order.id,
        status: nextStatus,
        actorId: user?.id
      });
      await loadDashboardData(true);
    } catch {
      setOrders(prevOrders);
    }
  };

  // Handle PNG / JPG photo upload with strict type & small size validation + compact resize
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
    if (!canEditMenu) return;
    setEditingDish(null);
    setImageError("");
    setDishForm({
      name: "",
      price: "",
      category: availableCategories[0] || "Plats",
      description: "",
      image: "/images/cuisines/bigmac.png"
    });
    setIsDishModalOpen(true);
  };

  const openEditDishModal = (dish: DishWithCategory) => {
    if (!canEditMenu) return;
    setEditingDish(dish);
    setImageError("");
    setDishForm({
      name: dish.name,
      price: String(dish.price),
      category: dish.categoryName || availableCategories[0] || "Plats",
      description: dish.description || "",
      image: dish.image || "/images/cuisines/bigmac.png"
    });
    setIsDishModalOpen(true);
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditMenu || !activeRestaurant || !dishForm.name.trim() || !dishForm.price) return;
    setSavingDish(true);

    try {
      const categoryLabel = dishForm.category.trim() || availableCategories[0] || "Plats";
      const dishPayload: Dish = {
        id: editingDish?.id || `dish_${Date.now()}`,
        name: dishForm.name.trim(),
        price: Number(dishForm.price),
        description: dishForm.description.trim(),
        image: dishForm.image.trim() || "/images/cuisines/bigmac.png",
        isAvailable: editingDish?.isAvailable ?? true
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
    if (!canEditMenu || !activeRestaurant) return;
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
    } catch {
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    setSavingSettings(true);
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
        avgPrepMinutes: nextPrep
      };

      await saveRestaurant(payload);

      setDetailedRestaurant((prev) =>
        prev
          ? {
              ...prev,
              isOpen: nextIsOpen,
              autoAcceptOrders: nextAutoAccept,
              avgPrepMinutes: nextPrep
            }
          : prev
      );
      setRestaurants((prev) =>
        prev.map((r) =>
          String(r.id) === String(activeRestaurant.id)
            ? {
                ...r,
                isOpen: nextIsOpen,
                autoAcceptOrders: nextAutoAccept,
                avgPrepMinutes: nextPrep
              }
            : r
        )
      );

      isOpenDirtyRef.current = false;
      setSettingsSavedToast(true);
      setTimeout(() => setSettingsSavedToast(false), 3000);
      await loadDashboardData(true);
    } catch {
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-12 h-12 rounded-full border-3 border-[#FF5A00]/20 border-t-[#FF5A00] animate-spin" />
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1020]">
          Chargement de l'espace partenaire Foodi...
        </p>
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
      subtitle: "Cuisine & remise PIN",
      icon: LayoutDashboard,
      badge: pendingOrders.length + kitchenOrders.length + readyOrders.length,
      badgeTone: pendingOrders.length > 0 ? "orange" : "neutral"
    },
    {
      id: "menu",
      label: "Carte & Produits",
      subtitle: canEditMenu ? "Tableau des plats" : "Catalogue (lecture seule)",
      icon: UtensilsCrossed,
      badge: dishesList.length,
      badgeTone: "neutral"
    },
    {
      id: "history",
      label: "Historique",
      subtitle: "Commandes remises",
      icon: History,
      badge: completedOrders.length,
      badgeTone: "neutral"
    },
    {
      id: "settings",
      label: "Paramètres",
      subtitle: "Temps & préférences",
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
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A8194]">
                {canEditMenu ? "Branche Principale" : "Branche Secondaire"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] active:scale-95 transition-all cursor-pointer"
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
                className={`w-2 h-2 rounded-full transition-colors ${
                  storeForm.isOpen ? "bg-[#12A150] animate-pulse" : "bg-red-500"
                }`}
              />
              <span
                className={`text-[10px] font-black uppercase ${
                  storeForm.isOpen ? "text-[#12A150]" : "text-red-600"
                }`}
              >
                {storeForm.isOpen ? "Service actif" : "Fermé"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
        <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
          Gestion
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl text-left transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                isActive
                  ? "bg-[#0B1020] text-white shadow-md shadow-[#0B1020]/15 translate-x-0.5"
                  : "text-[#0B1020] hover:bg-[#FAF8F5] hover:translate-x-0.5"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-[#FF5A00]" />
              )}
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                    isActive
                      ? "bg-[#FF5A00] text-white scale-105"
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
                  className={`text-[11px] font-black px-2 py-0.5 rounded-full shrink-0 transition-colors ${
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
        <div className="px-2">
          <p className="text-xs font-black text-[#0B1020] truncate">{user?.name}</p>
          <p className="text-[11px] text-[#7A8194] truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/login", { replace: true });
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 active:scale-[0.98] text-red-600 text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex font-sans text-[#0B1020]">
      <style>{`
        @keyframes tabFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .tab-panel-anim {
          animation: tabFadeIn 0.22s ease-out both;
        }
      `}</style>

      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Reçu Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#0B1020]/10 tab-panel-anim">
            <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm">Reçu de commande</h3>
                  <p className="font-mono text-[11px] font-bold text-[#7A8194]">
                    #{receiptOrder.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#FAF8F5] p-3.5 rounded-2xl border border-[#0B1020]/6 text-xs space-y-1">
              <p className="font-black text-[#0B1020]">
                {storeForm.name || activeRestaurant?.name}
              </p>
              <p className="text-[#7A8194]">{receiptOrder.date}</p>
              <p className="text-[#7A8194]">
                Client : <strong className="text-[#0B1020]">{receiptOrder.customerName}</strong>
              </p>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(receiptOrder.items || []).map((it: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2.5 text-xs py-1.5 border-b border-[#0B1020]/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={resolveItemImage(it)}
                      alt={it.name}
                      className="w-9 h-9 rounded-xl object-cover border border-[#0B1020]/8 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        <strong className="text-[#FF5A00]">{it.quantity}x</strong> {it.name}
                      </p>
                      {it.options && (
                        <p className="text-[10px] text-[#7A8194] truncate">{it.options}</p>
                      )}
                    </div>
                  </div>
                  <span className="font-black shrink-0">{it.price * it.quantity} DH</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#0B1020]/8 flex items-center justify-between">
              <span className="text-xs font-black uppercase text-[#7A8194]">Total plats</span>
              <span className="text-lg font-black text-[#FF5A00]">
                {receiptOrder.subtotal ?? receiptOrder.total} DH
              </span>
            </div>

            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="w-full py-2.5 rounded-2xl bg-[#0B1020] hover:bg-[#1c243b] active:scale-[0.99] text-white text-xs font-black transition-all cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white/90 backdrop-blur-md border-b border-[#0B1020]/8 sticky top-0 z-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-[#FAF8F5] border border-[#0B1020]/8 text-[#0B1020] active:scale-95 transition-all cursor-pointer"
              >
                <MenuIcon className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-black text-base sm:text-lg text-[#0B1020] truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
                <p className="text-[11px] text-[#7A8194] hidden sm:block truncate">
                  {storeForm.name || activeRestaurant?.name} •{" "}
                  {storeForm.autoAcceptOrders ? "Auto-accept actif" : "Validation manuelle"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadDashboardData(false)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 active:scale-95 border border-[#0B1020]/8 text-[#0B1020] text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer"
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

        <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-4 rounded-3xl border border-[#0B1020]/8 shadow-xs flex items-center gap-3.5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF3EA] text-[#FF5A00] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  À accepter
                </span>
                <span className="text-2xl font-black text-[#0B1020]">{pendingOrders.length}</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-[#0B1020]/8 shadow-xs flex items-center gap-3.5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  En cuisine
                </span>
                <span className="text-2xl font-black text-[#0B1020]">{kitchenOrders.length}</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-[#0B1020]/8 shadow-xs flex items-center gap-3.5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#12A150] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Prêtes & Code PIN
                </span>
                <span className="text-2xl font-black text-[#0B1020]">{readyOrders.length}</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-3xl border border-[#0B1020]/8 shadow-xs flex items-center gap-3.5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                  Revenus du jour
                </span>
                <span className="text-2xl font-black text-[#0B1020]">{todayRevenue} DH</span>
              </div>
            </div>
          </div>

          <div key={tabTransitionKey} className="tab-panel-anim">
            {/* TAB 1: LIVE ORDERS KANBAN */}
            {activeTab === "orders" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                {/* COLUMN 1: À ACCEPTER */}
                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#0B1020]/8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FF5A00]" />
                      <h2 className="font-black text-xs uppercase tracking-wider">
                        1. Nouvelles commandes
                      </h2>
                    </div>
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#FFF3EA] text-[#FF5A00]">
                      {pendingOrders.length}
                    </span>
                  </div>

                  {pendingOrders.length === 0 ? (
                    <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                      <Clock className="w-8 h-8 mx-auto opacity-25" />
                      <p className="font-bold">Aucune nouvelle commande</p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {pendingOrders.map((order) => (
                        <div
                          key={order.id}
                          className="p-4 rounded-2xl bg-[#FFFDF9] border-2 border-[#FF5A00]/30 space-y-3 shadow-xs transition-all duration-200"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-black text-xs text-[#FF5A00] bg-[#FFF3EA] px-2.5 py-1 rounded-lg">
                              {order.id}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-[#7A8194]">
                                {order.date}
                              </span>
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(order)}
                                className="px-2 py-1 rounded-lg bg-[#FAF8F5] hover:bg-[#0B1020]/5 active:scale-95 border border-[#0B1020]/10 text-[11px] font-black text-[#0B1020] flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-[#FF5A00]" />
                                <span>Reçu</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-black text-sm">{order.customerName}</p>
                              <p className="text-[11px] text-[#7A8194] flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#FF5A00]" />
                                {order.neighborhood}
                              </p>
                            </div>
                            {order.customerPhone && (
                              <span className="text-[11px] font-bold text-[#7A8194] flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {order.customerPhone}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2 pt-2.5 border-t border-[#0B1020]/6">
                            {(order.items || []).map((it: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2.5 bg-white p-2 rounded-xl border border-[#0B1020]/5"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={resolveItemImage(it)}
                                    alt={it.name}
                                    className="w-10 h-10 rounded-xl object-cover border border-[#0B1020]/8 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-extrabold text-xs text-[#0B1020] truncate">
                                      <span className="text-[#FF5A00] font-black">
                                        {it.quantity}x
                                      </span>{" "}
                                      {it.name}
                                    </p>
                                    {it.options && (
                                      <p className="text-[10px] text-[#7A8194] truncate">
                                        {it.options}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="font-black text-xs shrink-0">
                                  {it.price * it.quantity} DH
                                </span>
                              </div>
                            ))}
                          </div>

                          {order.instructions && (
                            <div className="text-[11px] bg-amber-50 text-amber-900 p-2.5 rounded-xl border border-amber-200/70 flex items-start gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                              <span>
                                <strong>Note client :</strong> {order.instructions}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t border-[#0B1020]/6">
                            <span className="text-xs font-bold text-[#7A8194]">Total plats</span>
                            <span className="text-base font-black text-[#0B1020]">
                              {order.subtotal ?? order.total} DH
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOrderTransition(order, "rejected")}
                              className="py-2.5 rounded-xl bg-red-50 hover:bg-red-100 active:scale-[0.98] text-red-600 text-xs font-black transition-all cursor-pointer"
                            >
                              Refuser
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOrderTransition(order, "accepted")}
                              className="foodi-btn-primary py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Accepter</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* COLUMN 2: EN CUISINE */}
                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#0B1020]/8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2">
                      <ChefHat className="w-4 h-4 text-amber-600" />
                      <h2 className="font-black text-xs uppercase tracking-wider">2. En cuisine</h2>
                    </div>
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                      {kitchenOrders.length}
                    </span>
                  </div>

                  {kitchenOrders.length === 0 ? (
                    <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                      <ChefHat className="w-8 h-8 mx-auto opacity-25" />
                      <p className="font-bold">Aucune préparation en cours</p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {kitchenOrders.map((order) => (
                        <div
                          key={order.id}
                          className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8 space-y-3 transition-all duration-200"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-black text-xs">{order.id}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                ~{order.cookingTime || storeForm.avgPrepMinutes || 15} min
                              </span>
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(order)}
                                className="px-2 py-1 rounded-lg bg-white hover:bg-[#0B1020]/5 active:scale-95 border border-[#0B1020]/10 text-[11px] font-black text-[#0B1020] flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-[#FF5A00]" />
                                <span>Reçu</span>
                              </button>
                            </div>
                          </div>

                          <div>
                            <p className="font-black text-sm">{order.customerName}</p>
                            <p className="text-[11px] text-[#7A8194] flex items-center gap-1 mt-0.5">
                              <Bike className="w-3.5 h-3.5 text-[#FF5A00]" />
                              {order.courierName
                                ? `Livreur : ${order.courierName}`
                                : "Attribution du livreur en cours..."}
                            </p>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-[#0B1020]/6">
                            {(order.items || []).map((it: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-[#0B1020]/5"
                              >
                                <img
                                  src={resolveItemImage(it)}
                                  alt={it.name}
                                  className="w-10 h-10 rounded-xl object-cover border border-[#0B1020]/8 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="font-extrabold text-xs text-[#0B1020] truncate">
                                    <span className="text-[#FF5A00] font-black">
                                      {it.quantity}x
                                    </span>{" "}
                                    {it.name}
                                  </p>
                                  {it.options && (
                                    <p className="text-[10px] text-[#7A8194] truncate">
                                      {it.options}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOrderTransition(order, "ready_for_pickup")}
                            className="w-full py-3 rounded-xl bg-[#12A150] hover:bg-[#0f8a44] active:scale-[0.98] text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Prêt</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* COLUMN 3: PRÊTES & CODE PIN */}
                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#0B1020]/8 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#12A150]" />
                      <h2 className="font-black text-xs uppercase tracking-wider">
                        3. Prêtes & Code PIN
                      </h2>
                    </div>
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#12A150]">
                      {readyOrders.length}
                    </span>
                  </div>

                  {readyOrders.length === 0 ? (
                    <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                      <ShoppingBag className="w-8 h-8 mx-auto opacity-25" />
                      <p className="font-bold">Aucune commande prête</p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {readyOrders.map((order) => (
                        <div
                          key={order.id}
                          className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200 space-y-3 transition-all duration-200"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-black text-xs">{order.id}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#12A150]">
                                En attente de remise
                              </span>
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(order)}
                                className="px-2 py-1 rounded-lg bg-white hover:bg-[#0B1020]/5 active:scale-95 border border-emerald-200 text-[11px] font-black text-[#0B1020] flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-[#12A150]" />
                                <span>Reçu</span>
                              </button>
                            </div>
                          </div>

                          <div className="bg-white p-3.5 rounded-2xl border border-emerald-200 text-center space-y-1 shadow-2xs">
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#7A8194] block">
                              Code PIN Remise Livreur
                            </span>
                            <span className="font-mono text-2xl font-black tracking-[0.28em] text-[#0B1020]">
                              {order.pickupVerificationCode || "----"}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {(order.items || []).map((it: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center gap-2 bg-white/80 p-1.5 rounded-xl border border-emerald-100"
                              >
                                <img
                                  src={resolveItemImage(it)}
                                  alt={it.name}
                                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                                />
                                <span className="text-xs font-bold truncate">
                                  <strong className="text-[#12A150]">{it.quantity}x</strong> {it.name}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="pt-1 text-xs space-y-1">
                            <p className="font-black text-[#0B1020] flex items-center gap-1.5">
                              <Bike className="w-3.5 h-3.5 text-[#12A150]" />
                              <span>{order.courierName || "Livreur en approche"}</span>
                            </p>
                            <p className="text-[11px] text-[#7A8194] leading-snug">
                              Validation automatique dès que le livreur saisit le code PIN.
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: CARTE & PRODUITS (TABLEAU DES PLATS — ÉDITABLE UNIQUEMENT PAR LA BRANCHE PRINCIPALE) */}
            {activeTab === "menu" && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B1020]/8">
                  <div>
                    <h2 className="font-black text-base">Tableau des plats</h2>
                    <p className="text-xs text-[#7A8194]">
                      {dishesList.length} plat(s) disponibles sur la carte {activeRestaurant?.name}.
                    </p>
                  </div>

                  {canEditMenu ? (
                    <button
                      type="button"
                      onClick={openAddDishModal}
                      className="foodi-btn-primary px-4 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ajouter un plat</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/10 text-[11px] font-black text-[#7A8194]">
                      <Lock className="w-3.5 h-3.5 text-[#FF5A00]" />
                      <span>Lecture seule • Carte gérée par la branche principale</span>
                    </span>
                  )}
                </div>

                {dishesList.length === 0 ? (
                  <div className="py-14 text-center text-xs text-[#7A8194] space-y-2">
                    <UtensilsCrossed className="w-9 h-9 mx-auto opacity-30" />
                    <p className="font-bold">Aucun plat trouvé dans le tableau</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#0B1020]/8 text-[10px] font-black uppercase tracking-wider text-[#7A8194]">
                          <th className="py-3 px-3">Image</th>
                          <th className="py-3 px-3">Plat & Description</th>
                          <th className="py-3 px-3">Catégorie</th>
                          <th className="py-3 px-3">Prix</th>
                          {canEditMenu && <th className="py-3 px-3 text-right">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1020]/6">
                        {dishesList.map((dish) => (
                          <tr
                            key={dish.id}
                            className="hover:bg-[#FAF8F5] transition-colors"
                          >
                            <td className="py-3 px-3 w-16">
                              <img
                                src={dish.image || "/images/cuisines/bigmac.png"}
                                alt={dish.name}
                                className="w-12 h-12 rounded-xl object-cover border border-[#0B1020]/8 bg-[#FAF8F5]"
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
                              {dish.price} DH
                            </td>
                            {canEditMenu && (
                              <td className="py-3 px-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditDishModal(dish)}
                                    className="p-2 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020]/5 active:scale-95 text-[#0B1020] transition-all cursor-pointer"
                                    title="Modifier"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteDish(dish.id)}
                                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 transition-all cursor-pointer"
                                    title="Supprimer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: HISTORIQUE */}
            {activeTab === "history" && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#0B1020]/8 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-black text-base">Historique des commandes</h2>
                    <p className="text-xs text-[#7A8194]">
                      Commandes remises au livreur via code PIN, livrées ou annulées.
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
                                <div className="flex items-center gap-2.5">
                                  <div className="flex items-center -space-x-2 shrink-0">
                                    {(o.items || []).slice(0, 3).map((it: any, i: number) => (
                                      <img
                                        key={i}
                                        src={resolveItemImage(it)}
                                        alt={it.name}
                                        title={`${it.quantity}x ${it.name}`}
                                        className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-2xs bg-[#FAF8F5]"
                                      />
                                    ))}
                                  </div>
                                  <span className="text-[11px] font-bold text-[#0B1020] truncate max-w-[180px]">
                                    {(o.items || [])
                                      .map((it: any) => `${it.quantity}x ${it.name}`)
                                      .join(", ")}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 font-bold">{o.customerName}</td>
                              <td className="py-3.5 px-3 text-[#7A8194] font-semibold">
                                {o.courierName || "—"}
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
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0B1020] hover:text-white active:scale-95 border border-[#0B1020]/10 text-[11px] font-black transition-all cursor-pointer"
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

            {/* TAB 4: PARAMÈTRES (Name & Address locked; prep time & toggles editable) */}
            {activeTab === "settings" && (
              <form
                onSubmit={handleSaveSettings}
                className="max-w-2xl bg-white rounded-3xl p-6 border border-[#0B1020]/8 shadow-xs space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#0B1020]/8">
                  <div>
                    <h2 className="font-black text-base">Paramètres de la branche</h2>
                    <p className="text-xs text-[#7A8194]">
                      Modifiez le temps de préparation, l'ouverture et l'acceptation automatique.
                    </p>
                  </div>
                  {settingsSavedToast && (
                    <span className="text-xs font-black text-[#12A150] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 tab-panel-anim">
                      Modifications enregistrées
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-bold text-[#7A8194] flex items-center gap-1 mb-1">
                      <span>Nom de la branche</span>
                      <Lock className="w-3 h-3 text-[#7A8194]" />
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
                      <Lock className="w-3 h-3 text-[#7A8194]" />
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
                      <span>Adresse complète</span>
                      <Lock className="w-3 h-3 text-[#7A8194]" />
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

                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                    <div>
                      <span className="font-black block">Établissement ouvert</span>
                      <span className="text-[10px] text-[#7A8194]">Recevoir des commandes</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        isOpenDirtyRef.current = true;
                        setStoreForm((prev) => ({ ...prev, isOpen: !prev.isOpen }));
                      }}
                      className={`w-12 h-7 rounded-full transition-colors duration-200 p-1 cursor-pointer ${
                        storeForm.isOpen ? "bg-[#12A150]" : "bg-[#0B1020]/20"
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                          storeForm.isOpen ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#FF5A00]" />
                      <div>
                        <span className="font-black block">Acceptation automatique des commandes</span>
                        <span className="text-[11px] text-[#7A8194]">
                          Accepte automatiquement les nouvelles commandes et les envoie en cuisine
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
                      className={`w-12 h-7 rounded-full transition-colors duration-200 p-1 cursor-pointer ${
                        storeForm.autoAcceptOrders ? "bg-[#FF5A00]" : "bg-[#0B1020]/20"
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                          storeForm.autoAcceptOrders ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="foodi-btn-primary px-6 py-3 rounded-2xl text-xs font-black active:scale-[0.98] transition-all cursor-pointer shadow-sm"
                >
                  {savingSettings ? "Enregistrement..." : "Enregistrer les paramètres"}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>

      {/* Add/Edit Dish Modal (Main Branch Only) */}
      {isDishModalOpen && canEditMenu && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDish}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl tab-panel-anim"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#0B1020]/8">
              <h3 className="font-black text-base">
                {editingDish ? "Modifier le plat" : "Nouveau plat"}
              </h3>
              <button
                type="button"
                onClick={() => setIsDishModalOpen(false)}
                className="p-1.5 rounded-xl text-[#7A8194] hover:text-[#0B1020] active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#7A8194] block mb-1">Nom du plat</label>
                <input
                  type="text"
                  required
                  value={dishForm.name}
                  onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/10 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Prix (DH)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={dishForm.price}
                    onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/10 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7A8194] block mb-1">Catégorie</label>
                  <select
                    value={dishForm.category}
                    onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1020]/10 bg-white font-bold cursor-pointer focus:outline-none focus:border-[#FF5A00]"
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
                  Photo du plat (PNG ou JPG uniquement • max 1,5 Mo)
                </label>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F5] border border-[#0B1020]/8">
                  <img
                    src={dishForm.image || "/images/cuisines/bigmac.png"}
                    alt="Aperçu"
                    className="w-14 h-14 rounded-xl object-cover border border-[#0B1020]/10 bg-white shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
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
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#0B1020] hover:text-white active:scale-95 border border-[#0B1020]/15 text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#FF5A00]" />
                      <span>Importer PNG / JPG</span>
                    </button>
                    <p className="text-[10px] text-[#7A8194]">
                      Formats acceptés : .png, .jpg • Taille légère recommandée
                    </p>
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
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#7A8194] hover:text-[#0B1020] active:scale-95 transition-all cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingDish}
                className="foodi-btn-primary px-5 py-2.5 rounded-xl text-xs font-black active:scale-[0.98] transition-all cursor-pointer"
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