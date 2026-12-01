import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createAdminRestaurantBranch,
  downloadRestaurantStatisticsPdf,
  fetchAdminDrivers,
  fetchAdminUsers,
  fetchRestaurants,
  fetchOrders,
  fetchTarifs,
  fetchPendingApplications,
  apiUpdateApplicationStatus,
  resetAdminUserPassword,
  savePlatformTarifs,
  saveRestaurant,
  toggleAdminUserBan,
  updateAdminDriver,
} from "../services/api";
import { useApp } from "../context/AppContext";
import { OrderReceiptModal } from "../components/OrderReceiptModal";
import {
  AdminCourier,
  AdminRestaurant,
  AdminTab,
  AdminUserAccount,
  CreateBranchPayload,
  DriverEditForm,
  PlatformPricingSettings,
  RestaurantBranch,
  RestaurantEditForm,
} from "../types/adminTypes";
import { downloadCsvFile } from "../utils/adminCsvExport";
import { downloadBlobFile, safeStr } from "../utils/formatters";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { AdminHeader } from "../components/admin/AdminHeader";
import { AdminOverviewTab } from "../components/admin/AdminOverviewTab";
import { AdminDemandesTab } from "../components/admin/AdminDemandesTab";
import { AdminDriverDossier } from "../components/admin/AdminDriverDossier";
import { AdminRestaurantDossier } from "../components/admin/AdminRestaurantDossier";
import { AdminUserDossier } from "../components/admin/AdminUserDossier";
import { AdminFleetAndPartnersTab } from "../components/admin/AdminFleetAndPartnersTab";
import { AdminOrdersTab } from "../components/admin/AdminOrdersTab";
import { AdminOrderDetail } from "../components/admin/AdminOrderDetail";
import { AdminUsersTab } from "../components/admin/AdminUsersTab";
import { AdminPricingAndSettingsTab } from "../components/admin/AdminPricingAndSettingsTab";
import {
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
    id: safeStr(c?.id, `DRV-${idx + 1}`),
    userId: c?.userId ? String(c.userId) : c?.user_id ? String(c.user_id) : undefined,
    fullName: safeStr(c?.fullName || c?.full_name || c?.name, "Coursier Foodi"),
    phone: safeStr(c?.phone || c?.phone_number, ""),
    email: safeStr(c?.email, ""),
    cin: safeStr(c?.cin || c?.cin_number, ""),
    lat: typeof c?.lat === "number" ? c.lat : Number(c?.lat) || 30.415 + idx * 0.003,
    lng: typeof c?.lng === "number" ? c.lng : Number(c?.lng) || -9.58 + idx * 0.003,
    isOnline: Boolean(c?.isOnline ?? c?.is_online),
    vehicleType: c?.vehicleType || c?.vehicle_type || "motorcycle",
    vehicleBrand: safeStr(c?.vehicleBrand || c?.vehicle_brand, "Yamaha"),
    vehicleModel: safeStr(c?.vehicleModel || c?.vehicle_model, ""),
    vehiclePlate: safeStr(c?.vehiclePlate || c?.license_plate, ""),
    licenseNumber: safeStr(c?.licenseNumber || c?.license_number, ""),
    status:
      c?.status === "approved" || c?.approval_status === "approved"
        ? "active"
        : c?.status || c?.approval_status || "pending",
    appliedDate: safeStr(c?.appliedDate || c?.created_at || c?.createdAt, ""),
    rating: typeof c?.rating === "number" ? c.rating : Number(c?.rating) || 5.0,
    totalDeliveries:
      typeof c?.totalDeliveries === "number"
        ? c.totalDeliveries
        : Number(c?.total_deliveries) || 0,
    assignedOrdersCount:
      typeof c?.assignedOrdersCount === "number"
        ? c.assignedOrdersCount
        : Number(c?.totalDeliveries ?? c?.total_deliveries) || 0,
    photoUrl: safeStr(c?.photoUrl || c?.avatar_path, "/images/ui/driver-reference.jpg"),
    documents: {
      cinPhotoUrl: safeStr(c?.documents?.cinPhotoUrl, ""),
      cinBackUrl: safeStr(c?.documents?.cinBackUrl, ""),
      licensePhotoUrl: safeStr(c?.documents?.licensePhotoUrl, ""),
      registrationCardUrl: safeStr(c?.documents?.registrationCardUrl, ""),
      insuranceUrl: safeStr(c?.documents?.insuranceUrl, ""),
      vehiclePhotoUrl: safeStr(c?.documents?.vehiclePhotoUrl, "")
    },
    reviews: Array.isArray(c?.reviews) ? c.reviews : []
  };
}

function mapRestaurantRecord(r: any, idx: number): AdminRestaurant {
  const branches: RestaurantBranch[] =
    Array.isArray(r?.branches) && r.branches.length > 0
      ? r.branches.map((b: any, bIdx: number) => ({
          id: safeStr(b?.id, `b_${bIdx}`),
          name: safeStr(b?.name || r?.name, "Point de vente"),
          neighborhood: safeStr(b?.neighborhood || r?.neighborhood, "Agadir"),
          address: safeStr(b?.address || r?.address, "Agadir, Maroc"),
          lat: Number(b?.lat) || 30.415,
          lng: Number(b?.lng) || -9.562,
          phone: safeStr(b?.phone || r?.phone, "")
        }))
      : [
          {
            id: `${safeStr(r?.id, `REST-${idx + 1}`)}_b1`,
            name: `${safeStr(r?.name, "Restaurant")} (${safeStr(r?.neighborhood, "Agadir")})`,
            neighborhood: safeStr(r?.neighborhood, "Agadir"),
            address: safeStr(r?.address, "Agadir, Maroc"),
            lat: Number(r?.lat) || 30.415,
            lng: Number(r?.lng) || -9.562,
            phone: safeStr(r?.phone || r?.phone_number, "")
          }
        ];

  return {
    id: safeStr(r?.id, `REST-${idx + 1}`),
    slug: r?.slug,
    name: safeStr(r?.name, "Restaurant Partenaire"),
    managerName: safeStr(r?.managerName || r?.manager_name, "Gérant Partenaire"),
    managerCin: safeStr(r?.managerCin || r?.manager_cin, ""),
    managerPhone: safeStr(
      r?.managerPhone || r?.manager_phone || r?.phone || r?.phone_number,
      ""
    ),
    phone: safeStr(r?.phone || r?.phone_number, ""),
    email: safeStr(
      r?.email || r?.managerEmail,
      `${safeStr(r?.slug, "contact")}@foodi.ma`
    ),
    cuisine: safeStr(r?.cuisine, "Restauration"),
    description: safeStr(r?.description, ""),
    city: safeStr(r?.city, "Agadir"),
    neighborhood: safeStr(r?.neighborhood, "Agadir"),
    address: safeStr(r?.address, "Agadir, Maroc"),
    lat: Number(r?.lat ?? r?.latitude) || 30.4278,
    lng: Number(r?.lng ?? r?.longitude) || -9.5981,
    rcNumber: safeStr(r?.rcNumber || r?.rc_number, ""),
    iceNumber: safeStr(r?.iceNumber || r?.ice_number, ""),
    patenteNumber: safeStr(r?.patenteNumber || r?.patente_number, ""),
    ibanRib: safeStr(r?.ibanRib || r?.iban_rib, ""),
    openingHours: safeStr(r?.openingHours || r?.opening_hours, "11:00 - 23:00"),
    branchesCount: branches.length,
    commissionRate: Number(r?.commissionRate ?? r?.commission_percentage ?? 15),
    deliveryPricingMode:
      r?.deliveryPricingMode === "fixed" || r?.delivery_pricing_mode === "fixed"
        ? "fixed"
        : "km",
    customDeliveryFee: Number(
      r?.customDeliveryFee ?? r?.base_delivery_fee ?? r?.deliveryFee ?? 12
    ),
    status:
      r?.status === "approved" || r?.approval_status === "approved"
        ? "active"
        : r?.status || r?.approval_status || "active",
    appliedDate: safeStr(r?.appliedDate || r?.created_at || r?.createdAt, ""),
    logo: safeStr(r?.logo || r?.logo_path, "/images/restaurants/crusti.jpg"),
    cover: safeStr(r?.cover || r?.cover_image_path || r?.cover_path, ""),
    menuPath: r?.menuPath || r?.menu_path || null,
    rating: Number(r?.rating ?? r?.rating_cache ?? 5.0),
    totalOrders: Number(r?.totalOrders ?? 0),
    avgPrepMinutes: Number(r?.avgPrepMinutes ?? r?.estimated_prep_time_minutes ?? 20),
    branches
  };
}

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const routeParams = useParams<{ id?: string }>();
  const { logout } = useApp() as any;

  const [activeTab, setActiveTab] = useState<AdminTab>("vue");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [savingAction, setSavingAction] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const [viewingDriverDossierId, setViewingDriverDossierId] = useState<string | null>(null);
  const [viewingRestauDossierId, setViewingRestauDossierId] = useState<string | null>(null);
  const [viewingUserDossierId, setViewingUserDossierId] = useState<string | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(routeParams.id || null);
  const [receiptOrder, setReceiptOrder] = useState<any | null>(null);
  const [zoomImage, setZoomImage] = useState<{ title: string; url: string } | null>(null);

  const [couriers, setCouriers] = useState<AdminCourier[]>([]);
  const [restaurants, setRestaurants] = useState<AdminRestaurant[]>([]);
  const [ordersList, setOrdersList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<AdminUserAccount[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [pricingSettings, setPricingSettings] =
    useState<PlatformPricingSettings>(DEFAULT_PRICING);

  const [resetPasswordUser, setResetPasswordUser] = useState<AdminUserAccount | null>(null);
  const [banModalUser, setBanModalUser] = useState<AdminUserAccount | null>(null);
  const [modalActionLoading, setModalActionLoading] = useState<boolean>(false);

  const [driverEditForm, setDriverEditForm] = useState<DriverEditForm | null>(null);
  const [restauEditForm, setRestauEditForm] = useState<RestaurantEditForm | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone?: "success" | "error";
  } | null>(null);

  const showToast = useCallback((text: string, tone: "success" | "error" = "success") => {
    setToastMessage({ text, tone });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  useEffect(() => {
    if (routeParams.id) {
      setViewingOrderId(routeParams.id);
      setActiveTab("commandes");
    }
  }, [routeParams.id]);

  const loadAllAdminData = useCallback(async (silent = false) => {
    if (!silent) {
      setRefreshing(true);
      setUsersLoading(true);
    }

    const safeCall = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch {
        return fallback;
      }
    };

    try {
      const [restList, pendingRes, allDriversRes, ordersRes, tarifsRes, usersRes] =
        await Promise.all([
          safeCall(() => fetchRestaurants({ forceRefresh: true }), []),
          safeCall(() => fetchPendingApplications(), null),
          safeCall(() => fetchAdminDrivers(), null),
          safeCall(() => fetchOrders(), []),
          safeCall(() => fetchTarifs(), null),
          safeCall(() => fetchAdminUsers(), null)
        ]);

      const hasMainRestaurants = Array.isArray(restList) && restList.length > 0;
      const hasPendingRestaurants =
        Array.isArray(pendingRes?.pendingRestaurants) &&
        pendingRes.pendingRestaurants.length > 0;

      if (hasMainRestaurants || hasPendingRestaurants) {
        setRestaurants((prev) => {
          const map = new Map(prev.map((r) => [String(r.id), r]));
          if (hasMainRestaurants) {
            restList.forEach((r: any, idx: number) => {
              const existing = map.get(String(r?.id));
              const mapped = mapRestaurantRecord(r, idx);
              map.set(String(mapped.id), {
                ...mapped,
                appliedDate: mapped.appliedDate || existing?.appliedDate || ""
              });
            });
          }
          if (hasPendingRestaurants) {
            pendingRes.pendingRestaurants.forEach((r: any, idx: number) => {
              const existing = map.get(String(r?.id));
              const mapped = mapRestaurantRecord({ ...r, status: r?.status || "pending" }, idx);
              map.set(String(mapped.id), {
                ...mapped,
                appliedDate: mapped.appliedDate || existing?.appliedDate || ""
              });
            });
          }
          return Array.from(map.values());
        });
      }

      const driverArray = Array.isArray(allDriversRes)
        ? allDriversRes
        : Array.isArray(allDriversRes?.drivers)
        ? allDriversRes.drivers
        : [];
      const hasPendingDrivers =
        Array.isArray(pendingRes?.pendingDrivers) && pendingRes.pendingDrivers.length > 0;

      if (driverArray.length > 0 || hasPendingDrivers) {
        setCouriers((prev) => {
          const map = new Map(prev.map((c) => [String(c.id), c]));
          const mergeCourier = (raw: any, idx: number) => {
            const mapped = mapCourierRecord(raw, idx);
            const existing = map.get(String(mapped.id));
            map.set(String(mapped.id), {
              ...mapped,
              userId: mapped.userId || existing?.userId,
              appliedDate: mapped.appliedDate || existing?.appliedDate || "",
              photoUrl: mapped.photoUrl || existing?.photoUrl || "/images/ui/driver-reference.jpg",
              documents: {
                cinPhotoUrl: mapped.documents?.cinPhotoUrl || existing?.documents?.cinPhotoUrl || "",
                cinBackUrl: mapped.documents?.cinBackUrl || existing?.documents?.cinBackUrl || "",
                licensePhotoUrl:
                  mapped.documents?.licensePhotoUrl || existing?.documents?.licensePhotoUrl || "",
                registrationCardUrl:
                  mapped.documents?.registrationCardUrl ||
                  existing?.documents?.registrationCardUrl ||
                  "",
                insuranceUrl:
                  mapped.documents?.insuranceUrl || existing?.documents?.insuranceUrl || "",
                vehiclePhotoUrl:
                  mapped.documents?.vehiclePhotoUrl || existing?.documents?.vehiclePhotoUrl || ""
              }
            });
          };

          driverArray.forEach((d: any, idx: number) => mergeCourier(d, idx));
          if (hasPendingDrivers) {
            pendingRes.pendingDrivers.forEach((d: any, idx: number) =>
              mergeCourier({ ...d, status: d?.status || "pending" }, idx)
            );
          }
          return Array.from(map.values());
        });
      }

      if (Array.isArray(ordersRes) && ordersRes.length > 0) {
        setOrdersList(ordersRes);
      }

      if (tarifsRes && typeof tarifsRes === "object") {
        setPricingSettings((prev) => ({
          ...prev,
          pricePerKm:
            (tarifsRes as any).pricePerKm ?? (tarifsRes as any).price_per_km ?? prev.pricePerKm,
          minDeliveryFee:
            (tarifsRes as any).minDeliveryFee ??
            (tarifsRes as any).min_delivery_fee ??
            prev.minDeliveryFee,
          smallOrderThreshold:
            (tarifsRes as any).smallOrderThreshold ??
            (tarifsRes as any).small_order_threshold ??
            prev.smallOrderThreshold,
          smallOrderFee:
            (tarifsRes as any).smallOrderFee ??
            (tarifsRes as any).small_order_fee ??
            prev.smallOrderFee,
          defaultCommissionRate:
            (tarifsRes as any).defaultCommissionRate ??
            (tarifsRes as any).default_commission_rate ??
            prev.defaultCommissionRate
        }));
      }

      if (Array.isArray(usersRes?.users)) {
        setUsersList(usersRes.users);
      } else if (Array.isArray(usersRes?.data)) {
        setUsersList(usersRes.data);
      } else if (Array.isArray(usersRes)) {
        setUsersList(usersRes);
      }
    } finally {
      if (!silent) {
        setRefreshing(false);
        setUsersLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
    const interval = setInterval(() => loadAllAdminData(true), 15000);
    return () => clearInterval(interval);
  }, [loadAllAdminData]);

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
        const raw = safeStr(o?.rawStatus ?? o?.status).toLowerCase();
        return raw !== "cancelled" && raw !== "rejected";
      }),
    [ordersList]
  );

  const totalRevenue = useMemo(
    () => validOrders.reduce((sum, o) => sum + (Number(o?.total) || 0), 0),
    [validOrders]
  );

  const totalFoodiCommission = useMemo(() => {
    return validOrders.reduce((acc, o) => {
      const subtotal =
        Number(o?.subtotal) ||
        Math.max(0, (Number(o?.total) || 0) - (Number(o?.deliveryFee) || 0));
      const rest = restaurants.find(
        (r) =>
          String(r.id) === String(o?.restaurantId) ||
          safeStr(r.name).toLowerCase() === safeStr(o?.restaurantName).toLowerCase()
      );
      const rate = rest?.commissionRate ?? pricingSettings.defaultCommissionRate;
      return acc + (subtotal * rate) / 100;
    }, 0);
  }, [validOrders, restaurants, pricingSettings.defaultCommissionRate]);

  const filteredCouriers = useMemo(() => {
    return couriers.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          safeStr(c.fullName).toLowerCase().includes(q) ||
          safeStr(c.phone).toLowerCase().includes(q) ||
          safeStr(c.cin).toLowerCase().includes(q) ||
          safeStr(c.vehiclePlate).toLowerCase().includes(q)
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
          safeStr(r.name).toLowerCase().includes(q) ||
          safeStr(r.managerName).toLowerCase().includes(q) ||
          safeStr(r.neighborhood).toLowerCase().includes(q) ||
          safeStr(r.cuisine).toLowerCase().includes(q) ||
          safeStr(r.rcNumber).toLowerCase().includes(q) ||
          safeStr(r.iceNumber).toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [restaurants, statusFilter, searchQuery]);

  const filteredOrders = useMemo(() => {
    return ordersList.filter((o) => {
      const raw = safeStr(o?.rawStatus ?? o?.status).toLowerCase();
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
          safeStr(o?.id).toLowerCase().includes(q) ||
          safeStr(o?.restaurantName).toLowerCase().includes(q) ||
          safeStr(o?.customerName).toLowerCase().includes(q) ||
          safeStr(o?.courierName).toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ordersList, statusFilter, searchQuery]);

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

  const activeUserDossier = useMemo(() => {
    if (!viewingUserDossierId) return null;
    return (
      usersList.find(
        (u) => String(u.id).toLowerCase() === String(viewingUserDossierId).toLowerCase()
      ) || null
    );
  }, [usersList, viewingUserDossierId]);

  const activeOrderDetails = useMemo(() => {
    if (!viewingOrderId) return null;
    return (
      ordersList.find(
        (o) => safeStr(o?.id).toLowerCase() === String(viewingOrderId).toLowerCase()
      ) || null
    );
  }, [ordersList, viewingOrderId]);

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
    await apiUpdateApplicationStatus("driver", id, status).catch(() => null);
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
    await apiUpdateApplicationStatus("restaurant", id, status).catch(() => null);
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
      await updateAdminDriver(viewingDriverDossierId, driverEditForm).catch(() => null);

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

  const handleCreateBranch = async (rest: AdminRestaurant, payload: CreateBranchPayload) => {
    const res = await createAdminRestaurantBranch(rest.id, payload);

    const createdBranch: RestaurantBranch = {
      id: safeStr(res?.branch?.id ?? res?.data?.id ?? res?.id, `b_${Date.now()}`),
      name: safeStr(res?.branch?.name ?? res?.data?.name, payload.branchName),
      neighborhood: safeStr(
        res?.branch?.neighborhood ?? res?.data?.neighborhood,
        payload.neighborhood
      ),
      address: safeStr(res?.branch?.address ?? res?.data?.address, payload.address),
      lat: Number(res?.branch?.lat ?? res?.data?.lat ?? payload.lat),
      lng: Number(res?.branch?.lng ?? res?.data?.lng ?? payload.lng),
      phone: safeStr(res?.branch?.phone ?? res?.data?.phone, payload.phone)
    };

    setRestaurants((prev) =>
      prev.map((r) => {
        if (String(r.id) !== String(rest.id)) return r;
        const nextBranches = [...(Array.isArray(r.branches) ? r.branches : []), createdBranch];
        return {
          ...r,
          branches: nextBranches,
          branchesCount: nextBranches.length
        };
      })
    );

    if (res?.user || res?.manager) {
      const createdUser = res.user || res.manager;
      setUsersList((prev) => {
        if (prev.some((u) => String(u.id) === String(createdUser.id))) return prev;
        return [createdUser, ...prev];
      });
    }

    showToast(`Point de vente "${createdBranch.name}" créé avec succès`);
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      await savePlatformTarifs({
        price_per_km: pricingSettings.pricePerKm,
        min_delivery_fee: pricingSettings.minDeliveryFee,
        small_order_threshold: pricingSettings.smallOrderThreshold,
        small_order_fee: pricingSettings.smallOrderFee,
        default_commission_rate: pricingSettings.defaultCommissionRate
      }).catch(() => null);
      showToast("Paramètres & tarification enregistrés");
    } finally {
      setSavingAction(false);
    }
  };

  const handleResetUserPassword = async (newPassword: string) => {
    if (!resetPasswordUser) return;
    setModalActionLoading(true);
    try {
      const res = await resetAdminUserPassword(resetPasswordUser.id, newPassword);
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
      const res = await toggleAdminUserBan(targetUser.id, isBanning, reason);

      setUsersList((prev) =>
        prev.map((u) =>
          String(u.id) === String(targetUser.id)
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

  const handleOpenRestaurantAccount = async (
    rest: AdminRestaurant,
    branch?: RestaurantBranch
  ) => {
    const rAny = rest as any;
    const bAny = branch as any;
    let currentUsers = usersList;

    if (currentUsers.length === 0) {
      try {
        const usersRes = await fetchAdminUsers();
        const fetched = Array.isArray(usersRes?.users)
          ? usersRes.users
          : Array.isArray(usersRes?.data)
          ? usersRes.data
          : Array.isArray(usersRes)
          ? usersRes
          : [];
        if (fetched.length > 0) {
          setUsersList(fetched);
          currentUsers = fetched;
        }
      } catch {
        // Ignore if endpoint unavailable
      }
    }

    const matchedUser = currentUsers.find((u: any) => {
      if (bAny?.managerId && String(u.id) === String(bAny.managerId)) return true;
      if (bAny?.manager_id && String(u.id) === String(bAny.manager_id)) return true;
      if (bAny?.managerEmail && safeStr(u.email).toLowerCase() === safeStr(bAny.managerEmail).toLowerCase()) {
        return true;
      }
      if (rAny.createdBy && String(u.id) === String(rAny.createdBy)) return true;
      if (rAny.created_by && String(u.id) === String(rAny.created_by)) return true;
      if (rAny.userId && String(u.id) === String(rAny.userId)) return true;
      if (rest.email && safeStr(u.email).toLowerCase() === rest.email.toLowerCase()) {
        return true;
      }
      return false;
    });

    setViewingRestauDossierId(null);
    setViewingDriverDossierId(null);
    setViewingOrderId(null);
    setStatusFilter("all");
    setActiveTab("utilisateurs");

    if (matchedUser) {
      setViewingUserDossierId(String(matchedUser.id));
    } else {
      setViewingUserDossierId(null);
      setSearchQuery(bAny?.managerEmail || rest.email || branch?.name || rest.name);
    }
  };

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
      const blob = await downloadRestaurantStatisticsPdf();
      downloadBlobFile(
        blob,
        `foodi-rapport-general-${new Date().toISOString().slice(0, 10)}.pdf`
      );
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
    setViewingUserDossierId(null);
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
    if (viewingUserDossierId)
      return `Dossier Utilisateur • ${activeUserDossier?.name || viewingUserDossierId}`;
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
        isViewingDossierOrOrder={Boolean(
          viewingDriverDossierId ||
            viewingRestauDossierId ||
            viewingUserDossierId ||
            viewingOrderId
        )}
      />

      <div className="flex-1 min-w-0 flex flex-col">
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

        <main className="flex-1 max-w-[1480px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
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
              onOpenRestaurantAccount={handleOpenRestaurantAccount}
              onCreateBranch={handleCreateBranch}
            />
          ) : viewingUserDossierId && activeUserDossier ? (
            <AdminUserDossier
              user={activeUserDossier}
              onBack={() => setViewingUserDossierId(null)}
              onOpenResetPasswordModal={(u) => setResetPasswordUser(u)}
              onOpenBanModal={(u) => setBanModalUser(u)}
              onZoomImage={setZoomImage}
            />
          ) : activeTab === "vue" ? (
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
            <AdminDemandesTab
              type="drivers"
              pendingCouriers={pendingCouriers}
              pendingRestaurants={pendingRestaurants}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
            />
          ) : activeTab === "dossiers_restaurants" ? (
            <AdminDemandesTab
              type="restaurants"
              pendingCouriers={pendingCouriers}
              pendingRestaurants={pendingRestaurants}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
            />
          ) : activeTab === "livreurs" ? (
            <AdminFleetAndPartnersTab
              tab="livreurs"
              couriers={couriers}
              restaurants={restaurants}
              filteredCouriers={filteredCouriers}
              filteredRestaurants={filteredRestaurants}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onExportCsv={handleExportCsv}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              pricingSettings={pricingSettings}
            />
          ) : activeTab === "restaurants" ? (
            <AdminFleetAndPartnersTab
              tab="restaurants"
              couriers={couriers}
              restaurants={restaurants}
              filteredCouriers={filteredCouriers}
              filteredRestaurants={filteredRestaurants}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onExportCsv={handleExportCsv}
              onViewDriverDossier={(id) => setViewingDriverDossierId(id)}
              onViewRestaurantDossier={(id) => setViewingRestauDossierId(id)}
              pricingSettings={pricingSettings}
            />
          ) : activeTab === "commandes" ? (
            <AdminOrdersTab
              ordersList={filteredOrders}
              onExportCsv={() => handleExportCsv("orders")}
              onOpenReceipt={(o) => setReceiptOrder(o)}
            />
          ) : activeTab === "utilisateurs" ? (
            <AdminUsersTab
              users={usersList}
              loading={usersLoading}
              onOpenUserDossier={(id) => setViewingUserDossierId(id)}
              searchQuery={searchQuery}
            />
          ) : activeTab === "tarifs" ? (
            <AdminPricingAndSettingsTab
              tab="tarifs"
              pricingSettings={pricingSettings}
              setPricingSettings={setPricingSettings}
              onSavePricing={handleSavePricing}
              savingAction={savingAction}
            />
          ) : (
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

      <OrderReceiptModal
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
        viewerRole="admin"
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