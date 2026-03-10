import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type AppRole = 'admin' | 'teacher' | 'parent' | 'student' | 'finance';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  profile: { full_name: string; email: string; phone: string; avatar_url: string } | null;
  signIn: (email: string, password: string) => Promise<void>;
  createUser: (email: string, password: string, fullName: string, phone: string, role: AppRole) => Promise<any>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<AuthContextType['profile']>(null);
  const [loading, setLoading] = useState(true);
  const initializedRef = useRef(false);
  const currentUserIdRef = useRef<string | null>(null);

  const roleRef = useRef<AppRole | null>(null);
  const profileRef = useRef<AuthContextType['profile']>(null);

  const fetchUserData = useCallback(async (userId: string) => {
    // Don't re-fetch if we already have data for this user
    if (currentUserIdRef.current === userId && roleRef.current !== null && profileRef.current !== null) return;
    currentUserIdRef.current = userId;

    const [roleRes, profileRes] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle(),
      supabase.from('profiles').select('full_name, email, phone, avatar_url').eq('id', userId).maybeSingle(),
    ]);
    const newRole = (roleRes.data?.role as AppRole) || null;
    const newProfile = profileRes.data || null;
    roleRef.current = newRole;
    profileRef.current = newProfile;
    setRole(newRole);
    setProfile(newProfile);
  }, []);

  const clearUserData = useCallback(() => {
    currentUserIdRef.current = null;
    roleRef.current = null;
    profileRef.current = null;
    setRole(null);
    setProfile(null);
  }, []);

  useEffect(() => {
    // Get initial session first
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        fetchUserData(s.user.id);
      }
      setLoading(false);
      initializedRef.current = true;
    });

    // Then listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // Skip if we haven't initialized yet (getSession handles that)
        if (!initializedRef.current) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (event === 'SIGNED_OUT') {
          clearUserData();
        } else if (session?.user) {
          // For TOKEN_REFRESHED, SIGNED_IN — only fetch if user changed or data missing
          if (event === 'SIGNED_IN' || currentUserIdRef.current !== session.user.id) {
            fetchUserData(session.user.id);
          }
          // For TOKEN_REFRESHED with same user, keep existing data
        }
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const createUser = async (email: string, password: string, fullName: string, phone: string, role: AppRole) => {
    const response = await supabase.functions.invoke('create-user', {
      body: { email, password, full_name: fullName, phone, role },
    });
    if (response.error) throw new Error(response.error.message);
    if (response.data?.error) throw new Error(response.data.error);
    return response.data;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, session, role, loading, profile, signIn, createUser, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      user: null,
      session: null,
      role: null,
      loading: true,
      profile: null,
      signIn: async () => {},
      createUser: async () => {},
      signOut: async () => {},
      resetPassword: async () => {},
    } as AuthContextType;
  }
  return context;
};
