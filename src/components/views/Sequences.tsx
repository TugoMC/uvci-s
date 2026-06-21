/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Plus, Search, BookOpen, Layers, Edit, Trash2, X, ChevronUp, ChevronDown } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';
import { Course, Sequence } from '../../types';

type SequenceFormData = {
  courseId: string;
  title: string;
  description: string;
};

export default function Sequences() {
  const { profile } = useAuth();
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSequence, setEditingSequence] = useState<Sequence | null>(null);
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  const canEdit = profile?.role === 'admin' || profile?.role === 'secretary';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    let hasError = false;

    try {
      const sequenceData = await api.sequences.getAll();
      setSequences(sequenceData);
    } catch (error) {
      hasError = true;
      console.error('Erreur chargement séquences:', error);
    }

    try {
      const courseData = await api.courses.getAll();
      setCourses(courseData);
    } catch (error) {
      hasError = true;
      console.error('Erreur chargement cours:', error);
    }

    if (hasError) {
      notify('Certaines données n\'ont pas pu être chargées', 'error');
    }
  };

  const getCourseLabel = (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    return course ? `${course.title} (${course.level})` : 'Cours inconnu';
  };

  const getNextOrderIndex = (courseId: string) => {
    const courseSequences = sequences.filter((sequence) => sequence.courseId === courseId);
    if (courseSequences.length === 0) return 1;
    return Math.max(...courseSequences.map((sequence) => Number(sequence.orderIndex) || 1)) + 1;
  };

  const getSequenceOrderWithinCourse = (sequenceId: string) => {
    const courseId = sequences.find((sequence) => sequence.id === sequenceId)?.courseId;
    if (!courseId) return 1;

    const siblings = sequences
      .filter((sequence) => sequence.courseId === courseId)
      .slice()
      .sort((a, b) => (a.orderIndex - b.orderIndex) || a.title.localeCompare(b.title));

    return siblings.findIndex((sequence) => sequence.id === sequenceId) + 1;
  };

  const filteredSequences = sequences
    .filter((sequence) => {
      const query = searchQuery.toLowerCase();
      const matchesCourse = !selectedCourseId || sequence.courseId === selectedCourseId;

      return (
        matchesCourse &&
        (
          sequence.title?.toLowerCase().includes(query) ||
          sequence.description?.toLowerCase().includes(query) ||
          sequence.courseTitle?.toLowerCase().includes(query)
        )
      );
    })
    .slice()
    .sort((a, b) => {
      if (selectedCourseId) {
        return (a.orderIndex - b.orderIndex) || a.title.localeCompare(b.title);
      }

      const courseCompare = (a.courseTitle || '').localeCompare(b.courseTitle || '');
      if (courseCompare !== 0) return courseCompare;
      return (a.orderIndex - b.orderIndex) || a.title.localeCompare(b.title);
    });

  const { paginatedItems: displayedSequences, Pagination } = usePagination(filteredSequences, 5);

  const handleMoveSequence = async (sequence: Sequence, direction: -1 | 1) => {
    const siblings = sequences
      .filter((item) => item.courseId === sequence.courseId)
      .slice()
      .sort((a, b) => (a.orderIndex - b.orderIndex) || a.title.localeCompare(b.title));

    const index = siblings.findIndex((item) => item.id === sequence.id);
    const neighbor = siblings[index + direction];

    if (!neighbor) return;

    try {
      await Promise.all([
        api.sequences.update(sequence.id, { orderIndex: neighbor.orderIndex }),
        api.sequences.update(neighbor.id, { orderIndex: sequence.orderIndex }),
      ]);
      await fetchData();
      notify("Ordre de la séquence mis à jour", 'success');
    } catch (error) {
      console.error(error);
      notify("Impossible de modifier l'ordre", 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(e.currentTarget);

    const payload: SequenceFormData = {
      courseId: formData.get('courseId') as string,
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || '',
    };

    try {
      const finalOrderIndex = editingSequence && editingSequence.courseId === payload.courseId
        ? editingSequence.orderIndex
        : getNextOrderIndex(payload.courseId);

      if (editingSequence) {
        await api.sequences.update(editingSequence.id, { ...payload, orderIndex: finalOrderIndex });
        notify('Séquence modifiée avec succès', 'success');
      } else {
        await api.sequences.create({ ...payload, orderIndex: finalOrderIndex });
        notify('Séquence créée avec succès', 'success');
      }

      await fetchData();
      setIsModalOpen(false);
      setEditingSequence(null);
      form.reset();
    } catch (error) {
      console.error(error);
      notify("Erreur lors de l'enregistrement de la séquence", 'error');
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: 'Supprimer cette séquence',
      message: 'Cette action est irréversible. Voulez-vous continuer ?',
    });
    if (!ok) return;

    try {
      await api.sequences.delete(id);
      await fetchData();
      notify('Séquence supprimée avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const openCreateModal = () => {
    setEditingSequence(null);
    setIsModalOpen(true);
  };

  const openEditModal = (sequence: Sequence) => {
    setEditingSequence(sequence);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Séquences pédagogiques</h1>
        </div>
        {canEdit && (
          <button
            onClick={openCreateModal}
            className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <span className="font-semibold">Nouvelle Séquence</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher une séquence..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 focus:border-uvci-green focus:bg-white rounded-lg outline-none transition-all w-full text-sm"
            />
          </div>
          <div className="hidden sm:flex items-center gap-3 text-sm text-slate-500">
            <span className="px-3 py-1 rounded-full bg-slate-100 font-medium">
              {sequences.length} séquence(s)
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 font-medium">
              {courses.length} cours liés
            </span>
          </div>
        </div>

        <div className="px-6 pb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Filtrer par cours</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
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
         
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Séquence</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Cours</th>
                {selectedCourseId && (
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ordre</th>
                )}
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ressources</th>
                <th className="text-right px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedSequences.map((sequence) => (
                <tr key={sequence.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{sequence.title}</p>
                        {sequence.description && (
                          <p className="text-xs text-slate-500 line-clamp-1">{sequence.description}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      <span>{sequence.courseTitle || getCourseLabel(sequence.courseId)}</span>
                    </div>
                  </td>
                  {selectedCourseId && (
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 rounded-full text-xs font-bold uppercase border bg-slate-50 text-slate-600 border-slate-200">
                        {getSequenceOrderWithinCourse(sequence.id)}
                      </span>
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-emerald-600">
                      {Number(sequence.resourcesCount) || 0}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {canEdit && selectedCourseId && (
                        <>
                          <button
                            onClick={() => handleMoveSequence(sequence, -1)}
                            disabled={sequences.filter((item) => item.courseId === sequence.courseId).length <= 1}
                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                            title="Monter"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleMoveSequence(sequence, 1)}
                            disabled={sequences.filter((item) => item.courseId === sequence.courseId).length <= 1}
                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                            title="Descendre"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {canEdit && (
                        <>
                          <button
                            onClick={() => openEditModal(sequence)}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(sequence.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {displayedSequences.length === 0 && (
                <tr>
                  <td colSpan={selectedCourseId ? 5 : 4} className="px-6 py-12 text-center text-slate-500">
                    <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
                      <Layers className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-lg font-medium">Aucune séquence trouvée</p>
                    <p className="text-sm text-slate-400 mt-2">Commencez par créer une nouvelle séquence pédagogique</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {Pagination}
      </div>

      {isModalOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-200">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {editingSequence ? 'Modifier' : 'Nouvelle'} Séquence
                </h2>
                <p className="text-sm text-slate-500">Définissez l’ordre logique des contenus pédagogiques.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingSequence(null);
                }}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cours associé</label>
                  <select
                    name="courseId"
                    defaultValue={editingSequence?.courseId || selectedCourseId || ''}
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
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Titre de la séquence</label>
                  <input
                    name="title"
                    defaultValue={editingSequence?.title || ''}
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Description</label>
                <textarea
                  name="description"
                  defaultValue={editingSequence?.description || ''}
                  rows={4}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-uvci-green font-medium text-sm transition-all resize-none"
                  placeholder="Ajoutez un résumé de la séquence..."
                />
              </div>

              <div className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-500">
                L'ordre est géré automatiquement. Vous pouvez le modifier avec les flèches dans la liste.
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingSequence(null);
                  }}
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
