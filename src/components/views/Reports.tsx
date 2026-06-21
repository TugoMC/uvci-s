/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Clock,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Search,
  TrendingUp,
  User,
  Users,
  CheckCircle,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Activity, Course, Resource, Teacher } from '../../types';
import { exportTeacherReportToExcel, exportTeacherReportToPDF } from '../../lib/export';
import { useToast } from '../ui/ConfirmDialog';

type ReportTab = 'individual' | 'summary';

type TeacherSummary = {
  teacher: Teacher;
  validatedActivities: Activity[];
  pendingActivities: Activity[];
  rejectedActivities: Activity[];
  courses: Course[];
  resources: Resource[];
  validatedHours: number;
  pendingHours: number;
  rejectedHours: number;
  grossAmount: number;
};

function translateTeacherStatus(status: string) {
  switch (status) {
    case 'permanent':
      return 'Permanent';
    case 'vacataire':
      return 'Vacataire';
    default:
      return status;
  }
}

function formatNumber(value: number) {
  return value.toLocaleString('fr-FR');
}

function activityPaymentPayload(summary: TeacherSummary | null) {
  if (!summary) return null;

  return {
    teacher: summary.teacher,
    courses: summary.courses,
    activities: summary.validatedActivities,
    resources: summary.resources,
    totalHours: summary.validatedHours,
    grossAmount: summary.grossAmount,
  };
}

export default function Reports() {
  const { profile } = useAuth();
  const { notify, Toast } = useToast();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [summaries, setSummaries] = useState<TeacherSummary[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [activeTab, setActiveTab] = useState<ReportTab>('individual');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [teachersData, coursesData, activitiesData, resourcesData] = await Promise.all([
          api.teachers.getAll(),
          api.courses.getAll(),
          api.activities.getAll(),
          api.resources.getAll(),
        ]);

        const teacherSummaries: TeacherSummary[] = (teachersData as Teacher[]).map((teacher) => {
          const teacherActivities = (activitiesData as Activity[]).filter((activity) => activity.teacherId === teacher.id);
          const validatedActivities = teacherActivities.filter((activity) => activity.status === 'validated');
          const pendingActivities = teacherActivities.filter((activity) => activity.status === 'pending');
          const rejectedActivities = teacherActivities.filter((activity) => activity.status === 'rejected');

          const validatedHours = validatedActivities.reduce((acc, activity) => acc + Number(activity.hours || 0), 0);
          const pendingHours = pendingActivities.reduce((acc, activity) => acc + Number(activity.hours || 0), 0);
          const rejectedHours = rejectedActivities.reduce((acc, activity) => acc + Number(activity.hours || 0), 0);

          const courses = (coursesData as Course[]).filter((course) =>
            teacherActivities.some((activity) => activity.courseId === course.id)
          );
          const resources = (resourcesData as Resource[]).filter((resource) =>
            teacherActivities.some((activity) => activity.resourceId === resource.id)
          );

          return {
            teacher,
            validatedActivities,
            pendingActivities,
            rejectedActivities,
            courses,
            resources,
            validatedHours,
            pendingHours,
            rejectedHours,
            grossAmount: validatedHours * teacher.hourlyRate,
          };
        });

        setTeachers(teachersData as Teacher[]);
        setSummaries(teacherSummaries);

        if (profile?.role === 'teacher' && profile.teacherId) {
          setSelectedTeacherId(profile.teacherId);
          setActiveTab('individual');
        } else if (!selectedTeacherId && teacherSummaries.length > 0) {
          setSelectedTeacherId(teacherSummaries[0].teacher.id);
        }
      } catch (error) {
        console.error('Error fetching reports data:', error);
        notify('Impossible de charger les rapports', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadData();
    // We intentionally do not depend on selectedTeacherId to avoid reloading the dataset on selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const selectedSummary = useMemo(
    () => summaries.find((summary) => summary.teacher.id === selectedTeacherId) || null,
    [summaries, selectedTeacherId]
  );

  const totalValidatedHours = summaries.reduce((acc, summary) => acc + summary.validatedHours, 0);
  const totalPendingHours = summaries.reduce((acc, summary) => acc + summary.pendingHours, 0);
  const totalRejectedHours = summaries.reduce((acc, summary) => acc + summary.rejectedHours, 0);
  const totalGrossAmount = summaries.reduce((acc, summary) => acc + summary.grossAmount, 0);

  const exportTarget = activityPaymentPayload(selectedSummary || summaries[0] || null);
  const exportTargets = summaries.map(activityPaymentPayload).filter(Boolean);

  const handleExportPDF = () => {
    if (!exportTarget) {
      notify('Aucune donnée disponible pour l’export', 'info');
      return;
    }

    exportTeacherReportToPDF(exportTarget, exportTargets, totalGrossAmount);
  };

  const handleExportExcel = () => {
    if (!exportTarget) {
      notify('Aucune donnée disponible pour l’export', 'info');
      return;
    }

    exportTeacherReportToExcel(exportTarget, exportTargets, totalGrossAmount);
  };

  const resetSelection = () => {
    if (profile?.role !== 'teacher') {
      setSelectedTeacherId('');
    }
  };

  const handleTeacherChange = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    setActiveTab('individual');
  };

  return (
    <div className="space-y-8">
      {Toast}

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        <div className="space-y-3">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">États récapitulatifs et paiements</h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleExportPDF}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-red-200/50"
          >
            <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            <span className="font-semibold">PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-emerald-200/50"
          >
            <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            <span className="font-semibold">Excel</span>
          </button>
        </div>
      </div>

      

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Enseignants</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{teachers.length}</h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-uvci-green/10 text-uvci-green flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Heures validées</p>
              <h3 className="text-2xl font-black text-emerald-600 mt-1">{totalValidatedHours.toFixed(1)}h</h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Heures en attente</p>
              <h3 className="text-2xl font-black text-amber-600 mt-1">{totalPendingHours.toFixed(1)}h</h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Montant brut</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{formatNumber(totalGrossAmount)} FCFA</h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-uvci-purple/10 text-uvci-purple flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('individual')}
            className={`px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'individual'
                ? 'bg-uvci-green text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            État individuel
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'summary'
                ? 'bg-uvci-green text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Synthèse par enseignant
          </button>
        </div>
      </div>

      {activeTab === 'individual' ? (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex items-center gap-3">
                <Filter className="w-5 h-5 text-slate-400" />
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Sélection d’un enseignant</h3>
                  <p className="text-sm text-slate-500">Choisissez un enseignant pour afficher son état de paiement.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:items-center w-full lg:w-auto">
                <div className="relative min-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => handleTeacherChange(e.target.value)}
                    disabled={profile?.role === 'teacher'}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-uvci-green outline-none transition-all disabled:opacity-70"
                  >
                    <option value="">Vue globale</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.firstName} {teacher.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={resetSelection}
                  className="px-4 py-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors font-medium"
                >
                  Réinitialiser
                </button>
              </div>
            </div>
          </div>

          {selectedSummary ? (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-3xl shadow-2xl p-8 text-white overflow-hidden relative">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,197,94,0.15),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.15),transparent_35%)]" />
                <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                  <div>
                    <p className="text-xs uppercase tracking-[0.35em] text-white/50 font-bold">État individuel</p>
                    <h2 className="text-3xl font-black mt-2">
                      {selectedSummary.teacher.firstName} {selectedSummary.teacher.lastName}
                    </h2>
                    <p className="text-white/70 mt-2">{selectedSummary.teacher.email}</p>
                    <p className="text-white/70">{selectedSummary.teacher.phone}</p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto">
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/10">
                      <p className="text-[10px] uppercase tracking-widest text-white/60 font-bold">Validées</p>
                      <p className="text-2xl font-black mt-1">{selectedSummary.validatedHours.toFixed(1)}h</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/10">
                      <p className="text-[10px] uppercase tracking-widest text-white/60 font-bold">En attente</p>
                      <p className="text-2xl font-black mt-1">{selectedSummary.pendingHours.toFixed(1)}h</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/10">
                      <p className="text-[10px] uppercase tracking-widest text-white/60 font-bold">Rejetées</p>
                      <p className="text-2xl font-black mt-1">{selectedSummary.rejectedHours.toFixed(1)}h</p>
                    </div>
                    <div className="bg-emerald-500/20 backdrop-blur rounded-2xl p-4 border border-emerald-400/20">
                      <p className="text-[10px] uppercase tracking-widest text-emerald-100 font-bold">Montant brut</p>
                      <p className="text-2xl font-black mt-1">{formatNumber(selectedSummary.grossAmount)} FCFA</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 xl:col-span-1">
                  <div className="flex items-center gap-3 mb-4">
                    <User className="w-5 h-5 text-uvci-green" />
                    <h3 className="font-bold text-lg text-slate-900">Informations</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl">
                      <span className="text-sm text-slate-500">Statut</span>
                      <span className="font-semibold text-slate-900">{translateTeacherStatus(selectedSummary.teacher.status)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl">
                      <span className="text-sm text-slate-500">Taux horaire</span>
                      <span className="font-semibold text-slate-900">{formatNumber(selectedSummary.teacher.hourlyRate)} FCFA/h</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl">
                      <span className="text-sm text-slate-500">Cours liés</span>
                      <span className="font-semibold text-slate-900">{selectedSummary.courses.length}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl">
                      <span className="text-sm text-slate-500">Ressources liées</span>
                      <span className="font-semibold text-slate-900">{selectedSummary.resources.length}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 xl:col-span-2">
                  <div className="flex items-center gap-3 mb-4">
                    <Clock className="w-5 h-5 text-uvci-green" />
                    <h3 className="font-bold text-lg text-slate-900">Activités validées prises en compte</h3>
                  </div>

                  {selectedSummary.validatedActivities.length === 0 ? (
                    <div className="text-center py-10 text-slate-500">
                      <AlertCircle className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                      <p className="font-medium">Aucune activité validée</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedSummary.validatedActivities.map((activity) => {
                        const course = selectedSummary.courses.find((item) => item.id === activity.courseId);
                        const resource = selectedSummary.resources.find((item) => item.id === activity.resourceId);

                        return (
                          <div key={activity.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                              <div>
                                <h4 className="font-bold text-slate-800">{resource?.title || 'Ressource inconnue'}</h4>
                                <p className="text-sm text-slate-600 mt-1">
                                  <span className="font-medium">Cours:</span> {course?.title || 'Cours inconnu'}
                                </p>
                                <p className="text-sm text-slate-600">
                                  <span className="font-medium">Type:</span> {activity.type}
                                </p>
                                <p className="text-sm text-slate-600">
                                  <span className="font-medium">Complexité:</span> {activity.complexity}
                                </p>
                                <p className="text-sm text-slate-600">
                                  <span className="font-medium">Date:</span> {new Date(activity.date).toLocaleDateString('fr-FR')}
                                </p>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-slate-500">Heures</div>
                                <div className="text-2xl font-bold text-emerald-600">{Number(activity.hours).toFixed(1)}h</div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUp className="w-5 h-5 text-uvci-green" />
                <h3 className="font-bold text-lg text-slate-900">Vue globale des paiements</h3>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Heures validées</p>
                  <p className="text-2xl font-black text-emerald-600 mt-1">{totalValidatedHours.toFixed(1)}h</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Heures en attente</p>
                  <p className="text-2xl font-black text-amber-600 mt-1">{totalPendingHours.toFixed(1)}h</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Heures rejetées</p>
                  <p className="text-2xl font-black text-rose-600 mt-1">{totalRejectedHours.toFixed(1)}h</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-slate-400" />
              <div>
                <h3 className="font-bold text-lg text-slate-900">Synthèse par enseignant</h3>
                <p className="text-sm text-slate-500">Comparaison des heures validées et des montants à payer.</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-sm font-medium">
              {summaries.length} enseignant(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3">Enseignant</th>
                  <th className="px-6 py-3">Statut</th>
                  <th className="px-6 py-3 text-center">Validées</th>
                  <th className="px-6 py-3 text-center">En attente</th>
                  <th className="px-6 py-3 text-center">Rejetées</th>
                  <th className="px-6 py-3 text-right">Montant brut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <p className="text-base font-semibold text-slate-700">Aucun enseignant trouvé</p>
                      <p className="mt-2 text-sm text-slate-500">
                        Ajoutez des enseignants et des activités validées pour générer les états.
                      </p>
                    </td>
                  </tr>
                ) : (
                  summaries.map((summary) => (
                    <tr key={summary.teacher.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-uvci-green/10 text-uvci-green flex items-center justify-center font-bold">
                            {summary.teacher.firstName.slice(0, 1)}
                            {summary.teacher.lastName.slice(0, 1)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {summary.teacher.firstName} {summary.teacher.lastName}
                            </p>
                            <p className="text-xs text-slate-500">{summary.teacher.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-600">
                          {translateTeacherStatus(summary.teacher.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="font-bold text-emerald-600">{summary.validatedHours.toFixed(1)}h</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="font-bold text-amber-600">{summary.pendingHours.toFixed(1)}h</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="font-bold text-rose-600">{summary.rejectedHours.toFixed(1)}h</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="font-black text-slate-900">{formatNumber(summary.grossAmount)} FCFA</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {loading && (
        <div className="text-center py-8">
          <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-slate-600 mt-4">Chargement des rapports...</p>
        </div>
      )}
    </div>
  );
}
