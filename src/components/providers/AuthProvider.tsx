"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { UserRole, User } from "@/lib/auth-types";
import { apiClient } from "@/lib/api-client";

interface AuthContextType {
  user: User | null;
  role: UserRole;
  updateUser: (updates: Partial<User>) => void;
  login: (role: UserRole, email?: string, password?: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const updateUser = useCallback((updates: Partial<User>) => {
    setUser((currentUser) => currentUser ? { ...currentUser, ...updates } : currentUser);
  }, []);

  useEffect(() => {
    // Check if token exists and validate with backend
    const initializeAuth = async () => {
      const token = localStorage.getItem("mediscan_access_token");

      if (token) {
        try {
          const remoteUser = await apiClient.getMe();
          if (remoteUser && remoteUser.role) {
            setUser({
              id: remoteUser.id,
              name: remoteUser.name,
              email: remoteUser.email,
              role: remoteUser.role as UserRole,
              avatarUrl: remoteUser.avatarUrl,
            });
            setRole(remoteUser.role as UserRole);
            setIsLoaded(true);
            return;
          }
        } catch {
          // Token expired or invalid - clear stale tokens
          localStorage.removeItem("mediscan_access_token");
          localStorage.removeItem("mediscan_refresh_token");
          localStorage.removeItem("mediscan_role");
        }
      }

      // Do NOT auto-login. Require explicit user login.
      setUser(null);
      setRole(null);
      setIsLoaded(true);
    };

    initializeAuth();
  }, []);

  const login = async (newRole: UserRole, email?: string, password?: string) => {
    setIsLoading(true);
    try {
      if (!newRole || !email || !password) {
        throw new Error("Choose an account type and enter your email and password.");
      }

      const res = await apiClient.login(email, password);
      const userRole = res.user.role as UserRole;
      if (userRole !== newRole) {
        await apiClient.logout();
        throw new Error(`These credentials belong to a ${userRole} account. Select the matching account type.`);
      }

      setUser({
        id: res.user.id,
        name: res.user.name,
        email: res.user.email,
        role: userRole,
        avatarUrl: res.user.avatarUrl,
      });
      setRole(userRole);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiClient.logout();
    } catch {}
    setUser(null);
    setRole(null);
    localStorage.removeItem("mediscan_role");
    localStorage.removeItem("mediscan_access_token");
    localStorage.removeItem("mediscan_refresh_token");
  };

  if (!isLoaded) {
    return null;
  }

  return (
    <AuthContext.Provider value={{ user, role, updateUser, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
