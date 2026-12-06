import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { useTheme } from './ThemeContext';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  preferredLanguage: 'english' | 'hindi' | 'bilingual';
  preferredLevel: 'beginner' | 'intermediate' | 'advanced';
  dailyGoalMinutes: number;
  themePreference: 'light' | 'dark';
  targetExam: string | null;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  authErrorCode: string | null;
  signInWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  getToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const { setTheme } = useTheme();

  const getToken = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      tokenRef.current = null;
      return null;
    }
    const freshToken = await current.getIdToken();
    tokenRef.current = freshToken;
    return freshToken;
  }, []);

  const syncProfile = useCallback(
    async (user: FirebaseUser) => {
      try {
        const token = await user.getIdToken();
        tokenRef.current = token;
        const res = await fetch('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          setProfile(data.user);
          if (
            data.user?.themePreference === 'dark' ||
            data.user?.themePreference === 'light'
          ) {
            setTheme(data.user.themePreference);
          }
        }
      } catch (error) {
        console.error('Failed to sync profile:', error);
      }
    },
    [setTheme]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthError(null);
        setAuthErrorCode(null);
        await syncProfile(user);
      } else {
        tokenRef.current = null;
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await syncProfile(cred.user);
      return true;
    } catch (error: any) {
      const code = error?.code || null;
      setAuthErrorCode(code);
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup inside this embedded preview.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in window was closed before completing.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not authorized for Google Sign-In. Open the app using the primary preview URL.'
        );
      } else {
        setAuthError(error?.message || 'Unable to sign in with Google.');
      }
      return false;
    }
  }, [syncProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
    tokenRef.current = null;
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await syncProfile(auth.currentUser);
    }
  }, [syncProfile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        authErrorCode,
        signInWithGoogle,
        logout,
        getToken,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
