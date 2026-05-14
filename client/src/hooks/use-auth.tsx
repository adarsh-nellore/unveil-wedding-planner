import { createContext, useContext, useState, ReactNode } from "react";
import { useQuery, useMutation, UseMutationResult } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, getQueryFn, queryClient } from "@/lib/queryClient";
import { type User } from "@shared/schema";

type AuthCredentials = { username: string; password: string };
type RegisterCredentials = { username: string; password: string; yourName?: string; partnerName?: string };

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  isDemoMode: boolean;
  enterDemoMode: () => void;
  enterGuestMode: (yourName: string, partnerName: string) => void;
  exitDemoMode: () => void;
  loginMutation: UseMutationResult<User, Error, AuthCredentials>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<User, Error, RegisterCredentials>;
  showAuthModal: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  isGoogleLinked: boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [, setLocation] = useLocation();
  const [isDemoMode, setIsDemoMode] = useState(() => localStorage.getItem("demoMode") === "true");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const openAuthModal = () => setShowAuthModal(true);
  const closeAuthModal = () => setShowAuthModal(false);

  const enterDemoMode = () => {
    localStorage.setItem("demoMode", "true");
    setIsDemoMode(true);
  };

  const enterGuestMode = (yourName: string, partnerName: string) => {
    localStorage.setItem("demoMode", "true");
    localStorage.setItem("guestYourName", yourName);
    localStorage.setItem("guestPartnerName", partnerName);
    setIsDemoMode(true);
  };

  const exitDemoMode = () => {
    localStorage.removeItem("demoMode");
    localStorage.removeItem("guestYourName");
    localStorage.removeItem("guestPartnerName");
    setIsDemoMode(false);
  };

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    refetchOnMount: "always",
  });

  const { data: googleStatus } = useQuery<{ linked: boolean } | null>({
    queryKey: ["/api/google/status"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user && !isDemoMode,
  });
  const isGoogleLinked = googleStatus?.linked ?? false;

  const loginMutation = useMutation<User, Error, AuthCredentials>({
    mutationFn: async (credentials) => {
      const res = await apiRequest("POST", "/api/login", credentials);
      return res.json() as Promise<User>;
    },
    onSuccess: (user) => {
      setShowAuthModal(false);
      exitDemoMode();
      queryClient.setQueryData(["/api/user"], user);
    },
  });

  const registerMutation = useMutation<User, Error, RegisterCredentials>({
    mutationFn: async (credentials) => {
      const res = await apiRequest("POST", "/api/register", credentials);
      return res.json() as Promise<User>;
    },
    onSuccess: (user) => {
      setShowAuthModal(false);
      exitDemoMode();
      queryClient.setQueryData(["/api/user"], user);
    },
  });

  const logoutMutation = useMutation<void, Error, void>({
    mutationFn: async () => {
      await apiRequest("POST", "/api/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      setLocation("/auth");
    },
  });

  const demoUser: User = {
    id: "demo",
    username: "demo",
    password: "",
    yourName: localStorage.getItem("guestYourName") || "",
    partnerName: localStorage.getItem("guestPartnerName") || "",
    weddingDate: (() => {
      try {
        return localStorage.getItem("wedagent_wedding_date") || null;
      } catch {
        return null;
      }
    })(),
  };

  return (
    <AuthContext.Provider
      value={{
        user: isDemoMode ? demoUser : (user ?? null),
        isLoading,
        isDemoMode,
        enterDemoMode,
        enterGuestMode,
        exitDemoMode,
        loginMutation,
        logoutMutation,
        registerMutation,
        showAuthModal,
        openAuthModal,
        closeAuthModal,
        isGoogleLinked,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
