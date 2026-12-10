"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  clearStoredAuth,
  EmailVerificationRequired,
  getStoredAuth,
  refreshStoredAuth,
  signInWithEmailPassword,
  type UrologicsUser,
} from "@/lib/urologics-auth";
import { appPath } from "@/lib/app-path";
import { usePathname } from "next/navigation";
import { EmailVerificationScreen } from "./EmailVerificationScreen";

const UROLOGICS_HOME_URL = "https://urologics.co.uk";

type AuthContextValue = {
  user: UrologicsUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<UrologicsUser>;
  refreshUser: () => Promise<UrologicsUser | null>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UrologicsUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [verificationUid, setVerificationUid] = useState<string | null>(null);
  const [checkMessage, setCheckMessage] = useState("");
  const [checkAttempt, setCheckAttempt] = useState(0);
  const pathname = usePathname();
  const publicPage = /^\/(public-viva|public-mocks|sample-review)(\/|$)/.test(pathname);

  const showVerification = useCallback((error: unknown) => {
    const stored = getStoredAuth();
    if (!(error instanceof EmailVerificationRequired) || !stored) return false;
    setUser(null);
    setVerificationEmail(stored.email);
    setVerificationUid(stored.uid);
    return true;
  }, []);

  const syncPlaybackSession = useCallback(async (idToken: string) => {
    const response = await fetch(appPath("/api/urologics/session"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!response.ok) throw new Error("Playback session synchronization failed.");
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const stored = getStoredAuth();

      if (!stored) {
        if (active) {
          setVerificationEmail(null);
          setLoading(false);
        }
        return;
      }

      try {
        const nextUser = await refreshStoredAuth(stored);
        if (active) {
          setUser(nextUser);
          setVerificationEmail(null);
          void syncPlaybackSession(nextUser.idToken).catch(() => console.warn("Playback session synchronization failed."));
        }
      } catch (error) {
        if (active) {
          setUser(null);
          if (showVerification(error)) {
            if (checkAttempt > 0) setCheckMessage("Your email still needs verification. Open the link in your inbox, then try again.");
          } else if (!getStoredAuth()) {
            setVerificationEmail(null);
          } else if (checkAttempt > 0) {
            setCheckMessage("We couldn’t check your account. Please try again.");
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, [syncPlaybackSession, showVerification, checkAttempt]);

  const signIn = useCallback(async (email: string, password: string) => {
    const nextUser = await signInWithEmailPassword(email, password).catch(error => {
      showVerification(error);
      throw error;
    });
    await syncPlaybackSession(nextUser.idToken);
    setUser(nextUser);
    setVerificationEmail(null);
    return nextUser;
  }, [syncPlaybackSession, showVerification]);

  const refreshUser = useCallback(async () => {
    const stored = getStoredAuth();

    if (!stored) {
      setUser(null);
      return null;
    }

    const nextUser = await refreshStoredAuth(stored).catch(error => {
      showVerification(error);
      throw error;
    });
    await syncPlaybackSession(nextUser.idToken);
    setUser(nextUser);
    setVerificationEmail(null);
    window.dispatchEvent(new Event("urologics:access-changed"));
    return nextUser;
  }, [syncPlaybackSession, showVerification]);

  const signOut = useCallback(() => {
    window.dispatchEvent(new Event("urologics:logout"));
    void fetch(appPath("/api/urologics/session"), { method: "DELETE" });
    clearStoredAuth();
    setUser(null);
    window.location.assign(UROLOGICS_HOME_URL);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn,
      refreshUser,
      signOut,
    }),
    [loading, refreshUser, signIn, signOut, user]
  );

  if (verificationEmail && verificationUid && !publicPage) {
    return <EmailVerificationScreen key={verificationUid} uid={verificationUid} email={verificationEmail}
      checking={loading} checkMessage={checkMessage} onSignOut={signOut} onCheck={() => {
        setCheckMessage("");
        setLoading(true);
        setCheckAttempt(value => value + 1);
      }} />;
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
