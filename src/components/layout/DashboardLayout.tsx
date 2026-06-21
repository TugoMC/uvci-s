/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  LayoutDashboard,
  Users,
  BookMarked,
  Activity,
  FileStack,
  Layers,
  LogOut,
  Menu,
  X,
  Bell,
  Search,
  Plus,
  UserCog,
  Settings,
  Calendar,
  User,
  FileText,
  Building2,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';
import { api } from '../../lib/api';
import { NotificationItem } from '../../types';

interface SidebarItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick: () => void;
  collapsed?: boolean;
}

const SidebarItem = ({ icon: Icon, label, active, onClick, collapsed }: SidebarItemProps) => (
    <button
      role="menuitem"
      onClick={onClick}
      className={cn(
      "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-300 group relative overflow-hidden",
      active 
        ? "bg-uvci-green/15 text-uvci-green font-semibold shadow-lg shadow-uvci-green/10 border border-uvci-green/30" 
        : "hover:bg-slate-800 hover:text-white hover:shadow-md hover:scale-[1.02] border border-transparent"
    )}
  >
    <div className={cn(
      "w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300 shrink-0",
      active 
        ? "bg-uvci-green text-white shadow-md" 
        : "bg-slate-700/50 text-slate-400 group-hover:bg-uvci-green group-hover:text-white"
    )}
    >
      <Icon className={cn("w-4 h-4 transition-transform duration-300", active ? "scale-100" : "group-hover:scale-110")} />
    </div>
    {!collapsed && (
      <span className={cn(
        "text-sm font-medium leading-none transition-all duration-300 whitespace-nowrap truncate",
        active ? "text-uvci-green" : "text-slate-300 group-hover:text-white"
      )}>
        {label}
      </span>
    )}
  </button>
);

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function DashboardLayout({ children, activeTab, setActiveTab }: DashboardLayoutProps) {
  const { profile, signOut } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [activeYearLabel, setActiveYearLabel] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const updateViewport = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setIsMobileMenuOpen(false);
      }
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);

    const fetchActiveYear = async () => {
      try {
        const years = await api.academicYears.getAll();
        const active = years.find((y: any) => Number(y.isActive) === 1 || y.isActive === true);
        if (active) {
          setActiveYearLabel(active.label);
        }
      } catch (err) {
        console.error('Erreur chargement année active:', err);
      }
    };
    fetchActiveYear();
    const handleChange = () => fetchActiveYear();
    window.addEventListener('academicYearChanged', handleChange);
    return () => {
      window.removeEventListener('academicYearChanged', handleChange);
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (isMobile) {
      setIsSidebarOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    if (['users', 'departments', 'academic-years'].includes(activeTab)) {
      setIsSettingsOpen(true);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!profile || profile.role !== 'teacher') return;

    const loadNotifications = async () => {
      try {
        setNotificationsLoading(true);
        const response = await api.notifications.getAll();
        setNotifications(response.items || []);
        setUnreadCount(Number(response.unreadCount) || 0);
      } catch (error) {
        console.error('Erreur chargement notifications:', error);
      } finally {
        setNotificationsLoading(false);
      }
    };

    loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);

    return () => window.clearInterval(interval);
  }, [profile]);

  const openNotifications = async () => {
    setShowProfileMenu(false);
    setShowNotifications((value) => !value);
    if (!showNotifications && profile) {
      try {
        setNotificationsLoading(true);
        const response = await api.notifications.getAll();
        setNotifications(response.items || []);
        setUnreadCount(Number(response.unreadCount) || 0);
      } catch (error) {
        console.error('Erreur chargement notifications:', error);
      } finally {
        setNotificationsLoading(false);
      }
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await api.notifications.markAsRead(notificationId);
      const response = await api.notifications.getAll();
      setNotifications(response.items || []);
      setUnreadCount(Number(response.unreadCount) || 0);
    } catch (error) {
      console.error('Erreur mise à jour notification:', error);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api.notifications.markAllAsRead();
      const response = await api.notifications.getAll();
      setNotifications(response.items || []);
      setUnreadCount(Number(response.unreadCount) || 0);
    } catch (error) {
      console.error('Erreur mise à jour notifications:', error);
    }
  };

  const menuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, roles: ['admin', 'secretary', 'teacher'] },
    { id: 'teacher-space', label: 'Mon espace', icon: BookOpen, roles: ['teacher'] },
    { id: 'teachers', label: 'Enseignants', icon: Users, roles: ['admin', 'secretary'] },
    { id: 'departments', label: 'Départements', icon: Building2, roles: ['admin', 'secretary'] },
    { id: 'courses', label: 'Cours', icon: BookMarked, roles: ['admin', 'secretary'] },
    { id: 'sequences', label: 'Séquences', icon: Layers, roles: ['admin', 'secretary'] },
    { id: 'resources', label: 'Ressources', icon: FileStack, roles: ['admin', 'secretary'] },
    { id: 'activities', label: 'Activités', icon: Activity, roles: ['admin', 'secretary'] },
    { id: 'reports', label: 'Rapports', icon: FileText, roles: ['admin', 'secretary'] },
  ].filter(item => profile && item.roles.includes(profile.role));
  const settingsItems = [
    { id: 'users', label: 'Utilisateurs', icon: UserCog, roles: ['admin'] },
    { id: 'departments', label: 'Départements', icon: Building2, roles: ['admin', 'secretary'] },
    { id: 'academic-years', label: 'Années académiques', icon: Calendar, roles: ['admin'] },
  ].filter(item => profile && item.roles.includes(profile.role));
  const visibleMenuItems = menuItems.filter((item) => !['users', 'departments', 'academic-years'].includes(item.id));

  return (
    <div className="min-h-screen bg-slate-50 overflow-hidden font-sans">
      {isMobile && isMobileMenuOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-20 bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar / Drawer */}
      <motion.aside 
        initial={false}
        animate={
          isMobile
            ? { x: isMobileMenuOpen ? 0 : -280, width: 260 }
            : { width: isSidebarOpen ? 260 : 80, x: 0 }
        }
        transition={{ duration: 0.25 }}
        className="fixed left-0 top-0 h-screen bg-slate-900 border-r border-slate-900/80 flex flex-col z-30 rounded-r-2xl shadow-2xl will-change-transform"
      >
        <div className="p-4 md:p-6 flex items-center gap-3 border-b border-slate-900/60 bg-slate-900/80 overflow-hidden rounded-tr-2xl">
          <img
            src="/UVCI.png"
            alt="UVCI"
            className="w-10 h-10 object-contain shrink-0"
          />
          {(isSidebarOpen || isMobileMenuOpen) && (
            <div className="flex flex-col">
              <span className="text-lg font-bold text-white tracking-tight whitespace-nowrap leading-tight">
                GestionHeures
              </span>
            </div>
          )}
        </div>

        <nav role="menu" className="flex-1 p-3 space-y-1.5 mt-2 overflow-y-auto">
          {visibleMenuItems.map((item) => (
            <SidebarItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={activeTab === item.id}
              collapsed={!isMobile && !isSidebarOpen}
              onClick={() => {
                setActiveTab(item.id);
                if (isMobile) {
                  setIsMobileMenuOpen(false);
                }
              }}
            />
          ))}

          {settingsItems.length > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsSettingsOpen((value) => !value)}
                className={cn(
                  "w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl transition-all duration-300 group relative overflow-hidden border border-transparent",
                  settingsItems.some((item) => activeTab === item.id)
                    ? "bg-uvci-green/10 text-uvci-green font-semibold border-uvci-green/20"
                    : "hover:bg-slate-800 hover:text-white hover:shadow-md hover:scale-[1.02]"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300 shrink-0",
                    settingsItems.some((item) => activeTab === item.id)
                      ? "bg-uvci-green text-white shadow-md"
                      : "bg-slate-700/50 text-slate-400 group-hover:bg-uvci-green group-hover:text-white"
                  )}>
                    <Settings className="w-4 h-4" />
                  </div>
                  {!(!isMobile && !isSidebarOpen) && (
                    <span className={cn(
                      "text-sm font-medium leading-none transition-all duration-300 whitespace-nowrap truncate",
                      settingsItems.some((item) => activeTab === item.id) ? "text-uvci-green" : "text-slate-300 group-hover:text-white"
                    )}>
                      Paramètres
                    </span>
                  )}
                </div>
                {(!isMobile && !isSidebarOpen) ? null : (
                  <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", isSettingsOpen ? "rotate-180" : "")} />
                )}
              </button>

              {isSettingsOpen && (!isMobile || isMobileMenuOpen) && (
                <div className="mt-1 ml-2 pl-4 border-l border-slate-700/60 space-y-1">
                  {settingsItems.map((item) => (
                    <SidebarItem
                      key={item.id}
                      icon={item.icon}
                      label={item.label}
                      active={activeTab === item.id}
                      collapsed={!isMobile && !isSidebarOpen}
                      onClick={() => {
                        setActiveTab(item.id);
                        if (isMobile) {
                          setIsMobileMenuOpen(false);
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>
      </motion.aside>

      {/* Main Content */}
      <div
        className="flex flex-col min-w-0 h-screen overflow-hidden transition-[margin-left] duration-300"
        style={{ marginLeft: isMobile ? 0 : (isSidebarOpen ? 260 : 80) }}
      >
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => {
                if (isMobile) {
                  setIsMobileMenuOpen((value) => !value);
                  return;
                }
                setIsSidebarOpen(!isSidebarOpen);
              }}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
            >
              {isMobile
                ? isMobileMenuOpen
                  ? <X className="w-5 h-5" />
                  : <Menu className="w-5 h-5" />
                : isSidebarOpen
                  ? <X className="w-5 h-5" />
                  : <Menu className="w-5 h-5" />
              }
            </button>
            <div className="hidden sm:block min-w-0">
              <p className="text-xs text-slate-500 font-semibold">
                {activeYearLabel ? `Année Académique ${activeYearLabel}` : 'Année Académique'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {profile?.role === 'teacher' && (
              <div className="relative">
                <button
                  onClick={openNotifications}
                  className="relative p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 bg-orange-500 border-2 border-white rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <>
                    <button
                      type="button"
                      aria-label="Fermer les notifications"
                      className="fixed inset-0 z-30"
                      onClick={() => setShowNotifications(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 z-40 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
                        <div>
                          <h3 className="font-bold text-slate-900">Notifications</h3>
                          <p className="text-xs text-slate-500">{unreadCount} non lue(s)</p>
                        </div>
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-semibold text-uvci-green hover:underline disabled:opacity-50"
                          disabled={unreadCount === 0 || notificationsLoading}
                        >
                          Tout marquer comme lu
                        </button>
                      </div>

                      <div className="max-h-96 overflow-y-auto">
                        {notificationsLoading ? (
                          <div className="p-6 text-center text-sm text-slate-500">Chargement...</div>
                        ) : notifications.length === 0 ? (
                          <div className="p-6 text-center">
                            <div className="w-14 h-14 mx-auto mb-3 bg-slate-100 rounded-full flex items-center justify-center">
                              <Bell className="w-7 h-7 text-slate-400" />
                            </div>
                            <p className="font-semibold text-slate-800">Aucune notification</p>
                            <p className="text-sm text-slate-500 mt-1">Les alertes s’afficheront ici.</p>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {notifications.map((notification) => (
                              <button
                                key={notification.id}
                                type="button"
                                onClick={() => markNotificationRead(notification.id)}
                                className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                                  notification.isRead ? 'bg-white' : 'bg-uvci-green/5'
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${notification.isRead ? 'bg-slate-300' : 'bg-uvci-green'}`} />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="font-semibold text-slate-900 truncate">{notification.title}</p>
                                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                        {new Date(notification.createdAt).toLocaleDateString('fr-FR')}
                                      </span>
                                    </div>
                                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{notification.message}</p>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Profile Avatar Button */}
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full hover:bg-slate-50 transition-all border border-transparent hover:border-slate-200"
              >
                <div className="w-9 h-9 bg-gradient-to-br from-uvci-green to-emerald-600 rounded-full flex items-center justify-center shadow-md">
                  <span className="text-white font-bold text-sm">
                    {profile?.name?.substring(0, 2).toUpperCase() || 'UV'}
                  </span>
                </div>
                <div className="hidden sm:flex flex-col items-start">
                  <span className="text-sm font-semibold text-slate-700 leading-tight">{profile?.name}</span>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">
                    {profile?.role === 'admin' ? 'Administrateur' : profile?.role === 'secretary' ? 'Secrétaire' : 'Enseignant'}
                  </span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${showProfileMenu ? 'rotate-180' : ''}`} />
              </button>

              {showProfileMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
                    {/* User info header */}
                    <div className="px-4 py-4 bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 bg-gradient-to-br from-uvci-green to-emerald-600 rounded-full flex items-center justify-center shadow-md shrink-0">
                          <span className="text-white font-bold text-sm">
                            {profile?.name?.substring(0, 2).toUpperCase() || 'UV'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{profile?.name}</p>
                          <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
                        </div>
                      </div>
                    </div>
                    {/* Menu items */}
                    <div className="p-2">
                      <button
                        onClick={() => { setActiveTab('profile'); setShowProfileMenu(false); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-uvci-green transition-colors"
                      >
                        <User className="w-4 h-4" />
                        Mon Profil
                      </button>
                      <button
                        onClick={() => { setShowProfileMenu(false); signOut(); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Déconnexion
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto px-4 py-6 md:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15 }}
              className="max-w-7xl mx-auto w-full min-w-0"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
