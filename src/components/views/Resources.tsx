/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  FileText,
  Play,
  FileJson,
  HelpCircle,
  Layers,
  Trash2,
  X,
  Download,
  FileSpreadsheet,
  Edit,
} from 'lucide-react';
import { exportResourcesToPDF, exportResourcesToExcel } from '../../lib/export';
import { api } from '../../lib/api';
import {
  Resource,
  Course,
  Sequence,
  ResourceType,
  RESOURCE_TYPE_LABELS,
  Complexity,
} from '../../types';
import { cn } from '../../lib/utils';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';

type ResourceFormData = {
  title: string;
  courseId: string;
  sequenceId: string | null;
  type: ResourceType;
  complexity: Complexity;
};

const COMPLEXITY_LABELS: Record<Complexity, string> = {
  low: 'Faible',
  medium: 'Moyenne',
  high: 'Élevée',
};

export default function Resources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sequences, setSequences] = useState<Sequence[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedSequenceId, setSelectedSequenceId] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedComplexity, setSelectedComplexity] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [formCourseId, setFormCourseId] = useState('');
  const [formSequenceId, setFormSequenceId] = useState('');

  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [resData, courseData, sequenceData] = await Promise.all([
          api.resources.getAll(),
          api.courses.getAll(),
          api.sequences.getAll(),
        ]);

        setResources(resData);
        setCourses(courseData);
        setSequences(sequenceData);
      } catch (error) {
        console.error(error);
        notify('Certaines données n\'ont pas pu être chargées', 'error');
      }
    };

    fetchAll();
  }, []);

  const getCourseTitle = (courseId: string) => courses.find((course) => course.id === courseId)?.title || 'Cours inconnu';

  const getSequenceTitle = (sequenceId?: string | null) => {
    if (!sequenceId) return 'Séquence non attribuée';
    return sequences.find((sequence) => sequence.id === sequenceId)?.title || 'Séquence inconnue';
  };

  const getTypeIcon = (type: ResourceType) => {
    switch (type) {
      case 'text':
        return <FileText className="w-5 h-5 text-blue-500" />;
      case 'video':
        return <Play className="w-5 h-5 text-red-500" />;
      case 'quiz':
        return <HelpCircle className="w-5 h-5 text-amber-500" />;
      case 'interactive':
        return <Layers className="w-5 h-5 text-purple-500" />;
      case 'exam':
        return <FileJson className="w-5 h-5 text-emerald-500" />;
      default:
        return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const availableSequences = formCourseId
    ? sequences.filter((sequence) => sequence.courseId === formCourseId)
    : sequences;

  const filteredResources = resources
    .filter((resource) => {
      const query = searchQuery.toLowerCase();
      const matchesCourse = !selectedCourseId || resource.courseId === selectedCourseId;
      const matchesSequence = !selectedSequenceId || resource.sequenceId === selectedSequenceId;
      const matchesType = !selectedType || resource.type === selectedType;
      const matchesComplexity = !selectedComplexity || resource.complexity === selectedComplexity;

      return (
        matchesCourse &&
        matchesSequence &&
        matchesType &&
        matchesComplexity &&
        (
          resource.title.toLowerCase().includes(query) ||
          getCourseTitle(resource.courseId).toLowerCase().includes(query) ||
          getSequenceTitle(resource.sequenceId).toLowerCase().includes(query)
        )
      );
    })
    .slice()
    .sort((a, b) => {
      const courseCompare = getCourseTitle(a.courseId).localeCompare(getCourseTitle(b.courseId));
      if (courseCompare !== 0) return courseCompare;

      const sequenceCompare = getSequenceTitle(a.sequenceId).localeCompare(getSequenceTitle(b.sequenceId));
      if (sequenceCompare !== 0) return sequenceCompare;

      return a.title.localeCompare(b.title);
    });

  const { paginatedItems: displayedResources, Pagination } = usePagination(filteredResources, 8);

  const openCreateModal = () => {
    setEditingResource(null);
    setFormCourseId('');
    setFormSequenceId('');
    setIsModalOpen(true);
  };

  const openEditModal = (resource: Resource) => {
    setEditingResource(resource);
    setFormCourseId(resource.courseId);
    setFormSequenceId(resource.sequenceId || '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingResource(null);
    setFormCourseId('');
    setFormSequenceId('');
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    const payload: ResourceFormData = {
      title: formData.get('title') as string,
      courseId: formData.get('courseId') as string,
      sequenceId: (formData.get('sequenceId') as string) || null,
      type: formData.get('type') as ResourceType,
      complexity: formData.get('complexity') as Complexity,
    };

    try {
      if (editingResource) {
        await api.resources.update(editingResource.id, payload);
        notify('Ressource modifiée avec succès', 'success');
      } else {
        await api.resources.create(payload);
        notify('Ressource créée avec succès', 'success');
      }

      const refreshedResources = await api.resources.getAll();
      setResources(refreshedResources);
      closeModal();
      form.reset();
    } catch (error) {
      console.error(error);
      notify("Une erreur est survenue lors de l'enregistrement de la ressource", 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Supprimer cette ressource',
      message: 'Cette action est irréversible. Voulez-vous continuer ?',
    });

    if (!ok) return;

    try {
      await api.resources.delete(id);
      const refreshedResources = await api.resources.getAll();
      setResources(refreshedResources);
      notify('Ressource supprimée avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Une erreur est survenue lors de la suppression', 'error');
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCourseId('');
    setSelectedSequenceId('');
    setSelectedType('');
    setSelectedComplexity('');
  };

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Ressources numériques</h1>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => exportResourcesToPDF(resources)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-red-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">PDF</span>
          </button>

          <button
            onClick={() => exportResourcesToExcel(resources)}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-emerald-200/50"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Excel</span>
          </button>

          <button
            onClick={openCreateModal}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Nouvelle ressource</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher une ressource..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 focus:border-uvci-green focus:bg-white rounded-lg outline-none transition-all w-full text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
            <span className="px-3 py-1 rounded-full bg-slate-100 font-medium">
              {resources.length} ressource(s)
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 font-medium">
              {courses.length} cours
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

        <div className="px-6 py-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 border-b border-slate-100">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cours</label>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedSequenceId('');
              }}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Tous les cours</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title} - {course.level}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Séquence</label>
            <select
              value={selectedSequenceId}
              onChange={(e) => setSelectedSequenceId(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Toutes les séquences</option>
              {sequences
                .filter((sequence) => !selectedCourseId || sequence.courseId === selectedCourseId)
                .map((sequence) => (
                  <option key={sequence.id} value={sequence.id}>
                    {sequence.title} - {getCourseTitle(sequence.courseId)}
                  </option>
                ))}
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
              {Object.entries(RESOURCE_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Complexité</label>
            <select
              value={selectedComplexity}
              onChange={(e) => setSelectedComplexity(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
            >
              <option value="">Toutes les complexités</option>
              {Object.entries(COMPLEXITY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {displayedResources.map((resource) => (
              <div
                key={resource.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col group relative"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 group-hover:bg-uvci-green/10 group-hover:border-uvci-green/20 transition-colors">
                    {getTypeIcon(resource.type)}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => openEditModal(resource)}
                      className="p-1.5 text-slate-400 hover:text-uvci-green border border-transparent hover:border-slate-200 bg-white rounded-lg transition-colors shadow-sm"
                      title="Modifier"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(resource.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 border border-transparent hover:border-rose-100 bg-white rounded-lg transition-colors shadow-sm"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  <h4 className="font-bold text-slate-900 leading-tight line-clamp-2 min-h-[2.5rem] mb-1">
                    {resource.title}
                  </h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                    {getCourseTitle(resource.courseId)}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {getSequenceTitle(resource.sequenceId)}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100">
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full uppercase tracking-tighter">
                    {RESOURCE_TYPE_LABELS[resource.type]}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] font-bold uppercase tracking-tighter',
                      resource.complexity === 'high'
                        ? 'text-rose-600'
                        : resource.complexity === 'medium'
                          ? 'text-amber-600'
                          : 'text-emerald-600',
                    )}
                  >
                    {resource.complexity}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {displayedResources.length === 0 && (
            <div className="py-14 text-center text-slate-500">
              <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
                <Layers className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-lg font-medium">Aucune ressource trouvée</p>
              <p className="text-sm text-slate-400 mt-2">Essayez d’ajuster les filtres ou créez une nouvelle ressource.</p>
            </div>
          )}
        </div>

        {Pagination}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {editingResource ? 'Modifier la ressource' : 'Nouvelle ressource'}
                </h2>
                <p className="text-sm text-slate-500">Associez le contenu à un cours et à une séquence.</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Titre de la ressource</label>
                <input
                  name="title"
                  defaultValue={editingResource?.title || ''}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cours associé</label>
                <select
                  name="courseId"
                  value={formCourseId}
                  onChange={(e) => {
                    setFormCourseId(e.target.value);
                    setFormSequenceId('');
                  }}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
                >
                  <option value="">Sélectionnez un cours</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title} - {course.level}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Séquence associée</label>
                <select
                  name="sequenceId"
                  value={formSequenceId}
                  onChange={(e) => setFormSequenceId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
                >
                  <option value="">Aucune séquence</option>
                  {availableSequences.map((sequence) => (
                    <option key={sequence.id} value={sequence.id}>
                      {sequence.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Type</label>
                  <select
                    name="type"
                    defaultValue={editingResource?.type || 'text'}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
                  >
                    {Object.entries(RESOURCE_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Complexité</label>
                  <select
                    name="complexity"
                    defaultValue={editingResource?.complexity || 'low'}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all appearance-none"
                  >
                    {Object.entries(COMPLEXITY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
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
