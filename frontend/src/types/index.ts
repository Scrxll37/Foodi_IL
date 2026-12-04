export type LatLng = [number, number];

export interface DishOption {
  drinks?: string[];
  sides?: string[];
  sauces?: string[];
  viandes?: string[];
  pâte?: string[];
  taille?: string[];
  supplements?: string[];
}

export interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  promoPrice?: number;
  image: string;
  isPopular?: boolean;
  hasOptions?: boolean;
  options?: DishOption;
  isAvailable?: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  description?: string;
  dishes: Dish[];
}

export interface CuisineType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  icon?: string;
}

export interface RestaurantBranch {
  id: string;
  name: string;
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  logo?: string;
  isOpen?: boolean;
  autoAcceptOrders?: boolean;
  auto_accept_orders?: boolean;
  avgPrepMinutes?: number;
  /** Optional branch-specific manager email or ID for multi-branch isolation */
  managerEmail?: string;
  managerId?: string | number;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  logo: string;
  cover: string;
  rating: number;
  reviewCount: number;
  cuisine: string;
  cuisineSlug: string;
  deliveryTime: string;
  deliveryFee: number;
  minOrder: number;
  neighborhood: string;
  address: string;
  phone?: string;
  lat?: number;
  lng?: number;
  avgPrepMinutes?: number;
  branches?: RestaurantBranch[];
  badge?: string;
  isPromo?: boolean;
  promoLabel?: string;
  isOpen?: boolean;
  openingTime?: string;
  closingTime?: string;
  autoAcceptOrders?: boolean;
  categories: MenuCategory[];
}

export interface CartItem {
  id: string;
  dishId: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  price: number;
  image: string;
  quantity: number;
  selectedOptions?: Record<string, string>;
}


export interface DeliveryHistoryItem {
  id: string;
  loadNum: string;
  status: "in_transit" | "delivered";
  statusLabel: string;
  restaurantName: string;
  restaurantLogo: string;
  restaurantAddress: string;
  neighborhood: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  distanceKmNum: number;
  distance: string;
  dateStr: string;
  time: string;
  duration: string;
  baseFee: number;
  distanceBonus: number;
  earned: number;
  steps: Array<{
    title: string;
    location: string;
    time: string;
    status: "completed" | "current" | "pending";
  }>;
}

export interface UserAddress {
  id: string;
  type: "apartment" | "house" | "office" | "other";
  neighborhood: string;
  street: string;
  city: "Agadir";
  lat: number;
  lng: number;
  buildingNameNumber: string;
  floorNumber: string;
  doorNumber: string;
  instructions: string;
  isDefault: boolean;
}



export interface UserProfile {
  id?: string | number;
  name: string;
  phone: string;
  email: string;
  isLoggedIn: boolean;
  role?: UserRole;
  restaurantId?: string;
   branchId?: string;
  notifyTracking?: boolean;
  notifyPromos?: boolean;
  notifyEmail?: boolean;
  avatar_url?: string;
  status?: string;
rating?: number | null;
  rating_cache?: number | null;
  total_ratings?: number;
    ratingCount?: number;
}

export type UserRole = "client" | "driver" | "restaurant" | "admin";
export interface UserProfile {
  id?: string | number;
  name: string;
  phone: string;
  email: string;
  isLoggedIn: boolean;
  role?: UserRole;
  restaurantId?: string;
  /** Assigned branch ID when logged in as a specific branch account */
  branchId?: string;
  notifyTracking?: boolean;
  notifyPromos?: boolean;
  notifyEmail?: boolean;
  avatar_url?: string;
  status?: string;
}

export interface FoodiNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  type: "order" | "promo" | "system";
}

export type OrderStatus =
  | "pending"
  | "pending_confirmation"
  | "accepted"
  | "confirmed"
  | "preparing"
  | "in_prep"
  | "ready_for_pickup"
  | "searching_driver"
  | "heading_to_restaurant"
  | "in_delivery"
  | "delivered"
  | "cancelled"
  | "rejected";

export interface OrderRecord {
  id: string;
  dbId?: string | number;
  token?: string;
  restaurantName: string;
  restaurantLogo: string;
  neighborhood: string;
  shopNeighborhood?: string;
  shopBranchName?: string;
  branchId?: string;
  buildingNameNumber?: string;
  floorNumber?: string;
  doorNumber?: string;
  street?: string;
  date: string;
  deliveredAt?: string;
  status: OrderStatus;
  statusLabel: string;
  cookingTime?: number;
  travelTime?: number;
  totalTime?: number;
  arrivalTime?: string;
  courierName?: string;
  courierPhone?: string;
  courierPhoto?: string;
  courierVehicle?: string;
  courierId?: string;
  targetCourierId?: string;
  targetCourierName?: string;
  declinedCourierIds?: string[];
  offerCreatedAt?: number;
  customerName?: string;
  customerPhone?: string;
  shopLat?: number;
  shopLng?: number;
  courierLat?: number;
  courierLng?: number;
  lat?: number;
  lng?: number;
  instructions?: string;
  paymentMethod?: "card" | "cash";
  paymentLabel?: string;
  createdAt?: number;
  items: {
    name: string;
    quantity: number;
    price: number;
    options?: string;
    image?: string;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  address: string;
  mealImage?: string;
}