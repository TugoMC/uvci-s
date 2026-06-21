/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Plus, Search, Book, GraduationCap, Clock, Hash, Trash2, Edit, X, Download, FileSpreadsheet } from 'lucide-react';
import { exportCoursesToPDF, exportCoursesToExcel } from '../../lib/export';
import { api } from '../../lib/api';
import { Course, Level } from '../../types';
import { cn } from '../../lib/utils';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';

const DEPARTMENTS = [
  'Informatique',
  'Mathématiques',
  'Physique',
  'Chimie',
  'Biologie',
  'Génie Électrique',
  'Génie Mécanique',
  'Génie Civil',
  'Économie',
  'Gestion',
  'Droit',
  'Lettres et Sciences Humaines',
  'Langues',
  'Santé',
  'Agronomie',
  'Environnement',
  'Communication',
  'Arts et Culture'
];

export default function Courses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const data = await api.courses.getAll();
      setCourses(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      title: formData.get('title') as string,
      department: formData.get('department') as string,
      level: formData.get('level') as Level,
      semester: Number(formData.get('semester')),
      plannedHours: Number(formData.get('plannedHours')),
      credits: Number(formData.get('credits')),
    };

    try {
      if (editingCourse) {
        await api.courses.update(editingCourse.id, data);
        notify('Cours modifié avec succès', 'success');
      } else {
        await api.courses.create(data);
        notify('Cours créé avec succès', 'success');
      }
      fetchCourses();
      setIsModalOpen(false);
      setEditingCourse(null);
    } catch (error) {
      console.error(error);
      notify('Une erreur est survenue', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({ title: 'Supprimer ce cours', message: 'Cette action est irréversible. Voulez-vous continuer ?' });
    if (!ok) return;
    try {
      await api.courses.delete(id);
      fetchCourses();
      notify('Cours supprimé avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Une erreur est survenue lors de la suppression', 'error');
    }
  };

  const { paginatedItems: displayedCourses, Pagination } = usePagination(courses, 5);

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Catalogue des Cours</h1>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => exportCoursesToPDF(courses)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-red-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">PDF</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
          <button 
            onClick={() => exportCoursesToExcel(courses)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-emerald-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Excel</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
          <button 
            onClick={() => {
              setEditingCourse(null);
              setIsModalOpen(true);
            }}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Nouveau Cours</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-white/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayedCourses.map((course) => (
          <div key={course.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group relative flex flex-col">
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 bg-uvci-green/10 text-uvci-green rounded-2xl flex items-center justify-center border border-uvci-green/20">
                <Book className="w-6 h-6" />
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                 <button onClick={() => { setEditingCourse(course); setIsModalOpen(true); }} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-uvci-green transition-colors border border-transparent hover:border-slate-200"><Edit className="w-4 h-4" /></button>
                 <button onClick={() => handleDelete(course.id)} className="p-2 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition-colors border border-transparent hover:border-rose-100"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
            
            <h3 className="text-xl font-bold text-slate-900 mb-1 line-clamp-1">{course.title}</h3>
            <p className="text-xs font-medium text-slate-400 mb-4 uppercase tracking-wider">{course.department}</p>
            
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 mt-auto">
              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-tight">
                <GraduationCap className="w-4 h-4 text-indigo-500" />
                {course.level} • Semestre {course.semester}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-tight">
                <Clock className="w-4 h-4 text-amber-500" />
                {course.plannedHours}h Prévues
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-tight">
                <Hash className="w-4 h-4 text-emerald-500" />
                {course.credits} Crédits ECTS
              </div>
            </div>
          </div>
        ))}
      </div>
      {Pagination}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{editingCourse ? 'Modifier' : 'Nouveau'} Cours</h2>
                <p className="text-sm text-slate-500">Définissez les paramètres de l'UE.</p>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Intitulé du Cours</label>
                <input name="title" defaultValue={editingCourse?.title} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Département</label>
                <select name="department" defaultValue={editingCourse?.department} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none">
                  <option value="">Sélectionner un département</option>
                  {DEPARTMENTS.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Niveau</label>
                  <select name="level" defaultValue={editingCourse?.level} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none">
                    {['L1', 'L2', 'L3', 'M1', 'M2'].map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Semestre</label>
                  <input type="number" name="semester" defaultValue={editingCourse?.semester || 1} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Heures Prévues</label>
                  <input type="number" name="plannedHours" defaultValue={editingCourse?.plannedHours || 30} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Crédits</label>
                  <input type="number" name="credits" defaultValue={editingCourse?.credits || 5} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors">Annuler</button>
                <button type="submit" className="flex-1 py-3 px-4 bg-uvci-green text-white rounded-xl font-bold hover:bg-uvci-green/90 shadow-lg shadow-uvci-green/20">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
