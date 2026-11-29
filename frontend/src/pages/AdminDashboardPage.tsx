import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  apiFetch,
  fetchRestaurants,
  fetchOrders,
  fetchTarifs,
  fetchPendingApplications,
  apiUpdateApplicationStatus,
  saveRestaurant
} from "../services/api";
import { useApp } from "../context/AppContext";
import { OrderReceiptModal } from "../components/OrderReceiptModal";
import {
  AdminCourier,
  AdminRestaurant,
  AdminTab,
  AdminUserAccount,
  PlatformPricingSettings,
  RestaurantBranch
} from "../types/adminTypes";
import { downloadCsvFile } from "../utils/adminCsvExport";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { AdminHeader } from "../components/admin/AdminHeader";
import { AdminOverviewTab } from "../components/admin/AdminOverviewTab";
import { AdminDemandesTab } from "../components/admin/AdminDemandesTab";
import { AdminDriverDossier } from "../components/admin/AdminDriverDossier";
import { AdminRestaurantDossier } from "../components/admin/AdminRestaurantDossier";
import { AdminFleetAndPartnersTab } from "../components/admin/AdminFleetAndPartnersTab";
import { AdminOrdersTab } from "../components/admin/AdminOrdersTab";
import { AdminOrderDetail } from "../components/admin/AdminOrderDetail";
import { AdminUsersTab } from "../components/admin/AdminUsersTab";
import { AdminPricingAndSettingsTab } from "../components/admin/AdminPricingAndSettingsTab";
import {
  AddDriverModal,
  AddRestaurantModal,
  BanConfirmModal,
  ImageLightboxModal,
  ResetPasswordModal
} from "../components/admin/AdminModals";

const DEFAULT_PRICING: PlatformPricingSettings = {
  pricePerKm: 4,
  minDeliveryFee: 8,
  smallOrderThreshold: 50,
  smallOrderFee: 5,
  defaultCommissionRate: 15,
  serviceStatus: "active",
  supportPhone: "+212 5 28 84 92 10",
  supportEmail: "supervision@foodi.ma"
};

function mapCourierRecord(c: any, idx: number): AdminCourier {
  return {
    id: String(c.id || `DRV-${idx + 1}`),
    userId: c.userId ? String(c.userId) : (c.user_id ? String(c.user_id) : undefined),
    fullName: c.fullName || c.full_name || c.name || "Coursier Foodi",
    phone: c.phone || c.phone_number || "",
    email: c.email || "",
    cin: c.cin || c.cin_number || "",
    lat: typeof c.lat === "number" ? c.lat : Number(c.lat) || 30.415 + (idx * 0.003),
    lng: typeof c.lng === "number" ? c.lng : Number(c.lng) || -9.58 + (idx * 0.003),
    isOnline: Boolean(c.isOnline ?? c.is_online),
    vehicleType: c.vehicleType || c.vehicle_type || "motorcycle",
    vehicleBrand: c.vehicleBrand || c.vehicle_brand || "Yamaha",
    vehicleModel: c.vehicleModel || c.vehicle_model || "",
    vehiclePlate: c.vehiclePlate || c.license_plate || "",
    licenseNumber: c.licenseNumber || c.license_number || "",
    status:
      c.status === "approved" || c.approval_status === "approved"
        ? "active"
        : c.status || c.approval_status || "pending",
    appliedDate: c.appliedDate || c.created_at || new Date().toLocaleDateString("fr-FR"),
    rating: typeof c.rating === "number" ? c.rating : Number(c.rating) || 5.0,
    totalDeliveries:
      typeof c.totalDeliveries === "number"
        ? c.totalDeliveries
        : Number(c.total_deliveries) || 0,
    assignedOrdersCount:
      typeof c.assignedOrdersCount === "number"
        ? c.assignedOrdersCount
        : Number(c.totalDeliveries ?? c.total_deliveries) || 0,
    photoUrl: c.photoUrl || c.avatar_path || "/images/ui/driver-reference.jpg",
    documents: {
  cinPhotoUrl: c.documents?.cinPhotoUrl || "",
  cinBackUrl: c.documents?.cinBackUrl || "",
  licensePhotoUrl: c.documents?.licensePhotoUrl || "",
  registrationCardUrl: c.documents?.registrationCardUrl || "",
  insuranceUrl: c.documents?.insuranceUrl || "",
vehiclePhotoUrl: c.documents?.vehiclePhotoUrl || "",
},
    reviews: Array.isArray(c.reviews) ? c.reviews : []
  };
}

function mapRestaurantRecord(r: any, idx: number): AdminRestaurant {
  const branches: RestaurantBranch[] =
    Array.isArray(r.branches) && r.branches.length > 0
      ? r.branches.map((b: any, bIdx: number) => ({
          id: String(b.id || `b_${bIdx}`),
          name: b.name || r.name,
          neighborhood: b.neighborhood || r.neighborhood || "Agadir",
          address: b.address || r.address || "Agadir, Maroc",
          lat: Number(b.lat) || 30.415,
          lng: Number(b.lng) || -9.562,
          phone: b.phone || r.phone || ""
        }))
      : [
          {
            id: `${r.id}_b1`,
            name: `${r.name} (${r.neighborhood || "Agadir"})`,
            neighborhood: r.neighborhood || "Agadir",
            address: r.address || "Agadir, Maroc",
            lat: Number(r.lat) || 30.415,
            lng: Number(r.lng) || -9.562,
            phone: r.phone || r.phone_number || ""
          }
        ];

  return {
    id: String(r.id || `REST-${idx + 1}`),
    slug: r.slug,
    name: r.name || "Restaurant Partenaire",
    managerName: r.managerName || r.manager_name || "Gérant Partenaire",
    managerCin: r.managerCin || r.manager_cin || "",
    managerPhone: r.managerPhone || r.manager_phone || r.phone || r.phone_number || "",
    phone: r.phone || r.phone_number || "",
    email: r.email || r.managerEmail || `${r.slug || "contact"}@foodi.ma`,
    cuisine: r.cuisine || "Restauration",
    description: r.description || "",
    city: r.city || "Agadir",
    neighborhood: r.neighborhood || "Agadir",
    address: r.address || "Agadir, Maroc",
    lat: Number(r.lat ?? r.latitude) || 30.4278,
    lng: Number(r.lng ?? r.longitude) || -9.5981,
    rcNumber: r.rcNumber || r.rc_number || "",
    iceNumber: r.iceNumber || r.ice_number || "",
    patenteNumber: r.patenteNumber || r.patente_number || "",
    ibanRib: r.ibanRib || r.iban_rib || "",
    openingHours: r.openingHours || r.opening_hours || "11:00 - 23:00",
    branchesCount: branches.length,
    commissionRate: Number(r.commissionRate ?? r.commission_percentage ?? 15),
    deliveryPricingMode:
      r.deliveryPricingMode === "fixed" || r.delivery_pricing_mode === "fixed"
        ? "fixed"
        : "km",
    customDeliveryFee: Number(
      r.customDeliveryFee ?? r.base_delivery_fee ?? r.deliveryFee ?? 12
    ),
    status:
      r.status === "approved" || r.approval_status === "approved"
        ? "active"
        : r.status || r.approval_status || "active",
    appliedDate: r.appliedDate || r.created_at || new Date().toLocaleDateString("fr-FR"),
    logo: r.logo || r.logo_path || "/images/restaurants/crusti.jpg",
    cover: r.cover || r.cover_image_path || r.cover_path || "",
    menuPath: r.menuPath || r.menu_path || null,
    rating: Number(r.rating ?? r.rating_cache ?? 5.0),
    totalOrders: Number(r.totalOrders ?? 0),
    avgPrepMinutes: Number(r.avgPrepMinutes ?? r.estimated_prep_time_minutes ?? 20),
    branches
  };
}

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const routeParams = useParams<{ id?: string }>();
  const { user, logout } = useApp() as any;

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<AdminTab>("vue");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [savingAction, setSavingAction] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  // Active dossier & order viewing state
  const [viewingDriverDossierId, setViewingDriverDossierId] = useState<string | null>(null);
  const [viewingRestauDossierId, setViewingRestauDossierId] = useState<string | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(routeParams.id || null);
  const [receiptOrder, setReceiptOrder] = useState<any | null>(null);
  const [zoomImage, setZoomImage] = useState<{ title: string; url: string } | null>(null);

  // Core entities state
  const [couriers, setCouriers] = useState<AdminCourier[]>([]);
  const [restaurants, setRestaurants] = useState<AdminRestaurant[]>([]);
  const [ordersList, setOrdersList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<AdminUserAccount[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [pricingSettings, setPricingSettings] =
    useState<PlatformPricingSettings>(DEFAULT_PRICING);

  // Modal triggers
  const [showAddDriverModal, setShowAddDriverModal] = useState<boolean>(false);
  const [showAddRestauModal, setShowAddRestauModal] = useState<boolean>(false);
  const [resetPasswordUser, setResetPasswordUser] = useState<AdminUserAccount | null>(null);
  const [banModalUser, setBanModalUser] = useState<AdminUserAccount | null>(null);
  const [modalActionLoading, setModalActionLoading] = useState<boolean>(false);

  // Edit forms
  const [driverEditForm, setDriverEditForm] = useState<{
    fullName: string;
    phone: string;
    email: string;
    cin: string;
    vehicleType: "motorcycle" | "car" | "bicycle";
    vehicleBrand: string;
    vehicleModel: string;
    vehiclePlate: string;
    licenseNumber: string;
    status: "pending" | "active" | "suspended" | "rejected";
    isOnline: boolean;
  } | null>(null);

  const [restauEditForm, setRestauEditForm] = useState<{
    name: string;
    managerName: string;
    managerCin?: string;
    managerPhone?: string;
    phone: string;
    email: string;
    cuisine?: string;
    description?: string;
    neighborhood?: string;
    city?: string;
    address?: string;
    lat?: number;
    lng?: number;
    rcNumber: string;
    iceNumber: string;
    patenteNumber?: string;
    ibanRib?: string;
    openingHours?: string;
    commissionRate: number;
    deliveryPricingMode: "km" | "fixed";
    customDeliveryFee: number;
    avgPrepMinutes?: number;
    status: "pending" | "active" | "suspended" | "rejected";
  } | null>(null);

  const [newDriverForm, setNewDriverForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    cin: "",
    vehicleType: "motorcycle",
    vehicleBrand: "",
    vehicleModel: "",
    vehiclePlate: "",
    licenseNumber: ""
  });

  const [newRestauForm, setNewRestauForm] = useState({
    name: "",
    managerName: "",
    phone: "",
    email: "",
    cuisine: "",
    neighborhood: "",
    address: "",
    rcNumber: "",
    iceNumber: "",
    commissionRate: 15,
    deliveryPricingMode: "km" as "km" | "fixed",
    customDeliveryFee: 12,
    avgPrepMinutes: 20
  });

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone?: "success" | "error";
  } | null>(null);

  const showToast = useCallback((text: string, tone: "success" | "error" = "success") => {
    setToastMessage({ text, tone });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Synchronize route order parameter if route changes
  useEffect(() => {
    if (routeParams.id) {
      setViewingOrderId(routeParams.id);
      setActiveTab("commandes");
    }
  }, [routeParams.id]);

  // Load all platform data
  const loadAllAdminData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [restList, pendingRes, allDriversRes, ordersRes, tarifsRes, usersRes] =
        await Promise.all([
          fetchRestaurants({ forceRefresh: true }).catch(() => []),
          fetchPendingApplications().catch(() => null),
          apiFetch("/admin/drivers").catch(() => null),
          fetchOrders().catch(() => []),
          fetchTarifs().catch(() => null),
          apiFetch<any>("/admin/users").catch(() => null)
        ]);

      // 1. Process Restaurants
      if (Array.isArray(restList) && restList.length > 0) {
        setRestaurants((prev) => {
          const map = new Map(prev.map((r) => [String(r.id), r]));
          restList.forEach((r: any, idx: number) => {
            const mapped = mapRestaurantRecord(r, idx);
            map.set(String(mapped.id), mapped);
          });
          if (pendingRes?.pendingRestaurants && Array.isArray(pendingRes.pendingRestaurants)) {
            pendingRes.pendingRestaurants.forEach((r: any, idx: number) => {
              const mapped = mapRestaurantRecord(
                { ...r, status: r.status || "pending" },
                idx
              );
              map.set(String(mapped.id), mapped);
            });
          }
          return Array.from(map.values());
        });
      } else if (pendingRes?.pendingRestaurants && Array.isArray(pendingRes.pendingRestaurants)) {
        setRestaurants((prev) => {
          const map = new Map(prev.map((r) => [String(r.id), r]));
          pendingRes.pendingRestaurants.forEach((r: any, idx: number) => {
            const mapped = mapRestaurantRecord(
              { ...r, status: r.status || "pending" },
              idx
            );
            map.set(String(mapped.id), mapped);
          });
          return Array.from(map.values());
        });
      }

      // 2. Process Couriers
      setCouriers((prev) => {
        const map = new Map(prev.map((c) => [String(c.id), c]));
        const driverArray = Array.isArray(allDriversRes)
          ? allDriversRes
          : Array.isArray((allDriversRes as any)?.drivers)
          ? (allDriversRes as any).drivers
          : [];

        if (driverArray.length > 0) {
          driverArray.forEach((d: any, idx: number) => {
            const mapped = mapCourierRecord(d, idx);
            map.set(String(mapped.id), mapped);
          });
        }
        if (pendingRes?.pendingDrivers && Array.isArray(pendingRes.pendingDrivers)) {
          pendingRes.pendingDrivers.forEach((d: any, idx: number) => {
            const mapped = mapCourierRecord({ ...d, status: d.status || "pending" }, idx);
            map.set(String(mapped.id), mapped);
          });
        }
        return Array.from(map.values());
      });

      // 3. Process Orders
      if (Array.isArray(ordersRes) && ordersRes.length > 0) {
        setOrdersList(ordersRes);
      }

      // 4. Process Tarifs
      if (tarifsRes) {
        setPricingSettings((prev) => ({
          ...prev,
          pricePerKm: (tarifsRes as any).pricePerKm ?? (tarifsRes as any).price_per_km ?? prev.pricePerKm,
          minDeliveryFee: (tarifsRes as any).minDeliveryFee ?? (tarifsRes as any).min_delivery_fee ?? prev.minDeliveryFee,
          smallOrderThreshold:
            (tarifsRes as any).smallOrderThreshold ?? (tarifsRes as any).small_order_threshold ?? prev.smallOrderThreshold,
          smallOrderFee: (tarifsRes as any).smallOrderFee ?? (tarifsRes as any).small_order_fee ?? prev.smallOrderFee,
          defaultCommissionRate:
            (tarifsRes as any).defaultCommissionRate ?? (tarifsRes as any).default_commission_rate ?? prev.defaultCommissionRate
        }));
      }

      // 5. Process Users
      if (usersRes?.success && Array.isArray(usersRes.users)) {
        setUsersList(usersRes.users);
      } else if (Array.isArray(usersRes)) {
        setUsersList(usersRes);
      }
    } catch (err) {
      console.warn("Erreur chargement données supervision admin:", err);
      if (!silent) showToast("Impossible de synchroniser avec le serveur", "error");
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [showToast]);

  // Initial load and periodic polling
  useEffect(() => {
    loadAllAdminData();
    const interval = setInterval(() => loadAllAdminData(true), 15000);
    return () => clearInterval(interval);
  }, [loadAllAdminData]);

  // Computed metrics
  const pendingCouriers = useMemo(
    () => couriers.filter((c) => c.status === "pending"),
    [couriers]
  );

  const pendingRestaurants = useMemo(
    () => restaurants.filter((r) => r.status === "pending"),
    [restaurants]
  );

  const onlineCouriersCount = useMemo(
    () => couriers.filter((c) => c.isOnline).length,
    [couriers]
  );

  const validOrders = useMemo(
    () =>
      ordersList.filter((o) => {
        const raw = String(o.rawStatus ?? o.status ?? "").toLowerCase();
        return raw !== "cancelled" && raw !== "rejected";
      }),
    [ordersList]
  );

  const totalRevenue = useMemo(
    () => validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [validOrders]
  );

  const totalFoodiCommission = useMemo(() => {
    return validOrders.reduce((acc, o) => {
      const subtotal =
        Number(o.subtotal) ||
        Math.max(0, (Number(o.total) || 0) - (Number(o.deliveryFee) || 0));
      const rest = restaurants.find(
        (r) =>
          String(r.id) === String(o.restaurantId) ||
          r.name.toLowerCase() === String(o.restaurantName || "").toLowerCase()
      );
      const rate = rest?.commissionRate ?? pricingSettings.defaultCommissionRate;
      return acc + (subtotal * rate) / 100;
    }, 0);
  }, [validOrders, restaurants, pricingSettings.defaultCommissionRate]);

  // Filtering couriers, restaurants, orders
  const filteredCouriers = useMemo(() => {
    return couriers.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.cin.toLowerCase().includes(q) ||
          c.vehiclePlate.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [couriers, statusFilter, searchQuery]);

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.managerName.toLowerCase().includes(q) ||
          r.neighborhood.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.rcNumber.toLowerCase().includes(q) ||
          r.iceNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [restaurants, statusFilter, searchQuery]);

  const filteredOrders = useMemo(() => {
    return ordersList.filter((o) => {
      const raw = String(o.rawStatus ?? o.status ?? "").toLowerCase();
      if (statusFilter === "completed" && !raw.includes("livré") && raw !== "delivered")
        return false;
      if (
        statusFilter === "pending" &&
        (raw.includes("livré") ||
          raw === "delivered" ||
          raw.includes("annul") ||
          raw === "cancelled")
      )
        return false;
      if (statusFilter === "cancelled" && !raw.includes("annul") && raw !== "cancelled")
        return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          String(o.id).toLowerCase().includes(q) ||
          String(o.restaurantName || "").toLowerCase().includes(q) ||
          String(o.customerName || "").toLowerCase().includes(q) ||
          String(o.courierName || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ordersList, statusFilter, searchQuery]);

  // Active Dossiers
  const activeDriverDossier = useMemo(() => {
    if (!viewingDriverDossierId) return null;
    return (
      couriers.find(
        (c) => String(c.id).toLowerCase() === String(viewingDriverDossierId).toLowerCase()
      ) || null
    );
  }, [couriers, viewingDriverDossierId]);

  const activeRestauDossier = useMemo(() => {
    if (!viewingRestauDossierId) return null;
    return (
      restaurants.find(
        (r) => String(r.id).toLowerCase() === String(viewingRestauDossierId).toLowerCase()
      ) || null
    );
  }, [restaurants, viewingRestauDossierId]);

  const activeOrderDetails = useMemo(() => {
    if (!viewingOrderId) return null;
    return (
      ordersList.find(
        (o) => String(o.id).toLowerCase() === String(viewingOrderId).toLowerCase()
      ) || null
    );
  }, [ordersList, viewingOrderId]);

  // Sync Edit Forms when active dossier changes
  useEffect(() => {
    if (activeDriverDossier) {
      setDriverEditForm({
        fullName: activeDriverDossier.fullName,
        phone: activeDriverDossier.phone,
        email: activeDriverDossier.email,
        cin: activeDriverDossier.cin,
        vehicleType: activeDriverDossier.vehicleType,
        vehicleBrand: activeDriverDossier.vehicleBrand,
        vehicleModel: activeDriverDossier.vehicleModel,
        vehiclePlate: activeDriverDossier.vehiclePlate,
        licenseNumber: activeDriverDossier.licenseNumber,
        status: activeDriverDossier.status,
        isOnline: activeDriverDossier.isOnline
      });
    } else {
      setDriverEditForm(null);
    }
  }, [activeDriverDossier]);

  useEffect(() => {
    if (activeRestauDossier) {
      setRestauEditForm({
        name: activeRestauDossier.name,
        managerName: activeRestauDossier.managerName,
        managerCin: activeRestauDossier.managerCin || "",
        managerPhone: activeRestauDossier.managerPhone || activeRestauDossier.phone,
        phone: activeRestauDossier.phone,
        email: activeRestauDossier.email,
        cuisine: activeRestauDossier.cuisine,
        description: activeRestauDossier.description || "",
        neighborhood: activeRestauDossier.neighborhood,
        city: activeRestauDossier.city || "Agadir",
        address: activeRestauDossier.address,
        lat: activeRestauDossier.lat,
        lng: activeRestauDossier.lng,
        rcNumber: activeRestauDossier.rcNumber,
        iceNumber: activeRestauDossier.iceNumber,
        patenteNumber: activeRestauDossier.patenteNumber || "",
        ibanRib: activeRestauDossier.ibanRib || "",
        openingHours: activeRestauDossier.openingHours || "11:00 - 23:00",
        commissionRate: activeRestauDossier.commissionRate,
        deliveryPricingMode: activeRestauDossier.deliveryPricingMode,
        customDeliveryFee: activeRestauDossier.customDeliveryFee,
        avgPrepMinutes: activeRestauDossier.avgPrepMinutes || 20,
        status: activeRestauDossier.status
      });
    } else {
      setRestauEditForm(null);
    }
  }, [activeRestauDossier]);

  // Handlers for status updates
  const handleUpdateCourierStatus = async (
    id: string,
    status: "active" | "suspended" | "rejected"
  ) => {
    const label =
      status === "active" ? "activé" : status === "suspended" ? "suspendu" : "rejeté";
    setCouriers((prev) =>
      prev.map((c) =>
        String(c.id).toLowerCase() === String(id).toLowerCase() ? { ...c, status } : c
      )
    );
    try {
      await apiUpdateApplicationStatus("driver", id, status).catch(() => null);
    } catch {
      // Keep optimistic
    }
    showToast(`Coursier ${label} avec succès`);
  };

  const handleUpdateRestaurantStatus = async (
    id: string,
    status: "active" | "suspended" | "rejected"
  ) => {
    const label =
      status === "active" ? "validé" : status === "suspended" ? "suspendu" : "refusé";
    setRestaurants((prev) =>
      prev.map((r) =>
        String(r.id).toLowerCase() === String(id).toLowerCase() ? { ...r, status } : r
      )
    );
    try {
      await apiUpdateApplicationStatus("restaurant", id, status).catch(() => null);
    } catch {
      // Keep optimistic
    }
    showToast(`Restaurant ${label} avec succès`);
  };

  const handleSaveDriverDossier = async () => {
    if (!viewingDriverDossierId || !activeDriverDossier || !driverEditForm) return;
    setSavingAction(true);
    setCouriers((prev) =>
      prev.map((c) =>
        String(c.id).toLowerCase() === String(viewingDriverDossierId).toLowerCase()
          ? { ...c, ...driverEditForm }
          : c
      )
    );
    try {
      await apiFetch(`/admin/drivers/${viewingDriverDossierId}`, {
        method: "PUT",
        body: JSON.stringify(driverEditForm)
      }).catch(() => null);

      if (
        driverEditForm.status !== activeDriverDossier.status &&
        driverEditForm.status !== "pending"
      ) {
        await apiUpdateApplicationStatus(
          "driver",
          viewingDriverDossierId,
          driverEditForm.status
        ).catch(() => null);
      }
    } finally {
      setSavingAction(false);
    }
    showToast("Dossier livreur mis à jour avec succès");
  };

  const handleSaveRestauDossier = async () => {
    if (!viewingRestauDossierId || !activeRestauDossier || !restauEditForm) return;
    setSavingAction(true);
    setRestaurants((prev) =>
      prev.map((r) =>
        String(r.id).toLowerCase() === String(viewingRestauDossierId).toLowerCase()
          ? { ...r, ...restauEditForm }
          : r
      )
    );
    try {
      await saveRestaurant({
        id: viewingRestauDossierId,
        ...restauEditForm,
        deliveryFee: restauEditForm.customDeliveryFee
      }).catch(() => null);

      if (
        restauEditForm.status !== activeRestauDossier.status &&
        restauEditForm.status !== "pending"
      ) {
        await apiUpdateApplicationStatus(
          "restaurant",
          viewingRestauDossierId,
          restauEditForm.status
        ).catch(() => null);
      }
    } finally {
      setSavingAction(false);
    }
    showToast("Dossier restaurant mis à jour avec succès");
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      await apiFetch("/settings/tarifs", {
        method: "POST",
        body: JSON.stringify({
          price_per_km: pricingSettings.pricePerKm,
          min_delivery_fee: pricingSettings.minDeliveryFee,
          small_order_threshold: pricingSettings.smallOrderThreshold,
          small_order_fee: pricingSettings.smallOrderFee,
          default_commission_rate: pricingSettings.defaultCommissionRate
        })
      }).catch(() => null);
      showToast("Paramètres & tarification enregistrés");
    } finally {
      setSavingAction(false);
    }
  };

  const handleCreateDriverDemand = async () => {
    if (!newDriverForm.fullName.trim() || !newDriverForm.phone.trim() || !newDriverForm.cin.trim()) {
      showToast("Veuillez renseigner nom, téléphone et CIN", "error");
      return;
    }
    const newId = `DRV-${Date.now().toString(36).toUpperCase()}`;
    const newCourier: AdminCourier = {
      id: newId,
      fullName: newDriverForm.fullName.trim(),
      phone: newDriverForm.phone.trim(),
      email: newDriverForm.email.trim(),
      cin: newDriverForm.cin.trim(),
      lat: 30.415,
      lng: -9.58,
      isOnline: false,
      vehicleType: (newDriverForm.vehicleType as any) || "motorcycle",
      vehicleBrand: newDriverForm.vehicleBrand.trim() || "Moto",
      vehicleModel: newDriverForm.vehicleModel.trim() || "",
      vehiclePlate: newDriverForm.vehiclePlate.trim() || "",
      licenseNumber: newDriverForm.licenseNumber.trim() || "",
      status: "pending",
      appliedDate: new Date().toLocaleDateString("fr-FR"),
      rating: 5.0,
      totalDeliveries: 0,
      assignedOrdersCount: 0,
      photoUrl: "/images/ui/driver-reference.jpg",
      documents: {
        cinPhotoUrl: "",
        cinBackUrl: "",
        vehiclePhotoUrl: "",
        licensePhotoUrl: "",
        registrationCardUrl: "",
        insuranceUrl: ""
      },
      reviews: []
    };
    setCouriers((prev) => [newCourier, ...prev]);
    setShowAddDriverModal(false);
    setNewDriverForm({
      fullName: "",
      phone: "",
      email: "",
      cin: "",
      vehicleType: "motorcycle",
      vehicleBrand: "",
      vehicleModel: "",
      vehiclePlate: "",
      licenseNumber: ""
    });
    showToast("Candidature livreur ajoutée avec succès");
  };

  const handleCreateRestauDemand = async () => {
    if (
      !newRestauForm.name.trim() ||
      !newRestauForm.phone.trim() ||
      !newRestauForm.managerName.trim()
    ) {
      showToast("Veuillez renseigner nom, gérant et téléphone", "error");
      return;
    }
    const newRestaurant: AdminRestaurant = {
      id: `REST-${Date.now().toString(36).toUpperCase()}`,
      name: newRestauForm.name.trim(),
      managerName: newRestauForm.managerName.trim(),
      phone: newRestauForm.phone.trim(),
      email: newRestauForm.email.trim(),
      cuisine: newRestauForm.cuisine.trim() || "Restauration",
      neighborhood: newRestauForm.neighborhood.trim() || "Agadir",
      address: newRestauForm.address.trim() || "Agadir, Maroc",
      rcNumber: newRestauForm.rcNumber.trim(),
      iceNumber: newRestauForm.iceNumber.trim(),
      branchesCount: 1,
      commissionRate: newRestauForm.commissionRate || 15,
      deliveryPricingMode: newRestauForm.deliveryPricingMode || "km",
      customDeliveryFee: newRestauForm.customDeliveryFee || 12,
      status: "pending",
      appliedDate: new Date().toLocaleDateString("fr-FR"),
      logo: "/images/restaurants/crusti.jpg",
      rating: 5.0,
      totalOrders: 0,
      avgPrepMinutes: newRestauForm.avgPrepMinutes || 20,
      branches: [
        {
          id: `b_${Date.now()}`,
          name: `${newRestauForm.name.trim()} (${newRestauForm.neighborhood.trim() || "Agadir"})`,
          neighborhood: newRestauForm.neighborhood.trim() || "Agadir",
          address: newRestauForm.address.trim() || "Agadir, Maroc",
          lat: 30.415,
          lng: -9.562,
          phone: newRestauForm.phone.trim()
        }
      ]
    };
    setRestaurants((prev) => [newRestaurant, ...prev]);
    setShowAddRestauModal(false);
    setNewRestauForm({
      name: "",
      managerName: "",
      phone: "",
      email: "",
      cuisine: "",
      neighborhood: "",
      address: "",
      rcNumber: "",
      iceNumber: "",
      commissionRate: 15,
      deliveryPricingMode: "km",
      customDeliveryFee: 12,
      avgPrepMinutes: 20
    });
    showToast("Demande restaurant ajoutée avec succès");
  };

  // User Management Handlers (Requirement 4)
  const handleResetUserPassword = async (newPassword: string) => {
    if (!resetPasswordUser) return;
    setModalActionLoading(true);
    try {
      const res = await apiFetch<any>(`/admin/users/${resetPasswordUser.id}/password`, {
        method: "PUT",
        body: JSON.stringify({ password: newPassword })
      });
      showToast(res?.message || `Mot de passe mis à jour pour ${resetPasswordUser.name}`);
    } catch (err: any) {
      showToast(err?.message || "Erreur lors du changement de mot de passe", "error");
      throw err;
    } finally {
      setModalActionLoading(false);
    }
  };

  const handleBanUser = async (
    targetUser: AdminUserAccount,
    isBanning: boolean,
    reason?: string
  ) => {
    setModalActionLoading(true);
    try {
      const res = await apiFetch<any>(`/admin/users/${targetUser.id}/ban`, {
        method: "PATCH",
        body: JSON.stringify({
          is_banned: isBanning,
          ban_reason: reason
        })
      });

      // Update local state
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? {
                ...u,
                isBanned: isBanning,
                status: isBanning ? "banned" : "active",
                banReason: isBanning ? reason || "Compte banni" : null
              }
            : u
        )
      );

      showToast(
        res?.message ||
          `Compte ${targetUser.name} ${isBanning ? "banni" : "débanni"} avec succès`
      );
    } catch (err: any) {
      showToast(err?.message || "Erreur lors de la modification du statut utilisateur", "error");
    } finally {
      setModalActionLoading(false);
    }
  };

  // CSV Export Handler
  const handleExportCsv = (scope: "orders" | "couriers" | "restaurants" | "summary") => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (scope === "orders") {
      downloadCsvFile(
        `foodi-commandes-${stamp}.csv`,
        [
          "ID",
          "Date",
          "Restaurant",
          "Client",
          "Livreur",
          "Sous-total (DH)",
          "Livraison (DH)",
          "Total (DH)",
          "Statut"
        ],
        filteredOrders.map((o) => [
          o.id,
          o.date || "",
          o.restaurantName || "",
          o.customerName || "Client Foodi",
          o.courierName || "Non assigné",
          o.subtotal ?? Math.max(0, (Number(o.total) || 0) - (Number(o.deliveryFee) || 0)),
          o.deliveryFee ?? 0,
          o.total ?? 0,
          o.statusLabel || o.status || ""
        ])
      );
      showToast("Export CSV des commandes téléchargé");
    } else if (scope === "couriers") {
      downloadCsvFile(
        `foodi-livreurs-${stamp}.csv`,
        [
          "ID",
          "Nom Complet",
          "Téléphone",
          "Email",
          "CIN",
          "Véhicule",
          "Plaque",
          "Permis",
          "En ligne",
          "Statut",
          "Courses",
          "Note"
        ],
        filteredCouriers.map((c) => [
          c.id,
          c.fullName,
          c.phone,
          c.email,
          c.cin,
          `${c.vehicleBrand} ${c.vehicleModel}`.trim() || c.vehicleType,
          c.vehiclePlate,
          c.licenseNumber,
          c.isOnline ? "Oui" : "Non",
          c.status,
          c.totalDeliveries,
          c.rating
        ])
      );
      showToast("Export CSV des livreurs téléchargé");
    } else if (scope === "restaurants") {
      downloadCsvFile(
        `foodi-restaurants-${stamp}.csv`,
        [
          "ID",
          "Restaurant",
          "Gérant",
          "Téléphone",
          "Email",
          "Cuisine",
          "Quartier",
          "RC",
          "ICE",
          "Succursales",
          "Commission (%)",
          "Mode Livraison",
          "Statut"
        ],
        filteredRestaurants.map((r) => [
          r.id,
          r.name,
          r.managerName,
          r.phone,
          r.email,
          r.cuisine,
          r.neighborhood,
          r.rcNumber,
          r.iceNumber,
          r.branches.length,
          r.commissionRate,
          r.deliveryPricingMode === "km"
            ? `${pricingSettings.pricePerKm} DH/km`
            : `${r.customDeliveryFee} DH fixe`,
          r.status
        ])
      );
      showToast("Export CSV des restaurants téléchargé");
    } else {
      downloadCsvFile(
        `foodi-synthese-agadir-${stamp}.csv`,
        ["Indicateur", "Valeur"],
        [
          ["Volume total commandes valides (DH)", totalRevenue],
          ["Commissions nettes Foodi (DH)", totalFoodiCommission],
          ["Taux commission standard (%)", pricingSettings.defaultCommissionRate],
          ["Total commandes enregistrées", ordersList.length],
          ["Livreurs inscrits", couriers.length],
          ["Livreurs en ligne", onlineCouriersCount],
          ["Candidatures livreurs en attente", pendingCouriers.length],
          ["Restaurants partenaires", restaurants.length],
          ["Demandes restaurants en attente", pendingRestaurants.length],
          ["Comptes utilisateurs inscrits", usersList.length]
        ]
      );
      showToast("Rapport de synthèse CSV téléchargé");
    }
  };

  const handleExportAdminPdf = async () => {
    setExportingPdf(true);
    try {
      const token =
        localStorage.getItem("token") || localStorage.getItem("auth_token") || "";
      const apiBase = (import.meta as any).env?.VITE_API_URL || "/api";
      const response = await fetch(`${apiBase}/restaurant/reports/statistics-pdf`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error("Erreur génération PDF");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `foodi-rapport-general-${new Date().toISOString().slice(0, 10)}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      showToast("Rapport PDF généré avec succès");
    } catch {
      showToast("Impossible de télécharger le rapport PDF", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setViewingDriverDossierId(null);
    setViewingRestauDossierId(null);
    setViewingOrderId(null);
    setStatusFilter("all");
    setMobileMenuOpen(false);
    if (routeParams.id) navigate("/admin", { replace: true });
  };

  const getDynamicHeaderTitle = () => {
    if (viewingOrderId) return `Commande #${viewingOrderId}`;
    if (viewingDriverDossierId)
      return `Dossier Livreur • ${activeDriverDossier?.fullName || viewingDriverDossierId}`;
    if (viewingRestauDossierId)
      return `Dossier Restaurant • ${activeRestauDossier?.name || viewingRestauDossierId}`;
    switch (activeTab) {
      case "vue":
        return "Vue d'ensemble";
      case "dossiers_livreurs":
        return "Candidatures Livreurs";
      case "dossiers_restaurants":
        return "Demandes Restaurants";
      case "livreurs":
        return "Flotte Livreurs";
      case "restaurants":
        return "Restaurants";
      case "commandes":
        return "Commandes en direct";
      case "utilisateurs":
        return "Gestion des Utilisateurs";
      case "tarifs":
        return "Tarification & Frais";
      case "parametres":
        return "Paramètres Plateforme";
      default:
        return "Supervision Foodi";
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex font-sans text-[#0B1020]">
      {/* 1. Modular Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={selectTab}
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        onLogout={() => {
          logout();
          navigate("/login", { replace: true });
        }}
        pendingCouriersCount={pendingCouriers.length}
        pendingRestaurantsCount={pendingRestaurants.length}
        onlineCouriersCount={onlineCouriersCount}
        couriersTotalCount={couriers.length}
        restaurantsTotalCount={restaurants.length}
        ordersTotalCount={ordersList.length}
        usersTotalCount={usersList.length}
        isViewingDossierOrOrder={
          Boolean(viewingDriverDossierId || viewingRestauDossierId || viewingOrderId)
        }
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 2. Modular Header */}
        <AdminHeader
          title={getDynamicHeaderTitle()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={() => loadAllAdminData(false)}
          refreshing={refreshing}
          onExportPdf={handleExportAdminPdf}
          exportingPdf={exportingPdf}
          serviceStatus={pricingSettings.serviceStatus}
        />

        {/* 3. Main Dynamic Body */}
        <main className="flex-1 max-w-[1480px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Order Detail View */}
          {viewingOrderId ? (
            <AdminOrderDetail
              order={activeOrderDetails}
              couriers={couriers}
              onBack={() => {
                setViewingOrderId(null);
                if (routeParams.id) navigate("/admin");
              }}
              onOpenReceipt={(o) => setReceiptOrder(o)}
              onViewDriverDossier={(drvId) => {
                setViewingOrderId(null);
                setViewingDriverDossierId(drvId);
              }}
            />
          ) : viewingDriverDossierId && activeDriverDossier && driverEditForm ? (
            /* Driver Dossier View */
            <AdminDriverDossier
              dossier={activeDriverDossier}
              editForm={driverEditForm}
              setEditForm={setDriverEditForm}
              onSave={handleSaveDriverDossier}
              savingAction={savingAction}
              onUpdateStatus={handleUpdateCourierStatus}
              onBack={() => setViewingDriverDossierId(null)}
              onZoomImage={setZoomImage}
            />
          ) : viewingRestauDossierId && activeRestauDossier && restauEditForm ? (
            /* Restaurant Dossier View */
            <AdminRestaurantDossier
              dossier={activeRestauDossier}
              editForm={restauEditForm}
              setEditForm={setRestauEditForm}
              onSave={handleSaveRestauDossier}
              savingAction={savingAction}
              onUpdateStatus={handleUpdateRestaurantStatus}
              onBack={() => setViewingRestauDossierId(null)}
              onZoomImage={setZoomImage}
              pricingSettings={pricingSettings}
            />
          ) : activeTab === "vue" ? (
            /* Vue d'ensemble */
            <AdminOverviewTab
              totalRevenue={totalRevenue}
              totalFoodiCommission={totalFoodiCommission}
              onlineCouriersCount={onlineCouriersCount}
              totalCouriersCount={couriers.length}
              totalOrdersCount={ordersList.length}
              pendingCouriers={pendingCouriers}
              pendingRestaurants={pendingRestaurants}
              couriers={couriers}
              onSelectTab={selectTab}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onExportSummaryCsv={() => handleExportCsv("summary")}
            />
          ) : activeTab === "dossiers_livreurs" ? (
            /* Candidatures Livreurs */
            <AdminDemandesTab
              type="drivers"
              pendingCouriers={pendingCouriers}
              pendingRestaurants={pendingRestaurants}
              onOpenAddModal={() => setShowAddDriverModal(true)}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              onUpdateCourierStatus={handleUpdateCourierStatus}
              onUpdateRestaurantStatus={handleUpdateRestaurantStatus}
            />
          ) : activeTab === "dossiers_restaurants" ? (
            /* Demandes Restaurants */
            <AdminDemandesTab
              type="restaurants"
              pendingCouriers={pendingCouriers}
              pendingRestaurants={pendingRestaurants}
              onOpenAddModal={() => setShowAddRestauModal(true)}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              onUpdateCourierStatus={handleUpdateCourierStatus}
              onUpdateRestaurantStatus={handleUpdateRestaurantStatus}
            />
          ) : activeTab === "livreurs" ? (
            /* Flotte Livreurs */
            <AdminFleetAndPartnersTab
              tab="livreurs"
              couriers={couriers}
              restaurants={restaurants}
              filteredCouriers={filteredCouriers}
              filteredRestaurants={filteredRestaurants}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onOpenAddModal={() => setShowAddDriverModal(true)}
              onExportCsv={handleExportCsv}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              pricingSettings={pricingSettings}
            />
          ) : activeTab === "restaurants" ? (
            /* Restaurants Partenaires */
            <AdminFleetAndPartnersTab
              tab="restaurants"
              couriers={couriers}
              restaurants={restaurants}
              filteredCouriers={filteredCouriers}
              filteredRestaurants={filteredRestaurants}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onOpenAddModal={() => setShowAddRestauModal(true)}
              onExportCsv={handleExportCsv}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              pricingSettings={pricingSettings}
            />
          ) : activeTab === "commandes" ? (
            /* Commandes en Direct */
            <AdminOrdersTab
              ordersList={ordersList}
              filteredOrders={filteredOrders}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onExportCsv={() => handleExportCsv("orders")}
              onOpenReceipt={(o) => setReceiptOrder(o)}
              onViewOrder={(id) => setViewingOrderId(id)}
            />
          ) : activeTab === "utilisateurs" ? (
            /* Utilisateurs */
            <AdminUsersTab
              users={usersList}
              loading={usersLoading}
              onOpenResetPasswordModal={(u) => setResetPasswordUser(u)}
              onOpenBanModal={(u) => setBanModalUser(u)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          ) : activeTab === "tarifs" ? (
            /* Tarification */
            <AdminPricingAndSettingsTab
              tab="tarifs"
              pricingSettings={pricingSettings}
              setPricingSettings={setPricingSettings}
              onSavePricing={handleSavePricing}
              savingAction={savingAction}
            />
          ) : (
            /* Paramètres Plateforme */
            <AdminPricingAndSettingsTab
              tab="parametres"
              pricingSettings={pricingSettings}
              setPricingSettings={setPricingSettings}
              onSavePricing={handleSavePricing}
              savingAction={savingAction}
            />
          )}
        </main>
      </div>

      {/* 4. Modals */}
      <OrderReceiptModal
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
        viewerRole="admin"
      />

      <AddDriverModal
        isOpen={showAddDriverModal}
        onClose={() => setShowAddDriverModal(false)}
        form={newDriverForm}
        setForm={setNewDriverForm}
        onSubmit={handleCreateDriverDemand}
      />

      <AddRestaurantModal
        isOpen={showAddRestauModal}
        onClose={() => setShowAddRestauModal(false)}
        form={newRestauForm}
        setForm={setNewRestauForm}
        onSubmit={handleCreateRestauDemand}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetPasswordUser)}
        user={resetPasswordUser}
        onClose={() => setResetPasswordUser(null)}
        onSubmit={handleResetUserPassword}
        loading={modalActionLoading}
      />

      <BanConfirmModal
        isOpen={Boolean(banModalUser)}
        user={banModalUser}
        onClose={() => setBanModalUser(null)}
        onConfirm={handleBanUser}
        loading={modalActionLoading}
      />

      <ImageLightboxModal
        zoomImage={zoomImage}
        onClose={() => setZoomImage(null)}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl text-xs font-black flex items-center gap-2 ${
              toastMessage.tone === "error"
                ? "bg-red-600 text-white"
                : "bg-[#0B1020] text-white"
            }`}
          >
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}
    </div>
  );
};
