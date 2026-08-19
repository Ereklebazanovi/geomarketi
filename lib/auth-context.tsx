"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

/**
 * ადმინის ავთენტიფიკაცია.
 *
 * ⚠ `user !== null` ადმინობას ჯერ არ ნიშნავს — ეს მხოლოდ იმას ამბობს, რომ
 * Firebase Auth-ში ვინმე შესულია. წვდომას `admins/{uid}` დოკუმენტის არსებობა
 * წყვეტს, ზუსტად ისე, როგორც Firestore-ის წესებში და verifyAdmin()-ში.
 * ამიტომ guard-ი `isAdmin`-ს უყურებს და არა `user`-ს.
 */

type AuthCtx = {
  user: User | null;
  isAdmin: boolean;
  /** ჯერ ვამოწმებთ სესიას/ადმინობას — UI-მ გადამისამართება არ უნდა დაიწყოს */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** API route-ებისთვის: Bearer ტოკენი */
  getIdToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthCtx>({
  user: null,
  isAdmin: false,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
  getIdToken: async () => null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);

      if (!nextUser) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, "admins", nextUser.uid));
        setIsAdmin(snap.exists());
      } catch {
        // წესები კითხვას მხოლოდ საკუთარ დოკუმენტზე უშვებს; შეცდომა = არა ადმინი
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const value: AuthCtx = {
    user,
    isAdmin,
    loading,
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    signOut: async () => {
      await fbSignOut(auth);
    },
    getIdToken: async () => {
      const current = auth.currentUser;
      return current ? current.getIdToken() : null;
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthCtx {
  return useContext(AuthContext);
}
