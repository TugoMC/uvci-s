/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Layers, FileStack, Activity, AlertCircle, CheckCircle, Clock, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Course, Resource, Sequence, Activity as ActivityType } from '../../types';

function formatHours(value: number) {
  return `${value.toFixed(1)}h`;
}

function formatDate(value?: string | null) {
  if (!value) return 'Non renseignée';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('fr-FR');
}

export default function TeacherSpace() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [activities, setActivities] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'courses' | 'sequences' | 'resources' | 'activities'>('courses');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [courseData, sequenceData, resourceData, activityData] = await Promise.all([
          api.courses.getAll(),
          api.sequences.getAll(),
          api.resources.getAll(),
          api.activities.getAll(),
        ]);

        const teacherId = profile?.teacherId || '';
        const teacherActivities = (activityData as ActivityType[]).filter((activity) => activity.teacherId === teacherId);
        const teacherCourseIds = new Set<string>(teacherActivities.map((activity) => activity.courseId));
        const teacherResourceIds = new Set<string>(teacherActivities.map((activity) => activity.resourceId));

        const teacherResources = (resourceData as Resource[]).filter((resource) => teacherResourceIds.has(resource.id) || teacherCourseIds.has(resource.courseId));
        const teacherSequences = (sequenceData as Sequence[]).filter((sequence) => teacherResources.some((resource) => resource.sequenceId === sequence.id) || teacherCourseIds.has(sequence.courseId));
        const teacherCourses = (courseData as Course[]).filter((course) => teacherCourseIds.has(course.id) || teacherResources.some((resource) => resource.courseId === course.id) || teacherSequences.some((sequence) => sequence.courseId === course.id));

        setCourses(teacherCourses);
        setSequences(teacherSequences);
        setResources(teacherResources);
        setActivities(teacherActivities);
      } catch (error) {
        console.error('Erreur chargement espace enseignant:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [profile]);

  const filteredCourses = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return courses.filter((course) =>
      !q ||
      course.title.toLowerCase().includes(q) ||
      course.department.toLowerCase().includes(q) ||
      course.level.toLowerCase().includes(q)
    );
  }, [courses, searchTerm]);

  const filteredSequences = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return sequences.filter((sequence) =>
      !q ||
      sequence.title.toLowerCase().includes(q) ||
      (sequence.description || '').toLowerCase().includes(q) ||
      (sequence.courseTitle || '').toLowerCase().includes(q)
    );
  }, [sequences, searchTerm]);

  const filteredResources = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return resources.filter((resource) =>
      !q ||
      resource.title.toLowerCase().includes(q) ||
      resource.type.toLowerCase().includes(q) ||
      resource.complexity.toLowerCase().includes(q)
    );
  }, [resources, searchTerm]);

  const filteredActivities = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return activities.filter((activity) =>
      !q ||
      activity.type.toLowerCase().includes(q) ||
      activity.status.toLowerCase().includes(q) ||
      activity.date.toLowerCase().includes(q)
    );
  }, [activities, searchTerm]);

  const validatedHours = activities
    .filter((activity) => activity.status === 'validated')
    .reduce((sum, activity) => sum + Number(activity.hours || 0), 0);

  const pendingHours = activities
    .filter((activity) => activity.status === 'pending')
    .reduce((sum, activity) => sum + Number(activity.hours || 0), 0);

  const rejectedHours = activities
    .filter((activity) => activity.status === 'rejected')
    .reduce((sum, activity) => sum + Number(activity.hours || 0), 0);

  const renderActivityBadge = (status: ActivityType['status']) => {
    switch (status) {
      case 'validated':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-600">Validée</span>;
      case 'pending':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-600">En attente</span>;
      case 'rejected':
        return <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-600">Rejetée</span>;
      default:
        return null;
    }
  };

  const tabs = [
    { id: 'courses' as const, label: 'Cours', icon: BookMarked, count: courses.length },
    { id: 'sequences' as const, label: 'Séquences', icon: Layers, count: sequences.length },
    { id: 'resources' as const, label: 'Ressources', icon: FileStack, count: resources.length },
    { id: 'activities' as const, label: 'Activités', icon: Activity, count: activities.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-uvci-green">Espace enseignant</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-2">Mon espace</h1>
          <p className="text-slate-500 mt-1">Consultez vos cours, séquences, ressources et activités.</p>
        </div>

        <div className="relative w-full lg:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher dans mon espace..."
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:border-uvci-green transition-all"
          />
        </div>
      </div>

      

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Heures validées</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{formatHours(validatedHours)}</h3>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Heures en attente</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{formatHours(pendingHours)}</h3>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Heures rejetées</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{formatHours(rejectedHours)}</h3>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold transition-all ${
                  active
                    ? 'bg-uvci-green text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${active ? 'bg-white/20' : 'bg-white text-slate-500'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-6">
        {activeTab === 'courses' && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
              <BookMarked className="w-5 h-5 text-uvci-green" />
              <div>
                <h2 className="font-bold text-lg text-slate-900">Mes cours</h2>
                <p className="text-sm text-slate-500">Cours liés à vos activités.</p>
              </div>
            </div>
            <div className="p-6">
              {loading ? (
                <p className="text-sm text-slate-500">Chargement...</p>
              ) : filteredCourses.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun cours trouvé.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredCourses.map((course) => (
                    <div key={course.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{course.title}</p>
                      <p className="text-sm text-slate-500 mt-1">{course.department} · {course.level} · Semestre {course.semester}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'sequences' && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
              <Layers className="w-5 h-5 text-uvci-green" />
              <div>
                <h2 className="font-bold text-lg text-slate-900">Mes séquences</h2>
                <p className="text-sm text-slate-500">Séquences associées à vos cours.</p>
              </div>
            </div>
            <div className="p-6">
              {loading ? (
                <p className="text-sm text-slate-500">Chargement...</p>
              ) : filteredSequences.length === 0 ? (
                <p className="text-sm text-slate-500">Aucune séquence trouvée.</p>
              ) : (
                <div className="space-y-3">
                  {filteredSequences.map((sequence) => (
                    <div key={sequence.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{sequence.title}</p>
                      <p className="text-sm text-slate-500 mt-1">{sequence.courseTitle || 'Cours associé'}</p>
                      {sequence.description && <p className="text-sm text-slate-600 mt-2">{sequence.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'resources' && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
              <FileStack className="w-5 h-5 text-uvci-green" />
              <div>
                <h2 className="font-bold text-lg text-slate-900">Mes ressources</h2>
                <p className="text-sm text-slate-500">Ressources numériques de vos séquences.</p>
              </div>
            </div>
            <div className="p-6">
              {loading ? (
                <p className="text-sm text-slate-500">Chargement...</p>
              ) : filteredResources.length === 0 ? (
                <p className="text-sm text-slate-500">Aucune ressource trouvée.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredResources.map((resource) => (
                    <div key={resource.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{resource.title}</p>
                      <p className="text-sm text-slate-500 mt-1">
                        {resource.type} · Complexité {resource.complexity} · {resource.sequenceTitle || 'Sans séquence'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'activities' && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
              <Activity className="w-5 h-5 text-uvci-green" />
              <div>
                <h2 className="font-bold text-lg text-slate-900">Mes activités</h2>
                <p className="text-sm text-slate-500">Activités rattachées à votre compte enseignant.</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Ressource</th>
                    <th className="px-6 py-3">Cours</th>
                    <th className="px-6 py-3 text-center">Heures</th>
                    <th className="px-6 py-3">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredActivities.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">
                        Aucune activité trouvée.
                      </td>
                    </tr>
                ) : (
                  filteredActivities.map((activity) => (
                    <tr key={activity.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">{formatDate(activity.date)}</td>
                      <td className="px-6 py-4">{activity.resourceId}</td>
                      <td className="px-6 py-4">{activity.courseId}</td>
                      <td className="px-6 py-4 text-center font-semibold text-uvci-green">{activity.hours}h</td>
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          {renderActivityBadge(activity.status)}
                          {activity.status === 'rejected' && activity.rejectedReason && (
                            <p className="text-xs text-rose-600 font-medium">
                              Motif : {activity.rejectedReason}
                            </p>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
