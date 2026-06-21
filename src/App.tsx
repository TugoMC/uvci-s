/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './components/layout/DashboardLayout';
import { BookOpen, LogIn, Eye, EyeOff, CheckCircle } from 'lucide-react';
import { api } from './lib/api';
import Dashboard from './components/views/Dashboard';
import Teachers from './components/views/Teachers';
import Departments from './components/views/Departments';
import Courses from './components/views/Courses';
import Sequences from './components/views/Sequences';
import Activities from './components/views/Activities';
import Resources from './components/views/Resources';
import Users from './components/views/Users';
import AcademicYears from './components/views/AcademicYears';
import Reports from './components/views/Reports';
import Profile from './components/views/Profile';
import TeacherSpace from './components/views/TeacherSpace';

// ErrorBoundary pour capturer les crashs React et éviter l'écran blanc
class ViewErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Erreur de rendu du composant:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-8 text-center">
          <div className="inline-flex flex-col items-center gap-4 bg-white p-8 rounded-2xl border border-red-200 shadow-sm max-w-md">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center">
              <span className="text-red-500 text-2xl">!</span>
            </div>
            <h3 className="font-bold text-slate-900">Une erreur est survenue</h3>
            <p className="text-sm text-slate-500">{this.state.error?.message || 'Erreur inconnue lors du chargement de cette page.'}</p>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
              className="px-4 py-2 bg-uvci-green text-white rounded-lg font-semibold hover:bg-uvci-green/90 transition-colors"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Composant de notification personnalisé
const SuccessNotification = ({ message, onClose }: { message: string; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-4 right-4 z-50 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-right duration-300">
      <CheckCircle className="w-5 h-5" />
      <span className="font-medium">{message}</span>
    </div>
  );
};

function MainApp() {
  const { user, loading, profile } = useAuth();
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('activeTab') || 'dashboard';
  });
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'secretary' | 'teacher'>('teacher');
  const [error, setError] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    localStorage.setItem('activeTab', activeTab);
  }, [activeTab]);

  // Lock body scroll on login page
  useEffect(() => {
    if (!user && !loading) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }, [user, loading]);

  useEffect(() => {
    if (profile?.role === 'teacher' && (activeTab === 'sequences' || activeTab === 'activities')) {
      setActiveTab('teacher-space');
    }
  }, [activeTab, profile, setActiveTab]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    // Ne pas réinitialiser l'erreur immédiatement pour permettre le débogage
    setIsPending(true);

    try {
      if (isLogin) {
        const { token } = await api.auth.login({ email, password });
        localStorage.setItem('token', token);
        localStorage.setItem('activeTab', 'dashboard');
        setSuccessMessage('Connexion réussie ! Bienvenue sur UVCI GestionHeures.');
        setTimeout(() => window.location.reload(), 1500);
      } else {
        const { token } = await api.auth.signup({ email, password, name, role });
        localStorage.setItem('token', token);
        localStorage.setItem('activeTab', 'dashboard');
        setSuccessMessage('Compte créé avec succès ! Bienvenue sur UVCI GestionHeures.');
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch (err: any) {
      const serverMessage = err?.message || '';
      if (isLogin) {
        setError('Email ou mot de passe incorrect');
      } else {
        // Afficher le vrai message du serveur pour le signup
        setError(serverMessage && serverMessage !== 'Une erreur est survenue'
          ? serverMessage
          : 'Erreur lors de la création du compte. Vérifiez les champs et réessayez.');
      }
    } finally {
      setIsPending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-uvci-green border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-500 font-medium">Chargement de l'application...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {successMessage && (
          <SuccessNotification 
            message={successMessage} 
            onClose={() => setSuccessMessage(null)} 
          />
        )}
        <div className="fixed inset-0 overflow-hidden bg-white flex items-center justify-center p-4">
          {/* Subtle decorative gradient blobs */}
          <div className="absolute top-0 left-0 w-96 h-96 bg-uvci-purple/15 rounded-full blur-3xl opacity-40 -translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-uvci-green/15 rounded-full blur-3xl opacity-40 translate-x-1/2 translate-y-1/2 pointer-events-none"></div>

          <div className="relative z-10 w-full max-w-6xl mx-auto">
            <div className="grid md:grid-cols-2 gap-12 items-center">

              {/* Left — Branding */}
              <div className="space-y-8">
                <div className="flex flex-col items-center space-y-6">
                  <img
                    src="/UVCI.png"
                    alt="UVCI"
                    className="w-28 h-28 object-contain"
                  />

                  <div className="text-center space-y-4">
                    <h1 className="text-4xl md:text-5xl font-bold leading-tight text-slate-900">
                      GestionHeures <span className="text-uvci-green text-5xl md:text-6xl tracking-wide">UVCI</span>
                    </h1>
                    <p className="text-base text-slate-500 leading-relaxed max-w-sm mx-auto">
                      Système intelligent de gestion et de suivi des heures pédagogiques pour l'Université Virtuelle de Côte d'Ivoire.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right — Form card */}
              <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl shadow-slate-200/50">
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold text-slate-900 text-center">
                    Bienvenue
                  </h2>
                  <p className="text-slate-500 text-center">
                    Veuillez vous connecter pour accéder à votre espace.
                  </p>

                  <form onSubmit={handleAuth} className="space-y-4">
                    {!isLogin && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">Nom complet</label>
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Votre nom complet"
                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-uvci-purple/30 focus:border-uvci-purple transition-all outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">Rôle</label>
                          <select
                            value={role}
                            onChange={(e) => setRole(e.target.value as any)}
                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:ring-2 focus:ring-uvci-purple/30 focus:border-uvci-purple transition-all outline-none"
                          >
                            <option value="teacher">Enseignant</option>
                            <option value="secretary">Secrétaire</option>
                            <option value="admin">Administrateur</option>
                          </select>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="votre.email@uvci.edu.ci"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-uvci-purple/30 focus:border-uvci-purple transition-all outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Mot de passe</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-4 py-3 pr-12 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-uvci-purple/30 focus:border-uvci-purple transition-all outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                          title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        >
                          {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">
                        <p className="font-medium text-center">{error}</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full bg-uvci-green text-white py-3 rounded-xl font-semibold hover:bg-uvci-green/90 transition-all shadow-lg shadow-uvci-green/25 flex items-center justify-center gap-3"
                    >
                      {isPending ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <LogIn className="w-5 h-5" />
                      )}
                      {isLogin ? 'Se connecter' : 'Créer mon compte'}
                    </button>
                  </form>
                </div>

                <div className="mt-6 text-center">
                  <p className="text-slate-400 text-sm">
                    &copy; 2025-2026 UVCI - Université Virtuelle de Côte d'Ivoire
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const renderContent = () => {
    return (
      <ViewErrorBoundary>
        {(() => {
          switch (activeTab) {
            case 'dashboard': return <Dashboard />;
            case 'teacher-space': return <TeacherSpace />;
            case 'users': return <Users />;
            case 'teachers': return <Teachers />;
            case 'departments': return <Departments />;
            case 'courses': return <Courses />;
            case 'sequences': return profile?.role === 'teacher' ? <TeacherSpace /> : <Sequences />;
            case 'activities': return profile?.role === 'teacher' ? <TeacherSpace /> : <Activities />;
            case 'resources': return <Resources />;
            case 'reports': return <Reports />;
            case 'academic-years': return <AcademicYears />;
            case 'profile': return <Profile />;
            default: return <Dashboard />;
          }
        })()}
      </ViewErrorBoundary>
    );
  };

  return (
    <DashboardLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
