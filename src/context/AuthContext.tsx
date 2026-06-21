/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { UserProfile } from '../types';

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('token');
      if (token && token !== 'undefined' && token !== 'null') {
        try {
          const userData = await api.auth.me();
          if (userData && userData.uid) {
            setUser(userData);
            setProfile(userData);
          } else {
            throw new Error('Données utilisateur invalides');
          }
        } catch (error) {
          console.error('Échec de la vérification de l\'authentification:', error);
          localStorage.removeItem('token');
          setUser(null);
          setProfile(null);
        }
      } else {
        localStorage.removeItem('token');
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const signOut = () => {
    localStorage.removeItem('token');
    setUser(null);
    setProfile(null);
    window.location.reload();
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
