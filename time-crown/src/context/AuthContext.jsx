import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [initializing, setInitializing] = useState(true);
  // uid whose profile/role has finished loading — avoids a render where the
  // session is known but admin status is not yet verified.
  const [loadedUid, setLoadedUid] = useState(null);
  const user = session?.user ?? null;
  const roleLoading = Boolean(user) && loadedUid !== user.id;

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setInitializing(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') navigate('/reset-password');
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  const loadUserData = useCallback(async (uid) => {
    if (!uid) {
      setProfile(null);
      setIsAdmin(false);
      setLoadedUid(null);
      return;
    }
    // Admin status is decided by the database (user_roles via is_admin()), never by the client.
    try {
      const [{ data: prof }, { data: admin }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
        supabase.rpc('is_admin'),
      ]);
      setProfile(prof);
      setIsAdmin(admin === true);
    } catch {
      setProfile(null);
      setIsAdmin(false);
    } finally {
      setLoadedUid(uid);
    }
  }, []);

  useEffect(() => {
    loadUserData(user?.id);
  }, [user?.id, loadUserData]);

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  }, []);

  const signUp = useCallback(async (email, password, fullName) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/account` },
    });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const verifyAdmin = useCallback(async () => {
    const { data, error } = await supabase.rpc('is_admin');
    if (error) throw error;
    setIsAdmin(data === true);
    return data === true;
  }, []);

  const value = useMemo(() => ({
    session, user, profile, isAdmin,
    loading: initializing || roleLoading,
    signIn, signUp, signOut, resetPassword, verifyAdmin,
    refreshProfile: () => loadUserData(user?.id),
  }), [session, user, profile, isAdmin, initializing, roleLoading, signIn, signUp, signOut, resetPassword, verifyAdmin, loadUserData]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);