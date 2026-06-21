/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  User,
  Mail,
  Phone,
  Award,
  Edit,
  Trash2,
  X,
  Download,
  FileSpreadsheet,
  Eye
} from 'lucide-react';
import { api } from '../../lib/api';
import { Department, Teacher } from '../../types';
import { cn } from '../../lib/utils';
import { exportTeachersToPDF, exportTeachersToExcel, exportActivitiesToPDF, exportActivitiesToExcel } from '../../lib/export';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';
import { DEFAULT_DEPARTMENTS } from '../../lib/defaultDepartments';

export default function Teachers() {
  const { profile } = useAuth();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);
  const [teacherActivities, setTeacherActivities] = useState<any[]>([]);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    fetchTeachers();
    fetchDepartments();
  }, []);

  const fetchTeachers = async () => {
    try {
      const data = await api.teachers.getAll();
      setTeachers(data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDepartments = async () => {
    try {
      const data = await api.departments.getAll();
      setDepartments(data);
    } catch (error) {
      console.error(error);
      setDepartments(
        DEFAULT_DEPARTMENTS.map((name, index) => ({
          id: `fallback-${index}`,
          name,
        }))
      );
    }
  };

  const filteredTeachers = teachers.filter(t =>
    `${t.firstName} ${t.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (t.department || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (t.grade || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const { paginatedItems: displayedTeachers, Pagination } = usePagination(filteredTeachers, 5);

  const fetchTeacherActivities = async (teacherId: string) => {
    try {
      const data = await api.activities.getAll();
      const teacherActivities = data.filter((a: any) => a.teacherId === teacherId);
      setTeacherActivities(teacherActivities);
    } catch (error) {
      console.error(error);
    }
  };

  const handleViewProfile = (teacher: Teacher) => {
    setViewingTeacher(teacher);
    fetchTeacherActivities(teacher.id);
    setIsProfileModalOpen(true);
  };

  const handleDownloadPDF = () => {
    if (teacherActivities.length === 0) {
      notify('Aucune activité Ã  exporter', 'info');
      return;
    }
    exportActivitiesToPDF(teacherActivities);
  };

  const handleDownloadExcel = () => {
    if (teacherActivities.length === 0) {
      notify('Aucune activité Ã  exporter', 'info');
      return;
    }
    exportActivitiesToExcel(teacherActivities);
  };

  const totalHours = teacherActivities.reduce((sum: number, a: any) => sum + (Number(a.hours) || 0), 0);
  const departmentOptions = departments.length > 0 ? departments : DEFAULT_DEPARTMENTS.map((name, index) => ({ id: `fallback-${index}`, name }));
  const selectedDepartment = editingTeacher?.department && !departmentOptions.some((department) => department.name === editingTeacher.department)
    ? [{ id: 'current', name: editingTeacher.department }, ...departmentOptions]
    : departmentOptions;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      firstName: formData.get('firstName') as string,
      lastName: formData.get('lastName') as string,
      grade: formData.get('grade') as string,
      department: formData.get('department') as string,
      email: formData.get('email') as string,
      phone: formData.get('phone') as string,
      status: formData.get('status') as any,
      hourlyRate: Number(formData.get('hourlyRate')),
    };


    try {
      if (editingTeacher) {
        await api.teachers.update(editingTeacher.id, data); 
        notify('Enseignant modifié avec succÃ¨s', 'success');
      } else {
        await api.teachers.create(data);
        notify('Enseignant ajouté avec succÃ¨s', 'success');
      }
      fetchTeachers();
      setIsModalOpen(false);
      setEditingTeacher(null);
    } catch (error) {
      notify('Une erreur est survenue lors de l\'enregistrement', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({ title: 'Supprimer cet enseignant', message: 'Cette action est irréversible. Voulez-vous continuer ?' });
    if (!ok) return;
    try {
      await api.teachers.delete(id);
      fetchTeachers();
      notify('Enseignant supprimé avec succÃ¨s', 'success');
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const isSecretaryOrViewer = profile?.role === 'secretary' || (profile?.role as string) === 'viewer';

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Gestion des Enseignants</h1>
        </div>
        <div className="flex gap-3">
          <>
            <button 
              onClick={() => exportTeachersToPDF(teachers)}
              className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-red-200/50"
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
              </div>
              <span className="font-semibold">PDF</span>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
            <button 
              onClick={() => exportTeachersToExcel(teachers)}
              className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-emerald-200/50"
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
              </div>
              <span className="font-semibold">Excel</span>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
          </>
          <button 
            onClick={() => {
              setEditingTeacher(null);
              setIsModalOpen(true);
            }}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Ajouter</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-white/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/30">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher un enseignant..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-uvci-green/10 focus:border-uvci-green transition-all shadow-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Enseignant</th>
                <th className="px-6 py-3">Grade</th>
                <th className="px-6 py-3">Département</th>
                <th className="px-6 py-3">Statut</th>
                <th className="px-6 py-3">Contact</th>
                <th className="px-6 py-3">Taux Horaire</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedTeachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-uvci-green/10 text-uvci-green rounded-full flex items-center justify-center font-bold border border-uvci-green/20">
                        {teacher.firstName[0]}{teacher.lastName[0]}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 leading-tight">{teacher.firstName} {teacher.lastName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-slate-700">
                      {teacher.grade === 'assistant' ? 'Assistant' : teacher.grade === 'maitre_assistant' ? 'Maître-Assistant' : 'Professeur'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-medium text-slate-700">{teacher.department || 'Non renseigné'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2 py-1 rounded-full text-[10px] font-bold uppercase",
                      teacher.status === 'permanent' ? "bg-indigo-50 text-indigo-600" : "bg-amber-50 text-amber-600"
                    )}>
                      {teacher.status === 'permanent' ? 'Permanent' : 'Vacataire'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-600 font-medium">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {teacher.email}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-600 font-medium">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {teacher.phone}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900 text-sm">{teacher.hourlyRate.toLocaleString()} FCFA</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">par heure</p>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleViewProfile(teacher)}
                        className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                        title="Voir profil et récapitulatif"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingTeacher(teacher);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 hover:bg-uvci-green/10 text-uvci-green rounded-lg transition-colors border border-transparent hover:border-uvci-green/20"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(teacher.id)}
                        className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-transparent hover:border-rose-100"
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
                <h2 className="text-xl font-bold text-slate-800">{editingTeacher ? 'Modifier' : 'Ajouter'} un Enseignant</h2>
                <p className="text-sm text-slate-500">Remplissez les informations ci-dessous.</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Prénom</label>
                  <input name="firstName" defaultValue={editingTeacher?.firstName} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Nom</label>
                  <input name="lastName" defaultValue={editingTeacher?.lastName} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Grade</label>
                  <select name="grade" defaultValue={editingTeacher?.grade || 'assistant'} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none">
                    <option value="assistant">Assistant</option>
                    <option value="maitre_assistant">Maître-Assistant</option>
                    <option value="professeur">Professeur</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Département</label>
                  <select name="department" defaultValue={editingTeacher?.department || departmentOptions[0]?.name || ''} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none">
                    <option value="" disabled>Sélectionner un département</option>
                    {selectedDepartment.map((department) => (
                      <option key={department.id} value={department.name}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Email Académique</label>
                <input type="email" name="email" defaultValue={editingTeacher?.email} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Téléphone</label>
                  <input name="phone" defaultValue={editingTeacher?.phone} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Statut</label>
                  <select name="status" defaultValue={editingTeacher?.status || 'permanent'} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none">
                    <option value="permanent">Permanent</option>
                    <option value="vacataire">Vacataire</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Taux Horaire (FCFA)</label>
                <input type="number" name="hourlyRate" defaultValue={editingTeacher?.hourlyRate || 5000} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all" />
              </div>

              <div className="flex gap-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Annuler
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 px-4 bg-uvci-green text-white rounded-xl font-bold hover:bg-uvci-green/90 transition-all shadow-lg shadow-uvci-green/20"
                >
                  {editingTeacher ? 'Enregistrer' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Profile Modal */}
      <AnimatePresence>
        {isProfileModalOpen && viewingTeacher && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
                <h2 className="text-xl font-bold text-slate-900">Profil de l'enseignant</h2>
                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                {/* Teacher Info */}
                <div className="bg-gradient-to-r from-purple-600 to-blue-500 p-6 rounded-xl text-white">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-2xl border-4 border-white/30">
                      {viewingTeacher.firstName[0]}{viewingTeacher.lastName[0]}
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold">{viewingTeacher.firstName} {viewingTeacher.lastName}</h3>
                      <p className="text-white/80">{viewingTeacher.email}</p>
                      <p className="text-white/80">{viewingTeacher.department || 'Département non renseigné'}</p>
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase border mt-2 bg-white/20">
                        {viewingTeacher.status === 'permanent' ? 'Permanent' : 'Vacataire'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Teacher Details */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Phone className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Téléphone</p>
                      <p className="font-medium text-slate-900">{viewingTeacher.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Award className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Taux horaire</p>
                      <p className="font-medium text-slate-900">{viewingTeacher.hourlyRate.toLocaleString()} FCFA/h</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <User className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Grade</p>
                      <p className="font-medium text-slate-900">
                        {viewingTeacher.grade === 'assistant' ? 'Assistant' : viewingTeacher.grade === 'maitre_assistant' ? 'Maître-Assistant' : 'Professeur'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                    <Mail className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-500">Département</p>
                      <p className="font-medium text-slate-900">{viewingTeacher.department || 'Non renseigné'}</p>
                    </div>
                  </div>
                </div>

                {/* Teaching Summary */}
                <div className="bg-slate-50 rounded-xl p-6">
                  <h4 className="text-lg font-bold text-slate-900 mb-4">Récapitulatif d'enseignement</h4>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="text-center p-4 bg-white rounded-lg">
                      <p className="text-3xl font-bold text-purple-600">{totalHours}</p>
                      <p className="text-sm text-slate-600 mt-1">Heures totales</p>
                    </div>
                    <div className="text-center p-4 bg-white rounded-lg">
                      <p className="text-3xl font-bold text-slate-900">{teacherActivities.length}</p>
                      <p className="text-sm text-slate-600 mt-1">Activités</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <>
                      <button
                        onClick={handleDownloadPDF}
                        className="flex-1 px-4 py-2 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 transition-all font-medium flex items-center justify-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        Exporter PDF
                      </button>
                      <button
                        onClick={handleDownloadExcel}
                        className="flex-1 px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-lg hover:from-emerald-600 hover:to-green-700 transition-all font-medium flex items-center justify-center gap-2"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Exporter Excel
                      </button>
                    </>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
