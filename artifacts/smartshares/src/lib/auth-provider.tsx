import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { UserProfile } from "@workspace/api-client-react";

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  login: (token: string, user: UserProfile) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Setup global fetch interceptor to inject Bearer token for generated hooks
const setupFetchInterceptor = () => {
  const originalFetch = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const token = localStorage.getItem("auth_token");
    const url = input.toString();
    
    // Only intercept API calls
    if (token && url.includes("/api/")) {
      init = { ...(init || {}) };
      // Use new Headers() to correctly copy Headers instances, plain objects, or arrays
      const headers = new Headers((init.headers as HeadersInit) || {});
      headers.set("Authorization", `Bearer ${token}`);
      init.headers = headers;
    }
    
    const response = await originalFetch(input, init);
    
    // Auto-logout on 401
    if (response.status === 401 && !url.includes("/api/auth/login")) {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
      window.dispatchEvent(new Event("auth_unauthorized"));
    }
    
    return response;
  };
};

setupFetchInterceptor();

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem("auth_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem("auth_token");
  });
  const [, setLocation] = useLocation();

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
      setLocation("/login");
    };

    window.addEventListener("auth_unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth_unauthorized", handleUnauthorized);
  }, [setLocation]);

  const login = (newToken: string, newUser: UserProfile) => {
    localStorage.setItem("auth_token", newToken);
    localStorage.setItem("auth_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    setToken(null);
    setUser(null);
    setLocation("/login");
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
