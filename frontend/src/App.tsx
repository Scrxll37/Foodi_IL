import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext";
import { UserRole } from "./types";
import { HomePage } from "./pages/HomePage";
import { RestaurantsPage } from "./pages/RestaurantsPage";
import { RestaurantDetailPage } from "./pages/RestaurantDetailPage";
import { MyAddressPage } from "./pages/MyAddressPage";
import { LoginPage } from "./pages/LoginPage";
import { GlobalOrderRatingWatcher } from "./components/GlobalOrderRatingWatcher";
import { RegisterPage } from "./pages/RegisterPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { DashboardPage } from "./pages/DashboardPage";
import { OrdersPage } from "./pages/OrdersPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { OrderTrackingPage } from "./pages/OrderTrackingPage";
import { DriverDashboardPage } from "./pages/DriverDashboardPage";
import { RestaurantDashboardPage } from "./pages/RestaurantDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { DriverApplyPage } from "./pages/DriverApplyPage";
import { RestaurantApplyPage } from "./pages/RestaurantApplyPage";
import { ConflictModal } from "./components/ConflictModal";
import { CartDrawer } from "./components/CartDrawer";
import { NotificationDrawer } from "./components/NotificationDrawer";
import { ScrollToTop } from "./components/ScrollToTop";

const getHomeForRole = (role?: UserRole): string => {
  switch (role) {
    case "driver":
      return "/driver";
    case "restaurant":
      return "/restaurant-dashboard";
    case "admin":
      return "/admin";
    default:
      return "/";
  }
};

 

interface RoleRouteProps {
  children: React.ReactElement;
  allowedRoles: Array<UserRole | "guest">;
  requireAuth?: boolean;
}

const RoleRoute: React.FC<RoleRouteProps> = ({
  children,
  allowedRoles,
  requireAuth = true,
}) => {
  const { user } = useApp();
  const location = useLocation();

  if (requireAuth && !user.isLoggedIn) {
    const redirectTarget = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectTarget}`} replace />;
  }

  const effectiveRole: UserRole = user.role ?? "client";
  const currentRole: UserRole | "guest" = user.isLoggedIn ? effectiveRole : "guest";

  // Allow admin to preview a restaurant storefront via ?preview=1
  const isAdminPreview =
    user.isLoggedIn &&
    effectiveRole === "admin" &&
    location.pathname.startsWith("/restaurants/") &&
    new URLSearchParams(location.search).get("preview") === "1";

  if (isAdminPreview) {
    return children;
  }

  if (!allowedRoles.includes(currentRole)) {
    return <Navigate to={user.isLoggedIn ? getHomeForRole(effectiveRole) : "/login"} replace />;
  }

  return children;
};

const GuestOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user } = useApp();
  if (user.isLoggedIn) {
    return <Navigate to={getHomeForRole(user.role)} replace />;
  }
  return children;
};

const RoleFallbackRedirect: React.FC = () => {
  const { user } = useApp();
  return <Navigate to={user.isLoggedIn ? getHomeForRole(user.role) : "/"} replace />;
};

const CustomerOnlyOverlays: React.FC = () => {
  const { user } = useApp();
  if (user.isLoggedIn && user.role !== "client") {
    return <NotificationDrawer />;
  }
  return (
    <>
      <ConflictModal />
      <CartDrawer />
      <NotificationDrawer />
      {user.isLoggedIn && <GlobalOrderRatingWatcher />}
    </>
  );
};



export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <CustomerOnlyOverlays />
        <Routes>
          {/* Storefront Landing: Guests & Clients only (Drivers/Managers/Admins redirect to their own dashboard) */}
          <Route
            path="/"
            element={
              <RoleRoute allowedRoles={["guest", "client"]} requireAuth={false}>
                <HomePage />
              </RoleRoute>
            }
          />

          {/* Auth Pages */}
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/password/reset" element={<ResetPasswordPage />} />

          {/* Partner & Courier Application Pages: Clients only */}
          <Route
            path="/postuler-coursier"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <DriverApplyPage />
              </RoleRoute>
            }
          />
          <Route
            path="/apply-driver"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <DriverApplyPage />
              </RoleRoute>
            }
          />
          <Route
            path="/devenir-partenaire"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <RestaurantApplyPage />
              </RoleRoute>
            }
          />
          <Route
            path="/apply-restaurant"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <RestaurantApplyPage />
              </RoleRoute>
            }
          />

          {/* Client Ordering, Browsing, Address & Tracking Pages */}
          <Route
            path="/restaurants"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <RestaurantsPage />
              </RoleRoute>
            }
          />
          <Route
            path="/restaurants/:slug"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <RestaurantDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="/myaddress"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <MyAddressPage />
              </RoleRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <OrdersPage />
              </RoleRoute>
            }
          />
          <Route
            path="/my-orders"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <OrdersPage />
              </RoleRoute>
            }
          />
          <Route
            path="/order-confirmation"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <OrderConfirmationPage />
              </RoleRoute>
            }
          />
          <Route
            path="/track/:token"
            element={
              <RoleRoute allowedRoles={["client"]}>
                <OrderTrackingPage />
              </RoleRoute>
            }
          />

          {/* Account Profile Page (All Authenticated Roles) */}
          <Route
            path="/dashboard"
            element={
              <RoleRoute allowedRoles={["client", "driver", "restaurant", "admin"]}>
                <DashboardPage />
              </RoleRoute>
            }
          />

          {/* Driver / Courier Exclusive Routes */}
          <Route
            path="/driver"
            element={
              <RoleRoute allowedRoles={["driver"]}>
                <DriverDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/courier"
            element={
              <RoleRoute allowedRoles={["driver"]}>
                <DriverDashboardPage />
              </RoleRoute>
            }
          />

          {/* Restaurant Manager Exclusive Routes */}
          <Route
            path="/restaurant"
            element={
              <RoleRoute allowedRoles={["restaurant"]}>
                <RestaurantDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/restaurant/dashboard"
            element={
              <RoleRoute allowedRoles={["restaurant"]}>
                <RestaurantDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/restaurant-dashboard"
            element={
              <RoleRoute allowedRoles={["restaurant"]}>
                <RestaurantDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/partner"
            element={
              <RoleRoute allowedRoles={["restaurant"]}>
                <RestaurantDashboardPage />
              </RoleRoute>
            }
          />

          {/* Admin Exclusive Routes */}
          <Route
            path="/admin"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin-dashboard"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/order/:id"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </RoleRoute>
            }
          />
          <Route
            path="/order-details/:id"
            element={
              <RoleRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </RoleRoute>
            }
          />

          {/* Catch-all redirects each role to its own home */}
          <Route path="*" element={<RoleFallbackRedirect />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;