/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Plus, Search, Building2, Edit, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { Department } from '../../types';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';

export default function Departments() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      const data = await api.departments.getAll();
      setDepartments(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get('name') as string,
    };

    try {
      if (editingDepartment) {
        await api.departments.update(editingDepartment.id, data);
        notify('Département modifié avec succès', 'success');
      } else {
        await api.departments.create(data);
        notify('Département créé avec succès', 'success');
      }
      await fetchDepartments();
      setIsModalOpen(false);
      setEditingDepartment(null);
      e.currentTarget.reset();
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la sauvegarde du département', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Supprimer ce département',
      message: 'Cette action est irréversible. Voulez-vous continuer ?'
    });
    if (!ok) return;

    try {
      await api.departments.delete(id);
      await fetchDepartments();
      notify('Département supprimé avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const filteredDepartments = departments.filter((department) =>
    department.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const { paginatedItems: displayedDepartments, Pagination } = usePagination(filteredDepartments, 8);

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Gestion des Départements</h1>
          <p className="text-slate-500 mt-1">Créez et maintenez la liste des départements de l'établissement.</p>
        </div>
        <button
          onClick={() => {
            setEditingDepartment(null);
            setIsModalOpen(true);
          }}
          className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
        >
          <div className="w-4 h-4 flex items-center justify-center">
            <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
          </div>
          <span className="font-semibold">Nouveau Département</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher un département..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-uvci-green/10 focus:border-uvci-green transition-all shadow-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Département</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedDepartments.map((department) => (
                <tr key={department.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-uvci-green/10 text-uvci-green rounded-full flex items-center justify-center font-bold border border-uvci-green/20">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 leading-tight">{department.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditingDepartment(department);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 hover:bg-uvci-green/10 text-uvci-green rounded-lg transition-colors border border-transparent hover:border-uvci-green/20"
                        title="Modifier"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(department.id)}
                        className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {Pagination}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{editingDepartment ? 'Modifier' : 'Ajouter'} un Département</h2>
                <p className="text-sm text-slate-500">Renseignez le nom du département.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Nom du département</label>
                <input
                  name="name"
                  defaultValue={editingDepartment?.name}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all"
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 px-4 bg-uvci-green text-white rounded-xl font-bold hover:bg-uvci-green/90 shadow-lg shadow-uvci-green/20"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
