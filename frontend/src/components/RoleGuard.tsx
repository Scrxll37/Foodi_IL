import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { UserRole } from "../types";

interface RoleGuardProps {
  allowedRoles: Array<UserRole | "guest">;
  children: React.ReactNode;
}

export const getDefaultHomeForRole = (role: UserRole): string => {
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

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { user } = useApp();
  const location = useLocation();

  const effectiveRole: UserRole | "guest" = (user.isLoggedIn && user.role) ? user.role : "guest";

   const isAdminPreview =
    user.isLoggedIn &&
    user.role === "admin" &&
    location.pathname.startsWith("/restaurant/") &&
    new URLSearchParams(location.search).get("preview") === "1";

  if (isAdminPreview) {
    return <>{children}</>;
  }

  if (!allowedRoles.includes(effectiveRole)) {
    if (!user.isLoggedIn) {
      const redirect = encodeURIComponent(location.pathname + location.search);
      return <Navigate to={`/login?redirect=${redirect}`} replace />;
    }

    return <Navigate to={getDefaultHomeForRole(user.role || "client")} replace />;
  }

  return <>{children}</>;
};