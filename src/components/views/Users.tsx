/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Plus, Search, UserCog, Trash2, Edit, X, Download, FileSpreadsheet, Eye, EyeOff } from 'lucide-react';
import { api } from '../../lib/api';
import { UserProfile } from '../../types';
import { cn } from '../../lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useConfirm, useToast, usePagination } from '../ui/ConfirmDialog';

export default function Users() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { confirm, ConfirmDialog } = useConfirm();
  const { notify, Toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const data = await api.users.getAll();
      setUsers(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const password = formData.get('password') as string;
    const userData: any = {
      name: formData.get('name') as string,
      email: formData.get('email') as string,
      role: formData.get('role') as string,
      teacherId: formData.get('teacherId') as string || null
    };

    // Only include password if it's not empty
    if (password && password.trim() !== '') {
      userData.password = password;
    }

    try {
      if (editingUser) {
        // Update existing user
        await api.users.update(editingUser.uid, userData);
        notify('Utilisateur modifié avec succès', 'success');
      } else {
        // Create new user
        const response = await api.users.create(userData);
        // If a password was generated, show it to the admin
        if (response.generatedPassword) {
          notify(`Mot de passe généré : ${response.generatedPassword}`, 'info');
        } else {
          notify('Utilisateur créé avec succès', 'success');
        }
      }
      fetchUsers();
      setIsModalOpen(false);
      setEditingUser(null);
      form.reset();
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la création/modification de l\'utilisateur', 'error');
    }
  };

  const handleDelete = async (id: string, email: string) => {
    // Empêcher la suppression de l'admin par défaut
    if (email === 'admin@uvci.edu.ci') {
      notify('Impossible de supprimer l\'administrateur par défaut.', 'error');
      return;
    }
    
    const ok = await confirm({ title: 'Supprimer cet utilisateur', message: `Voulez-vous vraiment supprimer le compte de cet utilisateur ?` });
    if (!ok) return;
    try {
      await api.users.delete(id);
      fetchUsers();
      notify('Utilisateur supprimé avec succès', 'success');
    } catch (error) {
      console.error(error);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const handleEdit = (user: UserProfile) => {
    setEditingUser(user);
    setIsModalOpen(true);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const tableData = filteredUsers.map(user => [
      user.name,
      user.email,
      getRoleLabel(user.role)
    ]);

    doc.setFontSize(18);
    doc.text('Liste des Utilisateurs', 14, 22);
    doc.setFontSize(11);
    doc.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 14, 30);

    autoTable(doc, {
      head: [['Nom', 'Email', 'Rôle']],
      body: tableData,
      startY: 40,
      theme: 'grid',
      styles: {
        fontSize: 10,
        cellPadding: 3
      },
      headStyles: {
        fillColor: [16, 185, 129],
        textColor: [255, 255, 255],
        fontStyle: 'bold'
      }
    });

    doc.save('utilisateurs.pdf');
  };

  const handleExportExcel = () => {
    const tableData = filteredUsers.map(user => ({
      'Nom': user.name,
      'Email': user.email,
      'Rôle': getRoleLabel(user.role)
    }));

    const worksheet = XLSX.utils.json_to_sheet(tableData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Utilisateurs');
    XLSX.writeFile(workbook, 'utilisateurs.xlsx');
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
      case 'admin': return 'bg-red-50 text-red-600 border-red-200';
      case 'secretary': return 'bg-blue-50 text-blue-600 border-blue-200';
      case 'teacher': return 'bg-green-50 text-green-600 border-green-200';
      default: return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  const filteredUsers = users.filter(user =>
    user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const { paginatedItems: displayedUsers, Pagination } = usePagination(filteredUsers, 5);

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      {Toast}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gestion des Utilisateurs</h1>
          <p className="text-slate-500 mt-1">Gérez les utilisateurs du système</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="group relative flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-xl hover:from-uvci-green/90 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 border border-uvci-green/30"
        >
          <div className="w-4 h-4 flex items-center justify-center">
            <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
          </div>
          <span className="font-semibold">Nouvel Utilisateur</span>
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-white/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher un utilisateur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 focus:border-uvci-green focus:bg-white rounded-lg outline-none transition-all w-full text-sm"
            />
          </div>
          <div className="flex gap-3 ml-4">
            <button onClick={handleExportPDF} className="group relative flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 transition-all duration-300 shadow hover:shadow-md hover:scale-105 border border-red-200/50">
              <Download className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
              <span className="font-semibold text-sm">PDF</span>
            </button>
            <button onClick={handleExportExcel} className="group relative flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-lg hover:from-emerald-600 hover:to-green-700 transition-all duration-300 shadow hover:shadow-md hover:scale-105 border border-emerald-200/50">
              <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform duration-300" />
              <span className="font-semibold text-sm">Excel</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Utilisateur</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Email</th>
                <th className="text-left px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Rôle</th>
                <th className="text-right px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedUsers.map((user) => (
                <tr key={user.uid} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                        {user.name?.substring(0, 2).toUpperCase() || 'NA'}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{user.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-slate-600">{user.email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold uppercase border",
                      getRoleColor(user.role)
                    )}>
                      {getRoleLabel(user.role)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => handleEdit(user)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Modifier"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(user.uid, user.email)}
                        disabled={user.email === 'admin@uvci.edu.ci'}
                        className={cn(
                          "p-2 rounded-lg transition-colors",
                          user.email === 'admin@uvci.edu.ci' 
                            ? "text-slate-300 cursor-not-allowed" 
                            : "text-slate-400 hover:text-red-600 hover:bg-red-50"
                        )}
                        title={user.email === 'admin@uvci.edu.ci' ? "Impossible de supprimer l'admin par défaut" : "Supprimer"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {displayedUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                    <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
                      <UserCog className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-lg font-medium">Aucun utilisateur trouvé</p>
                    <p className="text-sm text-slate-400 mt-2">Commencez par ajouter un nouvel utilisateur</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {Pagination}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                {editingUser ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur'}
              </h2>
              <button 
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingUser(null);
                }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nom complet</label>
                <input 
                  type="text" 
                  name="name"
                  defaultValue={editingUser?.name}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
                <input 
                  type="email" 
                  name="email"
                  defaultValue={editingUser?.email}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Mot de passe</label>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder={editingUser ? 'Laisser vide pour ne pas changer' : 'Laisser vide pour générer automatiquement (11 caractères)'}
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
                <p className="text-xs text-slate-500 mt-1">Si vide, un mot de passe aléatoire de 11 caractères sera généré</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Rôle</label>
                <select 
                  name="role"
                  defaultValue={editingUser?.role || 'teacher'}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:border-uvci-green focus:ring-2 focus:ring-uvci-green/20 outline-none transition-all"
                  required
                >
                  <option value="teacher">Enseignant</option>
                  <option value="secretary">Secrétaire</option>
                  <option value="admin">Administrateur</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingUser(null);
                  }}
                  className="flex-1 px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                >
                  Annuler
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-uvci-green to-emerald-600 text-white rounded-lg hover:from-uvci-green/90 hover:to-emerald-700 transition-all font-medium"
                >
                  {editingUser ? 'Modifier' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
