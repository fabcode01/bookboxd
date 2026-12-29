import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, COLLECTIONS, db, googleProvider, isFirebaseConfigured } from '../services/firebase';
import type { UserProfile } from '../types/bookbox';

function buildUsername(user: User): string {
  const base = (user.email?.split('@')[0] ?? user.displayName ?? 'leitor')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 18);
  return base || `leitor_${user.uid.slice(0, 6)}`;
}

async function ensureUserProfile(user: User): Promise<UserProfile | null> {
  if (!db) return null;
  const userRef = doc(db, COLLECTIONS.users, user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    return snap.data() as UserProfile;
  }

  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid: user.uid,
    username: buildUsername(user),
    displayName: user.displayName ?? 'Leitor',
    email: user.email ?? '',
    ...(user.photoURL ? { avatarUrl: user.photoURL } : {}),
    favoriteBookIds: [],
    favoriteBooksPreview: [],
    stats: {
      totalRead: 0,
      pagesReadThisYear: 0,
      currentYear: new Date().getFullYear(),
      averageRating: 0,
      ratingsCount: 0,
      reviewsCount: 0,
      listsCount: 0,
    },
    followersCount: 0,
    followingCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(userRef, profile);
  return profile;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setIsAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);

      if (firebaseUser) {
        try {
          const loaded = await ensureUserProfile(firebaseUser);
          setProfile(loaded);
        } catch (err) {
          console.error('Erro ao carregar perfil no Firestore:', err);
          setProfile(null);
          setAuthError(
            'Não foi possível acessar seu perfil no Firestore. Confira se as Regras foram publicadas.'
          );
        }
      } else {
        setProfile(null);
      }

      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) {
      setAuthError('Firebase não está configurado neste ambiente.');
      return;
    }
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Ative o provedor Google em Firebase Console → Authentication → Método de login.'
        );
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Adicione este domínio em Firebase Console → Authentication → Configurações → Domínios autorizados.'
        );
        return;
      }
      console.error('Erro ao fazer login:', err);
      setAuthError('Não foi possível entrar com o Google agora. Tente novamente.');
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updateBio = useCallback(
    async (newBio: string) => {
      const cleaned = newBio.trim().slice(0, 120);
      const previousBio = profile?.bio;
      if (user) {
        try {
          localStorage.setItem(`bookbox:bio:${user.uid}`, cleaned);
        } catch {
          // ignore
        }
      }
      setProfile((prev) => (prev ? { ...prev, bio: cleaned } : prev));
      if (!user || !db) return;
      setAuthError(null);
      try {
        await setDoc(
          doc(db, COLLECTIONS.users, user.uid),
          {
            uid: user.uid,
            bio: cleaned,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Erro ao salvar bio no Firestore:', err);
        setProfile((prev) => (prev ? { ...prev, bio: previousBio } : prev));
        const code = (err as { code?: string })?.code;
        setAuthError(
          code === 'permission-denied'
            ? 'Permissão negada ao salvar bio. Confira as regras de users/{uid} no Firestore.'
            : 'Não foi possível salvar sua bio no Firestore.'
        );
      }
    },
    [user, profile?.bio]
  );

  return {
    user,
    profile,
    isAuthLoading,
    authError,
    signInWithGoogle,
    logout,
    updateBio,
    clearAuthError: () => setAuthError(null),
  };
}
