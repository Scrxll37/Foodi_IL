import React from "react";

export interface DriverReview {
  id: string;
  author: string;
  role: "Client" | "Restaurant";
  date: string;
  rating: number;
  comment: string;
}

export interface AdminCourier {
  id: string;
  userId?: string;
  fullName: string;
  phone: string;
  email: string;
  cin: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  vehicleType: "motorcycle" | "car" | "bicycle";
  vehicleBrand: string;
  vehicleModel: string;
  vehiclePlate: string;
  licenseNumber: string;
  status: "pending" | "active" | "suspended" | "rejected";
  appliedDate: string;
  rating: number;
  totalDeliveries: number;
  assignedOrdersCount: number;
  photoUrl: string;
  documents: {
    cinPhotoUrl: string;
    cinBackUrl?: string;
    licensePhotoUrl: string;
    registrationCardUrl: string;
    vehiclePhotoUrl: string;
    insuranceUrl?: string;
  };
  reviews: DriverReview[];
}

export interface RestaurantBranch {
  id: string;
  name: string;
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
}

export interface AdminRestaurant {
  id: string;
  slug?: string;
  name: string;
  managerName: string;
  managerCin?: string;
  managerPhone?: string;
  phone: string;
  email: string;
  cuisine: string;
  description?: string;
  city?: string;
  neighborhood: string;
  address: string;
  lat?: number;
  lng?: number;
  rcNumber: string;
  iceNumber: string;
  patenteNumber?: string;
  ibanRib?: string;
  openingHours?: string;
  branchesCount: number;
  commissionRate: number;
  deliveryPricingMode: "km" | "fixed";
  customDeliveryFee: number;
  status: "pending" | "active" | "suspended" | "rejected";
  appliedDate: string;
  logo: string;
  cover?: string;
  menuPath?: string | null;
  rating: number;
  totalOrders: number;
  avgPrepMinutes: number;
  branches: RestaurantBranch[];
}

export interface PlatformPricingSettings {
  pricePerKm: number;
  minDeliveryFee: number;
  smallOrderThreshold: number;
  smallOrderFee: number;
  defaultCommissionRate: number;
  serviceStatus: "active" | "paused" | "maintenance";
  supportPhone: string;
  supportEmail: string;
}

export interface AdminUserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "client" | "driver" | "restaurant" | "admin";
  status: "active" | "inactive" | "suspended" | "banned";
  isBanned: boolean;
  bannedAt?: string | null;
  banReason?: string | null;
  createdAt?: string | null;
  lastLoginAt?: string | null;
  lastLoginIp?: string | null;
  avatarUrl?: string | null;
}

export type AdminTab =
  | "vue"
  | "dossiers_livreurs"
  | "dossiers_restaurants"
  | "livreurs"
  | "restaurants"
  | "commandes"
  | "utilisateurs"
  | "tarifs"
  | "parametres";

export interface NavItemConfig {
  id: AdminTab;
  label: string;
  subtitle: string;
  icon: React.ElementType;
  badge?: number;
  alert?: boolean;
}
