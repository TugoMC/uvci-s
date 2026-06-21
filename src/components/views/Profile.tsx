/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User, Mail, Shield, Calendar, Download, FileSpreadsheet, Edit, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { exportActivitiesToPDF, exportActivitiesToExcel } from '../../lib/export';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useToast } from '../ui/ConfirmDialog';

export default function Profile() {
  const { profile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [activities, setActivities] = useState<any[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const { notify, Toast } = useToast();

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        email: profile.email || '',
        password: '',
      });
      fetchActivities();
    }
  }, [profile]);

  const fetchActivities = async () => {
    try {
      const data = await api.activities.getAll();
      const userActivities = data.filter((a: any) => a.teacherId === profile?.teacherId);
      setActivities(userActivities);
      const hours = userActivities.reduce((sum: number, a: any) => sum + (Number(a.hours) || 0), 0);
      setTotalHours(hours);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.users.update(profile?.uid || '', {
        name: formData.name,
        email: formData.email,
        ...(formData.password && { password: formData.password }),
      });
      setIsEditing(false);
      notify('Profil mis à jour avec succès', 'success');
      setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la mise à jour du profil', 'error');
    }
  };

  const handleExportPDF = () => {
    if (activities.length === 0) {
      notify('Aucune activité à exporter', 'info');
      return;
    }
    exportActivitiesToPDF(activities);
  };

  const handleExportExcel = () => {
    if (activities.length === 0) {
      notify('Aucune activité à exporter', 'info');
      return;
    }
    exportActivitiesToExcel(activities);
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return 'Administrateur';
      case 'secretary': return 'Secrétaire';
      case 'teacher': return 'Enseignant';
      default: return role;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-50 text-purple-600 border-purple-200';
      case 'secretary': return 'bg-blue-50 text-blue-600 border-blue-200';
      case 'teacher': return 'bg-green-50 text-green-600 border-green-200';
      default: return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {Toast}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mon Profil</h1>
        <p className="text-slate-500 mt-1">Consultez et modifiez vos informations personnelles</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-purple-600 to-blue-500 p-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-2xl border-4 border-white/30">
                  {profile?.name?.substring(0, 2).toUpperCase() || 'NA'}
                </div>
                <div className="text-white">
                  <h2 className="text-2xl font-bold">{profile?.name}</h2>
                  <p className="text-white/80">{profile?.email}</p>
                  <span className={cn(
                    "inline-block px-3 py-1 rounded-full text-xs font-bold uppercase border mt-2",
                    getRoleColor(profile?.role || '')
                  )}>
                    {getRoleLabel(profile?.role || '')}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6">
              {isEditing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Nom complet</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Nouveau mot de passe (optionnel)</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="Laisser vide pour ne pas changer"
                        className="w-full px-4 py-2 pr-10 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setFormData({
                          name: profile?.name || '',
                          email: profile?.email || '',
                          password: '',
                        });
                      }}
                      className="flex-1 px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-4 py-2 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-lg hover:from-uvci-green/90 hover:to-emerald-700 transition-all font-medium"
                    >
                      Enregistrer
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <User className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Nom complet</p>
                      <p className="font-medium text-slate-900">{profile?.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Mail className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Email</p>
                      <p className="font-medium text-slate-900">{profile?.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Shield className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Rôle</p>
                      <p className="font-medium text-slate-900">{getRoleLabel(profile?.role || '')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Calendar className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">ID Utilisateur</p>
                      <p className="font-medium text-slate-900">{profile?.uid}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="w-full px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium flex items-center justify-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Modifier le profil
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Teaching Summary Card */}
        {profile?.role === 'teacher' && (
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200">
                <h3 className="text-lg font-bold text-slate-900">Récapitulatif d'enseignement</h3>
                <p className="text-sm text-slate-500 mt-1">Vos activités d'enseignement</p>
              </div>
              <div className="p-6 space-y-4">
                <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-blue-50 rounded-xl">
                  <p className="text-3xl font-bold text-purple-600">{totalHours}</p>
                  <p className="text-sm text-slate-600 mt-1">Heures totales</p>
                </div>
                <div className="text-center p-4 bg-slate-50 rounded-xl">
                  <p className="text-3xl font-bold text-slate-900">{activities.length}</p>
                  <p className="text-sm text-slate-600 mt-1">Activités</p>
                </div>
                <div className="space-y-2 pt-4">
                  <button
                    onClick={handleExportPDF}
                    className="w-full px-4 py-2 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 transition-all font-medium flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Exporter PDF
                  </button>
                  <button
                    onClick={handleExportExcel}
                    className="w-full px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-lg hover:from-emerald-600 hover:to-green-700 transition-all font-medium flex items-center justify-center gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Exporter Excel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
