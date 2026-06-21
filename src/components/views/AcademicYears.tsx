/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Plus, Search, Calendar, Edit, Trash2, X, Power, PowerOff } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../../lib/api';
import { cn } from '../../lib/utils';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';

interface AcademicYear {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  isActive: number;
}

export default function AcademicYears() {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    fetchAcademicYears();
  }, []);

  const fetchAcademicYears = async () => {
    try {
      const data = await api.academicYears.getAll();
      setAcademicYears(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const yearData = {
      label: formData.get('label') as string,
      startDate: formData.get('startDate') as string,
      endDate: formData.get('endDate') as string,
    };

    try {
      if (editingYear) {
        await api.academicYears.update(editingYear.id, yearData);
        notify('Année académique modifiée avec succès', 'success');
      } else {
        await api.academicYears.create(yearData);
        notify('Année académique créée avec succès', 'success');
      }
      fetchAcademicYears();
      window.dispatchEvent(new Event('academicYearChanged'));
      setIsModalOpen(false);
      setEditingYear(null);
      form.reset();
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la création/modification de l\'année académique', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({ title: 'Supprimer cette année académique', message: 'Cette action est irréversible. Voulez-vous continuer ?' });
    if (!ok) return;
    try {
      await api.academicYears.delete(id);
      fetchAcademicYears();
      window.dispatchEvent(new Event('academicYearChanged'));
      notify('Année académique supprimée avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const handleToggleActive = async (year: AcademicYear) => {
    try {
      await api.academicYears.update(year.id, { isActive: Number(year.isActive) === 1 ? 0 : 1 });
      fetchAcademicYears();
      window.dispatchEvent(new Event('academicYearChanged'));
    } catch (error) {
      console.error(error);
    }
  };

  const handleEdit = (year: AcademicYear) => {
    setEditingYear(year);
    setIsModalOpen(true);
  };

  const filteredYears = academicYears.filter(year =>
    year.label?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const { paginatedItems: displayedYears, Pagination } = usePagination(filteredYears, 5);

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Années Académiques</h1>
          <p className="text-slate-500 mt-1">Gérez les années académiques du système</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
        >
          <div className="w-4 h-4 flex items-center justify-center">
            <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
          </div>
          <span className="font-semibold">Nouvelle Année</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher une année académique..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 focus:border-uvci-green focus:bg-white rounded-lg outline-none transition-all w-full text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Année</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Date de début</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Date de fin</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Statut</th>
                <th className="text-right px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedYears.map((year) => (
                <tr key={year.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{year.label}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-slate-600">{new Date(year.startDate).toLocaleDateString('fr-FR')}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-slate-600">{new Date(year.endDate).toLocaleDateString('fr-FR')}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold uppercase border",
                      year.isActive
                        ? "bg-green-50 text-green-600 border-green-200"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    )}>
                      {year.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleToggleActive(year)}
                        className={cn(
                          "p-2 rounded-lg transition-colors",
                          year.isActive
                            ? "text-green-600 hover:bg-green-50"
                            : "text-slate-400 hover:text-green-600 hover:bg-green-50"
                        )}
                        title={year.isActive ? "Désactiver" : "Activer"}
                      >
                        {year.isActive ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleEdit(year)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Modifier"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(year.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {displayedYears.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
                      <Calendar className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-lg font-medium">Aucune année académique trouvée</p>
                    <p className="text-sm text-slate-400 mt-2">Commencez par ajouter une nouvelle année académique</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {Pagination}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md"
            >
              <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingYear ? 'Modifier l\'année académique' : 'Nouvelle année académique'}
                </h2>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingYear(null);
                  }}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Libellé</label>
                  <input
                    type="text"
                    name="label"
                    defaultValue={editingYear?.label}
                    placeholder="ex: 2024-2025"
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Date de début</label>
                  <input
                    type="date"
                    name="startDate"
                    defaultValue={editingYear?.startDate}
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Date de fin</label>
                  <input
                    type="date"
                    name="endDate"
                    defaultValue={editingYear?.endDate}
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                    required
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingYear(null);
                    }}
                    className="flex-1 px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-lg hover:from-uvci-green/90 hover:to-emerald-700 transition-all font-medium"
                  >
                    {editingYear ? 'Modifier' : 'Créer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
