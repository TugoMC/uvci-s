/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  CheckCircle, 
  XCircle, 
  Clock,
  History,
  ArrowUpRight,
  Edit,
  Trash2,
  Download,
  FileSpreadsheet
} from 'lucide-react';
import { exportActivitiesToPDF, exportActivitiesToExcel } from '../../lib/export';
import { api } from '../../lib/api';
import { Activity, Teacher, Course, Resource, ActivityStatus, ActivityValidationEntry, RESOURCE_TYPE_LABELS } from '../../types';
import { cn } from '../../lib/utils';
import { calculateHours } from '../../lib/calculations';
import { useAuth } from '../../context/AuthContext';
import { useToast, usePagination } from '../ui/ConfirmDialog';

export default function Activities() {
  const { profile } = useAuth();
  const isTeacher = profile?.role === 'teacher';
  const currentTeacherId = profile?.teacherId || '';
  const [activities, setActivities] = useState<Activity[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusModalAction, setStatusModalAction] = useState<ActivityStatus | null>(null);
  const [statusModalActivity, setStatusModalActivity] = useState<Activity | null>(null);
  const [statusModalReason, setStatusModalReason] = useState('');
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyModalActivity, setHistoryModalActivity] = useState<Activity | null>(null);
  const [historyModalEntries, setHistoryModalEntries] = useState<ActivityValidationEntry[]>([]);
  const [historyModalLoading, setHistoryModalLoading] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteModalActivity, setDeleteModalActivity] = useState<Activity | null>(null);
  const [formCourseId, setFormCourseId] = useState('');
  const [formResourceId, setFormResourceId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const { notify, Toast } = useToast();
  const canManageActivities = profile?.role === 'admin' || profile?.role === 'secretary';

  const filteredActivities = activities
    .filter((activity) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      getResourceTitle(activity.resourceId).toLowerCase().includes(q) ||
      getCourseTitle(activity.courseId).toLowerCase().includes(q) ||
      getTeacherName(activity.teacherId).toLowerCase().includes(q) ||
      activity.type.toLowerCase().includes(q) ||
      activity.status.toLowerCase().includes(q);
    const matchesCourse = !selectedCourseId || activity.courseId === selectedCourseId;
    const matchesTeacher = isTeacher
      ? !currentTeacherId || activity.teacherId === currentTeacherId
      : !selectedTeacherId || activity.teacherId === selectedTeacherId;
    const matchesStatus = !selectedStatus || activity.status === selectedStatus;
    const matchesType = !selectedType || activity.type === selectedType;

      return matchesSearch && matchesCourse && matchesTeacher && matchesStatus && matchesType;
    })
    .sort((a, b) => {
      const statusRank = (status: ActivityStatus) => (status === 'pending' ? 0 : status === 'rejected' ? 1 : 2);
      const rankDiff = statusRank(a.status) - statusRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

  const { paginatedItems: displayedActivities, Pagination } = usePagination(filteredActivities, 5);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [actData, tData, cData, rData] = await Promise.all([
          api.activities.getAll(),
          api.teachers.getAll(),
          api.courses.getAll(),
          api.resources.getAll()
        ]);
        
        // Backend already filters activities by teacherId for teachers
        setActivities(
          isTeacher && currentTeacherId
            ? actData.filter((activity: Activity) => activity.teacherId === currentTeacherId)
            : actData
        );
        setTeachers(tData);
        setCourses(cData);
        setResources(rData);
      } catch (error) {
        console.error(error);
      }
    };

    fetchAll();
  }, [profile, isTeacher, currentTeacherId]);

  function getTeacherName(id: string) {
    const t = teachers.find(t => t.id === id);
    return t ? `${t.firstName} ${t.lastName}` : 'Inconnu';
  }

  function getCourseTitle(id: string) {
    const c = courses.find(c => c.id === id);
    return c ? c.title : 'Cours Inconnu';
  }

  function getResourceTitle(id: string) {
    const r = resources.find(r => r.id === id);
    return r ? r.title : 'Ressource Inconnue';
  }

  function getResourcesForCourse(courseId: string) {
    if (!courseId) return [];
    return resources.filter((resource) => resource.courseId === courseId);
  }

  function formatDateLabel(value?: string | null) {
    if (!value) return 'Non renseignée';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('fr-FR');
  }

  function getStatusLabel(status: ActivityStatus) {
    switch (status) {
      case 'pending':
        return 'En attente';
      case 'validated':
        return 'Validée';
      case 'rejected':
        return 'Refusée';
      default:
        return status;
    }
  }

  const openCreateModal = () => {
    setEditingActivity(null);
    setFormCourseId('');
    setFormResourceId('');
    setIsModalOpen(true);
  };

  const openEditModal = (activity: Activity) => {
    setEditingActivity(activity);
    setFormCourseId(activity.courseId);
    setFormResourceId(activity.resourceId);
    setIsModalOpen(true);
  };

  const openHistoryModal = async (activity: Activity) => {
    setHistoryModalActivity(activity);
    setHistoryModalOpen(true);
    setHistoryModalLoading(true);
    try {
      const history = await api.activities.getHistory(activity.id);
      setHistoryModalEntries(history);
    } catch (error) {
      console.error(error);
      setHistoryModalEntries([]);
    } finally {
      setHistoryModalLoading(false);
    }
  };

  const closeHistoryModal = () => {
    setHistoryModalOpen(false);
    setHistoryModalActivity(null);
    setHistoryModalEntries([]);
    setHistoryModalLoading(false);
  };

  const openDeleteModal = (activity: Activity) => {
    setDeleteModalActivity(activity);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDeleteModalActivity(null);
  };

  const openStatusModal = (activity: Activity, status: ActivityStatus) => {
    setStatusModalActivity(activity);
    setStatusModalAction(status);
    setStatusModalReason(activity.rejectedReason || '');
    setStatusModalOpen(true);
  };

  const closeStatusModal = () => {
    setStatusModalOpen(false);
    setStatusModalActivity(null);
    setStatusModalAction(null);
    setStatusModalReason('');
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingActivity(null);
    setFormCourseId('');
    setFormResourceId('');
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCourseId('');
    setSelectedTeacherId('');
    setSelectedStatus('');
    setSelectedType('');
  };

  const handleStatusChange = async (id: string, status: string, reason?: string) => {
    await api.activities.updateStatus(id, status, reason);
    const updated = await api.activities.getAll();
    setActivities(updated);
  };

  const confirmStatusChange = async () => {
    if (!statusModalActivity || !statusModalAction) return;
    if (statusModalAction === 'rejected' && !statusModalReason.trim()) {
      notify('Veuillez préciser le motif du refus', 'error');
      return;
    }

    try {
      await handleStatusChange(
        statusModalActivity.id,
        statusModalAction,
        statusModalAction === 'rejected' ? statusModalReason.trim() : undefined
      );
      notify(
        statusModalAction === 'validated'
          ? 'Activité validée avec succès'
          : 'Activité refusée avec succès',
        'success'
      );
      closeStatusModal();
    } catch (error) {
      console.error(error);
      notify('Impossible de mettre à jour le statut', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteModalActivity) return;
    try {
      await api.activities.delete(deleteModalActivity.id);
      const updated = await api.activities.getAll();
      setActivities(updated);
      notify('Activité supprimée avec succès', 'success');
      closeDeleteModal();
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const activityType = formData.get('type') as any;
    const teacherId = formData.get('teacherId') as string;
    const resourceId = formResourceId;
    const courseId = formCourseId;
    const activityDate = formData.get('date') as string;
    
    const resource = resources.find(r => r.id === resourceId);
    if (!resource) {
      notify('Sélectionnez une ressource valide', 'error');
      return;
    }

    if (!courseId) {
      notify('Sélectionnez un cours valide', 'error');
      return;
    }

    if (resource.courseId !== courseId) {
      notify('La ressource choisie ne correspond pas au cours sélectionné', 'error');
      return;
    }

    const calculatedHours = calculateHours(activityType, resource.complexity, resource.type);

    const data = {
      teacherId,
      resourceId,
      courseId,
      type: activityType,
      complexity: resource.complexity,
      hours: calculatedHours,
      date: activityDate,
    };

    try {
      if (editingActivity) {
        await api.activities.update(editingActivity.id, data);
      } else {
        await api.activities.create(data);
      }
      const updated = await api.activities.getAll();
      setActivities(updated);
      closeModal();
      notify(editingActivity ? 'Activité modifiée avec succès' : 'Activité créée avec succès', 'success');
    } catch (error: any) {
      console.error(error);
      notify(error?.message || 'Une erreur est survenue lors de l\'enregistrement de l\'activité', 'error');
    }
  };

  const getStatusBadge = (status: ActivityStatus) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-600">En attente</span>;
      case 'validated':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-600">Validé</span>;
      case 'rejected':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-600">Rejeté</span>;
    }
  };

  return (
    <div className="space-y-6">
      {Toast}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Activités Pédagogiques</h1>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => exportActivitiesToPDF(activities)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-red-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">PDF</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
          <button 
            onClick={() => exportActivitiesToExcel(activities)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-emerald-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Excel</span>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </button>
           {canManageActivities && (
             <button 
               onClick={openCreateModal}
               className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
             >
              <div className="w-4 h-4 flex items-center justify-center">
                <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
              </div>
              <span className="font-semibold">Déclarer une activité</span>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-white/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 border border-amber-100">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">En attente</p>
            <h4 className="text-2xl font-bold text-slate-900">{activities.filter(a => a.status === 'pending').length}</h4>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 border border-emerald-100">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Validées</p>
            <h4 className="text-2xl font-bold text-slate-900">{activities.filter(a => a.status === 'validated').length}</h4>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-uvci-green/10 rounded-2xl flex items-center justify-center text-uvci-green border border-uvci-green/20">
            <History className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Cumul Heures</p>
            <h4 className="text-2xl font-bold text-slate-900">
              {activities.filter(a => a.status === 'validated').reduce((acc, curr) => acc + Number(curr.hours), 0).toFixed(1)}h
            </h4>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/30">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher une activité..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-uvci-green/10 focus:border-uvci-green transition-all shadow-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
            <span className="px-3 py-1 rounded-full bg-slate-100 font-medium">
              {filteredActivities.length} activité(s)
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="px-3 py-1 rounded-full bg-slate-100 font-medium text-slate-600 hover:bg-slate-200 transition-colors"
            >
              Réinitialiser
            </button>
          </div>
        </div>

        <div className="px-5 py-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 border-b border-slate-100">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cours</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Tous les cours</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>

              {!isTeacher && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Enseignant</label>
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
                  >
                    <option value="">Tous les enseignants</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.firstName} {teacher.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Statut</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="validated">Validée</option>
              <option value="rejected">Refusée</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Type</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Tous les types</option>
              <option value="creation">Création complète</option>
              <option value="update">Mise à jour / Révision</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-medium">
            <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Détails Activité</th>
                {!isTeacher && <th className="px-6 py-3">Enseignant</th>}
                <th className="px-6 py-3 text-center">Volume</th>
                <th className="px-6 py-3">Statut</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedActivities.length === 0 ? (
                <tr>
                  <td colSpan={isTeacher ? 4 : 5} className="px-6 py-16 text-center">
                    <div className="max-w-sm mx-auto">
                      <p className="text-base font-semibold text-slate-700">Aucune activité trouvée</p>
                      <p className="mt-2 text-sm text-slate-500">
                        Ajustez vos filtres ou votre recherche pour afficher des activités.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayedActivities.map((activity) => (
                <tr key={activity.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center text-slate-400 group-hover:bg-uvci-green/10 group-hover:text-uvci-green transition-colors border border-slate-100 group-hover:border-uvci-green/20">
                        {activity.type === 'creation' ? <Plus className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 leading-tight">{getResourceTitle(activity.resourceId)}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">{getCourseTitle(activity.courseId)}</p>
                        <p className="text-[11px] text-slate-500 mt-2">
                          Déroulée le {formatDateLabel(activity.date)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Créé le {formatDateLabel(activity.createdAt)}
                        </p>
                        {activity.status === 'validated' && activity.validatedAt && (
                          <p className="text-[11px] text-emerald-600 font-medium">
                            Validée le {formatDateLabel(activity.validatedAt)}
                          </p>
                        )}
                        {activity.status === 'rejected' && activity.rejectedReason && (
                          <p className="text-[11px] text-rose-600 font-medium">
                            Motif: {activity.rejectedReason}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  {!isTeacher && (
                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-700 font-bold">{getTeacherName(activity.teacherId)}</p>
                    </td>
                  )}
                  <td className="px-6 py-4 text-center">
                    <div className="inline-flex flex-col items-center">
                      <span className="text-lg font-black text-uvci-green leading-tight">{activity.hours}h</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">
                        {activity.complexity}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {getStatusBadge(activity.status)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                       {activity.status === 'pending' && canManageActivities && (
                        <>
                          <button
                            onClick={() => openStatusModal(activity, 'validated')}
                            className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors border border-transparent hover:border-emerald-100"
                            title="Valider"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openStatusModal(activity, 'rejected')}
                            className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                            title="Rejeter"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(activity)}
                            className="p-1.5 text-slate-300 hover:text-slate-500 hover:bg-slate-50 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal(activity)}
                            className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {activity.status === 'rejected' && canManageActivities && (
                        <button
                          onClick={() => openEditModal(activity)}
                          className="p-1.5 text-slate-300 hover:text-slate-500 hover:bg-slate-50 rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      )}
                      {activity.status === 'rejected' && profile?.role === 'admin' && (
                        <button
                          onClick={() => openDeleteModal(activity)}
                          className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => openHistoryModal(activity)}
                        className="p-1.5 hover:bg-slate-50 text-slate-500 rounded-lg transition-colors border border-transparent hover:border-slate-200"
                        title="Historique"
                      >
                        <History className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {Pagination}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {editingActivity ? 'Modifier une activité' : 'Déclarer une Activité'}
                </h2>
                <p className="text-sm text-slate-500">
                  {editingActivity ? 'Corrigez les informations de cette activité.' : 'Enregistrez une nouvelle action pédagogique.'}
                </p>
              </div>
              <button 
                onClick={closeModal} 
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Enseignant</label>
                  <select name="teacherId" defaultValue={editingActivity?.teacherId || ''} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none shadow-sm">
                    <option value="">Sélectionnez un enseignant</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cours</label>
                  <select
                    name="courseId"
                    value={formCourseId}
                    onChange={(e) => {
                      setFormCourseId(e.target.value);
                      setFormResourceId('');
                    }}
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none shadow-sm"
                  >
                    <option value="">Sélectionnez un cours</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Ressource associée</label>
                  <select
                    name="resourceId"
                    value={formResourceId}
                    onChange={(e) => setFormResourceId(e.target.value)}
                    required
                    disabled={!formCourseId}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none shadow-sm disabled:opacity-60"
                  >
                    <option value="">
                      {formCourseId ? 'Sélectionnez la ressource' : 'Choisissez d’abord un cours'}
                    </option>
                    {getResourcesForCourse(formCourseId).map((resource) => (
                      <option key={resource.id} value={resource.id}>
                        [{RESOURCE_TYPE_LABELS[resource.type]}] {resource.title}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 font-medium italic">
                    La liste des ressources dépend du cours sélectionné.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Date de déroulement</label>
                  <input
                    type="date"
                    name="date"
                    defaultValue={editingActivity?.date || new Date().toISOString().split('T')[0]}
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all shadow-sm"
                  />
                  <p className="text-[10px] text-slate-400 font-medium italic">
                    Cette date correspond au moment où l’activité a réellement eu lieu.
                  </p>
                </div>
              </div>

              <div className="space-y-2 md:w-1/2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Type d'Action</label>
                <select name="type" defaultValue={editingActivity?.type || 'creation'} required className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none shadow-sm">
                  <option value="creation">Création complète</option>
                  <option value="update">Mise à jour / Révision</option>
                </select>
              </div>

              <div className="bg-uvci-green/5 p-4 rounded-2xl border border-uvci-green/20 flex items-start gap-3">
                <ArrowUpRight className="w-4 h-4 text-uvci-green mt-0.5" />
                <p className="text-xs text-uvci-green/80 font-medium leading-relaxed">
                  Le calcul des heures sera effectué automatiquement en croisant le type d'action, la complexité et le type de ressource numérique.
                </p>
              </div>

              <div className="flex gap-4 pt-4">
                <button type="button" onClick={closeModal} className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">Annuler</button>
                <button type="submit" className="flex-1 py-3 px-4 bg-uvci-green text-white rounded-xl font-bold hover:bg-uvci-green/90 shadow-lg shadow-uvci-green/20">
                  {editingActivity ? 'Enregistrer' : 'Soumettre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historyModalOpen && historyModalActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Historique de validation</h2>
                <p className="text-sm text-slate-500">
                  {getResourceTitle(historyModalActivity.resourceId)} · {getTeacherName(historyModalActivity.teacherId)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeHistoryModal}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8">
              {historyModalLoading ? (
                <p className="text-sm text-slate-500">Chargement de l’historique...</p>
              ) : historyModalEntries.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun changement de statut enregistré pour cette activité.</p>
              ) : (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {historyModalEntries.map((entry) => (
                    <div key={entry.id} className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-800">
                          {entry.previousStatus
                            ? `${getStatusLabel(entry.previousStatus)} → ${getStatusLabel(entry.newStatus)}`
                            : `Création : ${getStatusLabel(entry.newStatus)}`}
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          {formatDateLabel(entry.changedAt)}
                        </p>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                        {entry.changedByName && <span className="px-2 py-1 rounded-full bg-white border border-slate-200">Par: {entry.changedByName}</span>}
                        {entry.reason && <span className="px-2 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-100">Motif: {entry.reason}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteModalOpen && deleteModalActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Supprimer l’activité</h2>
                <p className="text-sm text-slate-500">
                  Vérifiez bien les informations avant de confirmer la suppression.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest text-rose-500">Activité concernée</p>
                <p className="font-semibold text-slate-900">{getResourceTitle(deleteModalActivity.resourceId)}</p>
                <p className="text-sm text-slate-600">{getCourseTitle(deleteModalActivity.courseId)}</p>
                <p className="text-sm text-slate-500">{getTeacherName(deleteModalActivity.teacherId)}</p>
                <p className="text-xs text-slate-500 pt-2">
                  Statut actuel : <span className="font-semibold">{getStatusLabel(deleteModalActivity.status)}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-sm text-amber-900 font-medium leading-relaxed">
                  Cette suppression est définitive. L’activité sera retirée du tableau et de l’historique.
                </p>
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="flex-1 py-3 px-4 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-600/20"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {statusModalOpen && statusModalActivity && statusModalAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {statusModalAction === 'validated' ? 'Valider l’activité' : 'Refuser l’activité'}
                </h2>
                <p className="text-sm text-slate-500">
                  Vérifiez bien l’action avant de confirmer.
                </p>
              </div>
              <button
                type="button"
                onClick={closeStatusModal}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Activité concernée</p>
                <p className="font-semibold text-slate-900">{getResourceTitle(statusModalActivity.resourceId)}</p>
                <p className="text-sm text-slate-600">{getCourseTitle(statusModalActivity.courseId)}</p>
                <p className="text-sm text-slate-500">{getTeacherName(statusModalActivity.teacherId)}</p>
              </div>

              {statusModalAction === 'rejected' && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Motif du refus</label>
                  <textarea
                    value={statusModalReason}
                    onChange={(e) => setStatusModalReason(e.target.value)}
                    rows={4}
                    required
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all shadow-sm resize-none"
                    placeholder="Expliquez pourquoi l'activité est refusée..."
                  />
                </div>
              )}

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={closeStatusModal}
                  className="flex-1 py-3 px-4 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmStatusChange}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-white shadow-lg ${
                    statusModalAction === 'validated'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                  }`}
                >
                  Confirmer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
