import { Restaurant, CuisineType, UserAddress, OrderRecord, FoodiNotification, UserProfile } from "../types";
import type {
  CreateAdminUserPayload,
  CreateBranchPayload,
  CuisineTypeItem,
  DriverEditForm,
  UpdateUserProfilePayload,
} from "../types/adminTypes";

export function getApiBaseUrl(): string {
  return (import.meta as any).env?.VITE_API_URL || "/api";
}

const API_BASE_URL = "/api";

export function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("auth_token") ||
    localStorage.getItem("admin_token") ||
    localStorage.getItem("foodi_token") ||
    ""
  );
}

export function setAuthToken(token?: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("token", token);
  }
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("auth_token");
  localStorage.removeItem("admin_token");
  localStorage.removeItem("foodi_token");
}

export function getStoredUserId(): string {
  if (typeof window === "undefined") return "";
  try {
    const rawUser =
      localStorage.getItem("user") ||
      localStorage.getItem("auth_user") ||
      localStorage.getItem("foodi_user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return String(parsed.id);
    }
  } catch {}
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)foodi_session=([^;]+)/);
    if (match) {
      try {
        const parsed = JSON.parse(decodeURIComponent(match[1]));
        if (parsed?.id) return String(parsed.id);
      } catch {}
    }
  }
  return "";
}

export const DEFAULT_TARIFS: PlatformTarifs = {
  pricePerKm: 4,
  minDeliveryFee: 8,
  smallOrderThreshold: 50,
  smallOrderFee: 5,
  defaultCommissionRate: 15,
  serviceStatus: "active",
  currency: "MAD",
  supportPhone: "+212 5 28 84 92 10",
  supportEmail: "supervision@foodi.ma",
};

export interface PlatformTarifs {
  pricePerKm: number;
  minDeliveryFee: number;
  smallOrderThreshold: number;
  smallOrderFee: number;
  defaultCommissionRate: number;
  serviceStatus: string;
  currency: string;
  supportPhone: string;
  supportEmail: string;
}

export interface CreateOrderPayload {
  restaurantId?: string | number;
  restaurantName?: string;
  branchId?: string | number | null;
  items: {
    dishId?: string | number;
    name: string;
    price: number;
    quantity: number;
    selectedOptions?: Record<string, string>;
    options?: string;
    image?: string;
  }[];
  address?: {
    neighborhood?: string;
    street?: string;
    buildingNameNumber?: string;
    floorNumber?: string;
    doorNumber?: string;
    instructions?: string;
    lat?: number;
    lng?: number;
  } | string;
  neighborhood?: string;
  street?: string;
  buildingNameNumber?: string;
  floorNumber?: string;
  doorNumber?: string;
  instructions?: string;
  lat?: number;
  lng?: number;
  deliveryFee?: number;
  subtotal?: number;
  total?: number;
  tipAmount?: number;
  customerId?: string | number;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  paymentMethod?: string;
  id?: string;
  token?: string;
  cookingTime?: number;
  travelTime?: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const memoryCache = new Map<string, { timestamp: number; data: any }>();

function getCached<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < CACHE_TTL_MS) {
    return mem.data as T;
  }
  return null;
}

function setCached<T>(key: string, data: T): void {
  memoryCache.set(key, { timestamp: Date.now(), data });
}

export async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();
  const userId = getStoredUserId();
  const response = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      "Accept": "application/json",
      "Content-Type": "application/json",
      "X-Device-Fingerprint": getDeviceFingerprint(),
      ...(token ? { "Authorization": `Bearer ${token}` } : {}),
      ...(userId ? { "X-User-Id": userId } : {}),
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const firstFieldError = errorBody?.errors
      ? Object.values(errorBody.errors).flat()[0]
      : null;
    const err: any = new Error(
      (firstFieldError as string) ||
        errorBody.message ||
        `API error ${response.status}: ${response.statusText}`
    );
    err.status = response.status;
    err.locked = Boolean(errorBody.locked);
    err.requires_otp = Boolean(errorBody.requires_otp);
    err.email = errorBody.email;
    throw err;
  }

  return response.json();
}


export function getDeviceFingerprint(): string {
  if (typeof window === "undefined") return "server";
  const raw = [
    navigator.userAgent,
    navigator.language,
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ].join("|");
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return `fp_${Math.abs(hash).toString(16)}`;
}

export async function fetchTarifs(): Promise<PlatformTarifs> {
  const cacheKey = "tarifs";
  try {
    const data = await apiFetch<PlatformTarifs>("/settings/tarifs");
    setCached(cacheKey, data);
    return data;
  } catch (err) {
    console.warn("Using fallback pricing:", err);
  }

  const cached = getCached<PlatformTarifs>(cacheKey);
  if (cached) return cached;

  return DEFAULT_TARIFS;
}

export async function fetchCuisines(): Promise<CuisineType[]> {
  const cacheKey = "cuisines";
  try {
    const res = await apiFetch<any>("/cuisines");
    const data = Array.isArray(res) ? res : (res.data || []);
    if (data.length > 0) {
      setCached(cacheKey, data);
      return data;
    }
  } catch (err) {
    console.warn("Could not fetch cuisines:", err);
  }

  return getCached<CuisineType[]>(cacheKey) || [];
}

export function getStoredCuisines(): CuisineType[] {
  return getCached<CuisineType[]>("cuisines") || [];
}

export async function fetchRestaurants(params?: {
  q?: string;
  cuisine?: string;
  neighborhood?: string;
  forceRefresh?: boolean;
}): Promise<Restaurant[]> {
  const isFiltered = Boolean(params?.q || params?.cuisine || params?.neighborhood);
  const cacheKey = isFiltered
    ? `restaurants_${params?.q || ""}_${params?.cuisine || ""}_${params?.neighborhood || ""}`
    : "restaurants_all";

  try {
    const query = new URLSearchParams();
    if (params?.q) query.set("q", params.q);
    if (params?.cuisine) query.set("cuisine", params.cuisine);
    if (params?.neighborhood) query.set("neighborhood", params.neighborhood);

    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await apiFetch<any>(`/restaurants${qs}`);
    const data = Array.isArray(res) ? res : (res.data || []);

    if (data.length > 0) {
      setCached(cacheKey, data);
      return data;
    }
  } catch (err) {
    console.warn("Could not fetch restaurants:", err);
  }

  return getCached<Restaurant[]>(cacheKey) || [];
}

export function getStoredRestaurants(): Restaurant[] {
  return getCached<Restaurant[]>("restaurants_all") || [];
}

export async function fetchRestaurant(idOrSlug: string): Promise<Restaurant | null> {
  const cacheKey = `restaurant_${idOrSlug}`;

  try {
    const res = await apiFetch<any>(`/restaurants/${idOrSlug}`);
    const data = res.data || res.restaurant || res;
    if (data && data.name) {
      setCached(cacheKey, data);
      return data;
    }
  } catch (err) {
    console.warn("Could not fetch restaurant detail:", err);
  }

  const cached = getCached<Restaurant>(cacheKey);
  if (cached) return cached;

  const found = getStoredRestaurants().find(
    (r) => r.id === idOrSlug || r.slug === idOrSlug
  );
  return found || null;
}

export function getStoredRestaurant(idOrSlug: string): Restaurant | null {
  const cached = getCached<Restaurant>(`restaurant_${idOrSlug}`);
  if (cached && Array.isArray(cached.categories) && cached.categories.length > 0) return cached;
  const found = getStoredRestaurants().find((r) => r.id === idOrSlug || r.slug === idOrSlug);
  if (found && Array.isArray(found.categories) && found.categories.length > 0) return found;
  return null;
}

export async function fetchCustomerAddresses(): Promise<UserAddress[]> {
  try {
    const res = await apiFetch<any>("/customer/addresses");
    return Array.isArray(res) ? res : (res.data || []);
  } catch (err) {
    console.warn("Could not fetch customer addresses:", err);
    return [];
  }
}

export async function saveCustomerAddress(address: Partial<UserAddress>): Promise<UserAddress> {
  const res = await apiFetch<any>("/customer/addresses", {
    method: "POST",
    body: JSON.stringify(address),
  });
  return res.data || res;
}

export async function createOrder(payload: CreateOrderPayload): Promise<OrderRecord> {
  const res = await apiFetch<any>("/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.order || res.data || res;
}

export async function trackOrder(token: string): Promise<OrderRecord & { order_number?: string }> {
  const res = await apiFetch<any>(`/orders/track/${token}`);
  return res.data || res.order || res;
}

export async function fetchOrders(
  userId?: string,
  phone?: string,
  email?: string,
  scope?: { restaurantId?: string | number | null; branchId?: string | number | null }
): Promise<OrderRecord[]> {
  const params = new URLSearchParams();
  if (userId) params.set("customer_id", userId);
  if (phone) params.set("phone", phone);
  if (email) params.set("email", email);
  if (scope?.restaurantId) params.set("restaurant_id", String(scope.restaurantId));
  if (scope?.branchId) params.set("branch_id", String(scope.branchId));
  const qs = params.toString() ? `?${params.toString()}` : "";

  try {
    const res = await apiFetch<any>(`/orders${qs}`);
    return Array.isArray(res) ? res : (res.data || []);
  } catch (err) {
    console.warn("Could not fetch orders from db:", err);
    return [];
  }
}

export async function updateOrderStatus(payload: {
  id?: string;
  token?: string;
  status: string;
  actorId?: string | number;
  courierId?: string | number;
  courierName?: string;
  courierPhone?: string;
  courierLat?: number;
  courierLng?: number;
  notes?: string;
}): Promise<OrderRecord> {
  const res = await apiFetch<any>("/orders/update", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.order || res.data || res;
}

export async function discardOrder(token: string): Promise<void> {
  try {
    await apiFetch("/orders/discard", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  } catch {
   }
}

export async function updateDriverLocation(payload: {
  user_id: string | number;
  lat: number;
  lng: number;
}): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>("/driver/location", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchDriverOffers(userId: string | number): Promise<{
  success: boolean;
  activeOrder: any | null;
  offeredOrder: any | null;
}> {
  return apiFetch(`/driver/offers?user_id=${encodeURIComponent(userId)}`);
}

export async function acceptDriverOffer(
  orderId: string | number,
  userId: string | number
): Promise<{ success: boolean; message?: string; order?: any }> {
  return apiFetch(`/driver/offers/${orderId}/accept`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function declineDriverOffer(
  orderId: string | number,
  userId: string | number
): Promise<{ success: boolean }> {
  return apiFetch(`/driver/offers/${orderId}/decline`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function markDriverArrivedRestaurant(
  orderId: string | number,
  userId: string | number
): Promise<{ success: boolean }> {
  return apiFetch(`/driver/orders/${orderId}/arrive`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function verifyPickupCodeAndCollect(
  orderId: string | number,
  userId: string | number,
  pickupCode: string
): Promise<{ success: boolean; message?: string; order?: any }> {
  return apiFetch(`/driver/orders/${orderId}/pickup`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId, pickup_code: pickupCode }),
  });
}

export async function completeDriverDelivery(
  orderId: string | number,
  userId: string | number
): Promise<{ success: boolean }> {
  return apiFetch(`/driver/orders/${orderId}/deliver`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export function setSessionCookie(user: any): void {
  if (typeof document === "undefined") return;
  const cookieVal = encodeURIComponent(JSON.stringify(user));
  document.cookie = `foodi_session=${cookieVal}; path=/; max-age=604800; SameSite=Lax`;
}

export function getSessionCookie(): any | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)foodi_session=([^;]+)/);
  if (!match) return null;
  try {
    return JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

export function clearSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = "foodi_session=; path=/; max-age=0";
}

export interface HomeDataResponse {
  cuisines?: any[];
  categories?: any[];
  neighborhoods?: any[];
  restaurants?: any[];
  budgetMeals?: any[];
}

export async function fetchHomeData(): Promise<HomeDataResponse> {
  const [cuisines, restaurants, budgetRes] = await Promise.all([
    fetchCuisines(),
    fetchRestaurants(),
    fetchBudgetMeals(),
  ]);

  return {
    cuisines,
    restaurants,
    budgetMeals: budgetRes?.meals || [],
  };
}

export function preloadBrandAssets(): void {
  if (typeof window === "undefined") return;
  const criticalLogos = [
    "/images/logohor.png",
    "/images/logo.png",
    "/images/restaurants/McDonalds.png",
    "/images/restaurants/KFC.jpg",
    "/images/restaurants/PIZZAHUT.png",
    "/images/restaurants/burger-king.png",
    "/images/restaurants/mistercook.png",
    "/images/restaurants/otacos.png",
    "/images/restaurants/bella-napoli.jpg",
    "/images/restaurants/wok-to-walk.png",
    "/images/cuisines/bigmac.png",
  ];

  criticalLogos.forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

export interface BudgetMeal {
  id: string | number;
  name: string;
  description?: string;
  price: number;
  original_price?: number | null;
  image_path: string;
  is_popular?: boolean;
  is_featured?: boolean;
  restaurant: {
    id?: string | number;
    name: string;
    slug: string;
    logo_path: string;
    base_delivery_fee: number;
    rating_cache?: number;
  };
}

export interface TopBudgetRestaurant {
  id: string;
  name: string;
  slug: string;
  logo: string;
  rating: number;
  deliveryFee: number;
  mealsCount: number;
}

export interface BudgetMealsResponse {
  status: string;
  topRestaurants?: TopBudgetRestaurant[];
  meals: BudgetMeal[];
  total: number;
}

export async function fetchBudgetMeals(): Promise<BudgetMealsResponse> {
  const cacheKey = "budget_meals_all";

  try {
    const res = await apiFetch<BudgetMealsResponse>(`/meals/budget?_t=${Date.now()}`);
    if (res && res.meals) {
      setCached(cacheKey, res);
      return res;
    }
  } catch (err) {
    console.warn("Error fetching budget meals from API:", err);
  }

  return getCached<BudgetMealsResponse>(cacheKey) || { status: "fallback", meals: [], total: 0 };
}

export function getStoredBudgetMeals(): BudgetMealsResponse | null {
  return getCached<BudgetMealsResponse>("budget_meals_all");
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user: UserProfile & { id?: string | number };
  restaurant?: {
    id: string;
    name: string;
    slug: string;
    approval_status?: string;
    status?: string;
    logo?: string;
    cover?: string;
  } | null;
}

export async function apiLogin(payload: {
  identifier?: string;
  email?: string;
  phone?: string;
  password?: string;
  otp_code?: string;
}): Promise<AuthResponse & { requires_otp?: boolean; email?: string }> {
  return apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiRegister(payload: {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  code?: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiForgotPassword(email: string): Promise<{ success: boolean; message: string }> {
  return apiFetch("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function apiResetPassword(payload: {
  email: string;
  token: string;
  password: string;
}): Promise<{ success: boolean; message: string }> {
  return apiFetch("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiSendEmailOtp(payload: {
  email?: string;
  new_email?: string;
  user_id?: string | number;
  name?: string;
  type?: "register" | "email_change" | "login";
}): Promise<{ success: boolean; message?: string }> {
  return apiFetch<{ success: boolean; message?: string }>("/auth/email/send-otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiVerifyEmailOtp(payload: {
  email?: string;
  new_email?: string;
  user_id?: string | number;
  current_email?: string;
  code: string;
}): Promise<{ success: boolean; message?: string; user?: UserProfile }> {
  return apiFetch<{ success: boolean; message?: string; user?: UserProfile }>("/auth/email/verify-otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

 
export async function apiGetProfile(id?: string | number): Promise<{ success: boolean; user: UserProfile }> {
  const qs = id ? `?id=${encodeURIComponent(id)}` : "";
  return apiFetch<{ success: boolean; user: UserProfile }>(`/auth/me${qs}`);
}

export async function apiUpdateProfile(payload: {
  id?: string | number;
  name?: string;
  phone?: string;
  phone_number?: string;
  email?: string;
  current_email?: string;
  new_email?: string;
  password?: string;
}): Promise<{ success: boolean; message?: string; user?: UserProfile }> {
  return apiFetch<{ success: boolean; message?: string; user?: UserProfile }>("/auth/profile", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchNotifications(userId?: string | number): Promise<FoodiNotification[]> {
  const qs = userId ? `?user_id=${encodeURIComponent(userId)}` : "";
  try {
    const res = await apiFetch<FoodiNotification[]>(`/notifications${qs}`);
    return Array.isArray(res) ? res : [];
  } catch (err) {
    console.warn("Could not fetch notifications from MySQL:", err);
    return [];
  }
}

export async function markNotificationAsRead(
  id?: string,
  all?: boolean,
  userId?: string | number
): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>("/notifications/read", {
    method: "POST",
    body: JSON.stringify({ id, all, user_id: userId }),
  });
}

export async function createNotification(payload: {
  title: string;
  message: string;
  type?: string;
  user_id?: string | number;
}): Promise<{ success: boolean; notification?: FoodiNotification }> {
  return apiFetch<{ success: boolean; notification?: FoodiNotification }>("/notifications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface DriverApplyPayload {
  user_id?: string | number;
  full_name?: string;
  email?: string;
  phone?: string;
  cin_number: string;
  vehicle_type: string;
  vehicle_brand?: string;
  vehicle_model?: string;
  license_plate?: string;
  license_number?: string;
  avatar_path?: string;
  license_photo_path?: string;
  cin_photo_path?: string;
  vehicle_photo_path?: string;
  registration_card_path?: string;
}

export interface RestaurantApplyPayload {
  user_id?: string | number;
  name: string;
  manager_name: string;
  manager_cin?: string;
  phone_number: string;
  manager_phone?: string;
  email?: string;
  address: string;
  neighborhood?: string;
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
  cuisine?: string;
  opening_hours?: string;
  avg_prep_minutes?: number;
  rc_number?: string;
  ice_number?: string;
  iban_rib?: string;
  description?: string;
  logo_path?: string;
  cover_image_path?: string;
  menu_image_path?: string;
}

export async function apiApplyDriver(payload: DriverApplyPayload): Promise<{ success: boolean; message: string; data?: any }> {
  return apiFetch<{ success: boolean; message: string; data?: any }>("/partners/driver-apply", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiApplyRestaurant(payload: RestaurantApplyPayload): Promise<{ success: boolean; message: string; data?: any }> {
  return apiFetch<{ success: boolean; message: string; data?: any }>("/partners/restaurant-apply", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchPendingApplications(): Promise<{
  success: boolean;
  pendingDrivers: any[];
  pendingRestaurants: any[];
}> {
  try {
    return await apiFetch<{
      success: boolean;
      pendingDrivers: any[];
      pendingRestaurants: any[];
    }>("/admin/pending-applications");
  } catch {
    return { success: false, pendingDrivers: [], pendingRestaurants: [] };
  }
}

export async function apiUpdateApplicationStatus(
  type: "driver" | "restaurant",
  id: string | number,
  status: "active" | "suspended" | "rejected" | "approved"
): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>("/admin/approve-application", {
    method: "POST",
    body: JSON.stringify({ type, id, status }),
  });
}

export interface ApplicationStatusResponse {
  success: boolean;
  hasDriverApplication: boolean;
  driverStatus: "pending" | "approved" | "rejected" | null;
  driverData: any | null;
  hasRestaurantApplication: boolean;
  restaurantStatus: "pending" | "approved" | "rejected" | null;
  restaurantData: any | null;
}

export async function checkApplicationStatus(userId: string | number): Promise<ApplicationStatusResponse> {
  try {
    return await apiFetch<ApplicationStatusResponse>(`/partners/check-application?user_id=${encodeURIComponent(userId)}`);
  } catch {
    return {
      success: false,
      hasDriverApplication: false,
      driverStatus: null,
      driverData: null,
      hasRestaurantApplication: false,
      restaurantStatus: null,
      restaurantData: null,
    };
  }
}

export async function saveRestaurant(restaurant: Partial<Restaurant>): Promise<Restaurant> {
  const endpoint = restaurant.id ? `/restaurants/${restaurant.id}` : "/restaurants";
  const res = await apiFetch<any>(endpoint, {
    method: restaurant.id ? "PUT" : "POST",
    body: JSON.stringify(restaurant),
  });
  memoryCache.delete("restaurants_all");
  if (restaurant.id) memoryCache.delete(`restaurant_${restaurant.id}`);
  if (restaurant.slug) memoryCache.delete(`restaurant_${restaurant.slug}`);
  return res.data || res.restaurant || res;
}

export async function uploadFile(file: File): Promise<string | null> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${API_BASE_URL}/upload`, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.url || data.path || data.file_path || null;
  } catch (err) {
    console.warn("File upload failed:", err);
    return null;
  }
}
export async function createMenuItemApi(
  restaurantId: string | number,
  payload: {
    name: string;
    price: number;
    category?: string;
    description?: string;
    image?: string;
  }
): Promise<any> {
  const res = await apiFetch<any>(`/restaurants/${encodeURIComponent(String(restaurantId))}/menu`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  memoryCache.delete("restaurants_all");
  memoryCache.delete(`restaurant_${restaurantId}`);
  return res.data || res.item || res;
}



export async function updateMenuItemApi(
  restaurantId: string | number,
  dishId: string | number,
  payload: {
    name: string;
    price: number;
    category?: string;
    description?: string;
    image?: string;
  }
): Promise<any> {
  const res = await apiFetch<any>(
    `/restaurants/${encodeURIComponent(String(restaurantId))}/menu/${encodeURIComponent(String(dishId))}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  memoryCache.delete("restaurants_all");
  memoryCache.delete(`restaurant_${restaurantId}`);
  return res.data || res.item || res;
}

export async function deleteMenuItemApi(
  restaurantId: string | number,
  dishId: string | number
): Promise<{ success: boolean }> {
  const res = await apiFetch<{ success: boolean }>(
    `/restaurants/${encodeURIComponent(String(restaurantId))}/menu/${encodeURIComponent(String(dishId))}`,
    {
      method: "DELETE",
    }
  );
  memoryCache.delete("restaurants_all");
  memoryCache.delete(`restaurant_${restaurantId}`);
  return res;
}

export async function updateRestaurantProfileApi(
  restaurantOrBranchId: string | number,
  payload: {
    name?: string;
    neighborhood?: string;
    address?: string;
    phone?: string;
    isOpen?: boolean;
    autoAcceptOrders?: boolean;
    estimatedPrepTime?: number;
  }
): Promise<any> {
  const res = await apiFetch<any>(`/restaurants/${encodeURIComponent(String(restaurantOrBranchId))}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  memoryCache.delete("restaurants_all");
  memoryCache.delete(`restaurant_${restaurantOrBranchId}`);
  return res.data || res.restaurant || res;
}

export async function apiFetchBlob(
  endpointOrUrl: string,
  options?: RequestInit
): Promise<Blob> {
  const token = getAuthToken();
  const userId = getStoredUserId();
  const url =
    endpointOrUrl.startsWith("http://") ||
    endpointOrUrl.startsWith("https://") ||
    endpointOrUrl.startsWith("/api/")
      ? endpointOrUrl
      : `${getApiBaseUrl()}${endpointOrUrl.startsWith("/") ? endpointOrUrl : `/${endpointOrUrl}`}`;

  const response = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(userId ? { "X-User-Id": userId } : {}),
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(errText || `Download error (${response.status})`);
  }

  return response.blob();
}

export async function apiDownloadPdf(
  endpointOrUrl: string,
  options?: RequestInit
): Promise<Blob> {
  return apiFetchBlob(endpointOrUrl, {
    cache: "no-store",
    ...options,
    headers: {
      Accept: "application/pdf",
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...(options?.headers || {}),
    },
  });
}

// =========================================================
// Admin API helpers
// =========================================================
export async function fetchAdminUsers(): Promise<any> {
  return apiFetch<any>("/admin/users", {
    headers: getAuthHeaders(),
  });
}

function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function createAdminUser(payload: CreateAdminUserPayload): Promise<any> {
  const data = await apiFetch<any>("/admin/users", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  return data?.user ?? data?.data ?? data;
}

export async function updateAdminUserProfile(
  userId: string | number,
  payload: UpdateUserProfilePayload
): Promise<any> {
  return apiFetch<any>(`/admin/users/${encodeURIComponent(String(userId))}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function resetAdminUserPassword(
  userId: string | number,
  password: string
): Promise<any> {
  return apiFetch<any>(`/admin/users/${encodeURIComponent(String(userId))}/password`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify({ password }),
  });
}

export async function toggleAdminUserBan(
  userId: string | number,
  isBanned: boolean,
  reason?: string
): Promise<any> {
  return apiFetch<any>(`/admin/users/${encodeURIComponent(String(userId))}/ban`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ is_banned: isBanned, ban_reason: reason }),
  });
}

export async function fetchAdminDrivers(): Promise<any> {
  return apiFetch<any>("/admin/drivers", {
    headers: getAuthHeaders(),
  });
}

export async function updateAdminDriver(
  driverId: string | number,
  payload: Partial<DriverEditForm>
): Promise<any> {
  return apiFetch<any>(`/admin/drivers/${encodeURIComponent(String(driverId))}`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminCuisineTypes(): Promise<CuisineTypeItem[]> {
  const json = await apiFetch<any>("/admin/cuisine-types", {
    headers: getAuthHeaders(),
  });
  if (Array.isArray(json?.cuisine_types)) return json.cuisine_types;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json)) return json;
  return [];
}

export async function createAdminRestaurantBranch(
  restaurantId: string | number,
  payload: CreateBranchPayload
): Promise<any> {
  return apiFetch<any>(
    `/admin/restaurants/${encodeURIComponent(String(restaurantId))}/branches`,
    {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }
  );
}

export async function savePlatformTarifs(payload: {
  price_per_km: number;
  min_delivery_fee: number;
  small_order_threshold: number;
  small_order_fee: number;
  default_commission_rate: number;
}): Promise<any> {
  return apiFetch<any>("/settings/tarifs", {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
}

// =========================================================
// Pending order confirmation & dispatch helpers
// =========================================================
export async function createPendingOrderRequest(payload: CreateOrderPayload): Promise<any> {
  return apiFetch<any>("/orders/pending-request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function pollPendingOrderRequest(requestId: string): Promise<any> {
  return apiFetch<any>(`/orders/pending-request/${encodeURIComponent(requestId)}`);
}

export async function cancelPendingOrderRequest(requestId: string): Promise<void> {
  await apiFetch(`/orders/pending-request/${encodeURIComponent(requestId)}/cancel`, {
    method: "POST",
  }).catch(() => {});
}

export async function searchOrderDriver(orderId: string | number): Promise<any> {
  return apiFetch<any>(`/orders/${encodeURIComponent(String(orderId))}/search-driver`, {
    method: "POST",
    headers: getAuthHeaders(),
  });
}

// =========================================================
// PDF report & receipt download helpers
// =========================================================
export async function downloadCustomerOrderReceiptPdf(
  orderId: string | number,
  userId?: string | number
): Promise<Blob> {
  const qs = userId ? `?user_id=${encodeURIComponent(String(userId))}` : "";
  return apiDownloadPdf(`/orders/${encodeURIComponent(String(orderId))}/receipt-pdf${qs}`, {
    method: "GET",
  });
}

export async function downloadRestaurantReceiptPdf(payload: Record<string, unknown>): Promise<Blob> {
  return apiDownloadPdf("/restaurant/reports/receipt-pdf", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadRestaurantStatisticsPdf(
  payload?: Record<string, unknown>
): Promise<Blob> {
  if (!payload) {
    return apiDownloadPdf("/restaurant/reports/statistics-pdf", { method: "GET" });
  }
  return apiDownloadPdf("/restaurant/reports/statistics-pdf", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadRestaurantApplicationPdf(
  payload: Record<string, unknown>
): Promise<Blob> {
  return apiDownloadPdf("/restaurant/reports/application-pdf", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadDriverApplicationPdf(
  payload: Record<string, unknown>
): Promise<Blob> {
  return apiDownloadPdf("/driver/reports/application-pdf", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadDriverOrderReceiptPdf(
  orderId: string | number,
  params: URLSearchParams
): Promise<Blob> {
  return apiDownloadPdf(
    `/driver/orders/${encodeURIComponent(String(orderId))}/receipt-pdf?${params.toString()}`,
    { method: "GET" }
  );
}

export async function downloadDriverStatementPdf(params: URLSearchParams): Promise<Blob> {
  return apiDownloadPdf(`/driver/statement-pdf?${params.toString()}`, {
    method: "GET",
  });
}