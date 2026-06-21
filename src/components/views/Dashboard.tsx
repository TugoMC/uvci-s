/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Users, BookOpen, CheckCircle2, Clock, XCircle, Calendar,
  TrendingUp, AlertTriangle, Bell, Activity, Layers, FileText
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, PieChart, Pie, Cell, Legend, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Jul', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

const StatCard = ({ icon: Icon, title, value, subtitle, color }: any) => (
  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-start gap-4">
    <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0", color)}>
      <Icon className="w-5 h-5" />
    </div>
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{title}</p>
      <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{value}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
    </div>
  </div>
);

export default function Dashboard() {
  const { profile } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchDashboard = async () => {
      try {
        const result = await api.statistics.getDashboard();

        if (!result?.activeYear) {
          try {
            const years = await api.academicYears.getAll();
            const activeYear = Array.isArray(years)
              ? years.find((year: any) => Number(year.isActive) === 1 || year.isActive === true) || null
              : null;

            if (!cancelled) {
              setData({ ...result, activeYear });
            }
            return;
          } catch (fallbackError) {
            console.error("Erreur chargement année académique active:", fallbackError);
          }
        }

        if (!cancelled) {
          setData(result);
        }
      } catch (error) {
        console.error("Erreur chargement tableau de bord:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    const handleAcademicYearChange = () => {
      setLoading(true);
      fetchDashboard();
    };

    fetchDashboard();
    window.addEventListener('academicYearChanged', handleAcademicYearChange);

    return () => {
      cancelled = true;
      window.removeEventListener('academicYearChanged', handleAcademicYearChange);
    };
  }, []);
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-3 border-uvci-green/30 border-t-uvci-green rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) {
    return <div className="text-center text-slate-500 py-12">Impossible de charger les données du tableau de bord.</div>;
  }

  const isAdmin = profile?.role === 'admin' || profile?.role === 'secretary';
  const status = data.statusBreakdown || { pending: { hours: 0, count: 0 }, validated: { hours: 0, count: 0 }, rejected: { hours: 0, count: 0 } };
  const admin = data.adminStats;
  const totalActivities = Number(data.totalActivities) || 0;
  const totalHours = Number(data.totalHours) || 0;
  const validatedHours = Number(status.validated.hours) || 0;
  const rejectedHours = Number(status.rejected.hours) || 0;

  // Monthly chart data
  const monthlyChartData = MONTHS.map((name, i) => {
    const found = (data.monthlyHours || []).find((m: any) => Number(m.month) === i + 1);
    return { name, heures: Number(found?.hours) || 0 };
  });
  const pieData = [
  {
    name: 'En attente',
    value: Number(status.pending.hours),
    color: '#f59e0b',
  },
  {
    name: 'Validées',
    value: Number(status.validated.hours),
    color: '#10b981',
  },
  {
    name: 'Rejetées',
    value: Number(status.rejected.hours),
    color: '#ef4444',
  },
];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Tableau de bord</h1>
        <p className="text-slate-500 mt-1">
          {data.activeYear
            ? `Année académique ${data.activeYear.label} — ${new Date(data.activeYear.startDate).toLocaleDateString('fr-FR')} au ${new Date(data.activeYear.endDate).toLocaleDateString('fr-FR')}`
            : 'Aucune année académique active'}
        </p>
      </div>

      {/* === SECTION COMMUNE (tous rôles) === */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Activity}
          title="Total Activités"
          value={totalActivities}
          subtitle={`${status.validated.count} validées`}
          color="bg-uvci-green/10 text-uvci-green"
        />
        <StatCard
          icon={Clock}
          title="Heures Totales"
          value={`${totalHours.toFixed(1)}h`}
          subtitle="Tous statuts confondus"
          color="bg-blue-50 text-blue-600"
        />
        <StatCard
          icon={CheckCircle2}
          title="Heures Validées"
          value={`${validatedHours.toFixed(1)}h`}
          subtitle={`${status.validated.count} activité(s)`}
          color="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          icon={XCircle}
          title="Heures Rejetées"
          value={`${rejectedHours.toFixed(1)}h`}
          subtitle={`${status.rejected.count} activité(s)`}
          color="bg-red-50 text-red-600"
        />
      </div>
      {/* Répartition par statut */}
<div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
  <h3 className="font-bold text-slate-900 mb-4">
    Répartition des heures par statut
  </h3>

  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">

    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            dataKey="value"
            nameKey="name"
            paddingAngle={3}
            label={({ percent }) =>
              `${((percent || 0) * 100).toFixed(0)}%`
            }
          >
            {pieData.map((entry, index) => (
              <Cell key={index} fill={entry.color} />
            ))}
          </Pie>

          <Tooltip
            formatter={(value: number) =>
              `${Number(value).toFixed(1)} h`
            }
          />

          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>

    <div className="space-y-4">
      {[
        {
          label: 'En attente',
          hours: status.pending.hours,
          count: status.pending.count,
          color: 'bg-amber-500',
        },
        {
          label: 'Validées',
          hours: status.validated.hours,
          count: status.validated.count,
          color: 'bg-emerald-500',
        },
        {
          label: 'Rejetées',
          hours: status.rejected.hours,
          count: status.rejected.count,
          color: 'bg-red-500',
        },
      ].map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between p-3 rounded-xl bg-slate-50"
        >
          <div className="flex items-center gap-3">
            <div className={`w-4 h-4 rounded-full ${item.color}`} />
            <div>
              <p className="font-medium text-slate-800">
                {item.label}
              </p>
              <p className="text-xs text-slate-500">
                {item.count} activité(s)
              </p>
            </div>
          </div>

          <span className="font-bold text-slate-900">
            {Number(item.hours).toFixed(1)}h
          </span>
        </div>
      ))}
    </div>

  </div>
</div>

      {/* Dernières activités traitées */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-500" />
          <h3 className="font-bold text-slate-900">Dernières activités traitées</h3>
        </div>
        <div className="divide-y divide-slate-50 max-h-64 overflow-y-auto">
          {(data.recentActivities || []).length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">Aucune activité traitée</div>
          ) : (
            (data.recentActivities || []).map((a: any) => (
              <div key={a.id} className="px-6 py-3 flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                  a.status === 'validated' ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                )}>
                  {a.status === 'validated' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 truncate">{a.courseTitle || 'Sans cours'}</p>
                  <p className="text-xs text-slate-500">{a.teacherName} — {a.type}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-900">{Number(a.hours).toFixed(1)}h</p>
                  <p className="text-[10px] text-slate-400">{a.validatedAt ? new Date(a.validatedAt).toLocaleDateString('fr-FR') : ''}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* === SECTION ADMIN/SECRÉTAIRE === */}
      {isAdmin && admin && (
        <>

          {/* Alertes */}
          {(admin.alerts || []).length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-amber-800">Alertes</h3>
              </div>
              <div className="space-y-2">
                {admin.alerts.map((alert: any, i: number) => (
                  <p key={i} className="text-sm text-amber-700 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {alert.message}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Activités en attente + Tendance mensuelle */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Activités en attente */}
            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <h3 className="font-bold text-slate-900">En attente de validation</h3>
              </div>
              <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto">
                {(admin.pendingActivities || []).length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">Aucune activité en attente</div>
                ) : (
                  (admin.pendingActivities || []).map((a: any) => (
                    <div key={a.id} className="px-5 py-3">
                      <p className="text-sm font-medium text-slate-800">{a.teacherName}</p>
                      <p className="text-xs text-slate-500">{a.courseTitle || 'Sans cours'} — {a.type}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold text-amber-600">{Number(a.hours).toFixed(1)}h</span>
                        <span className="text-[10px] text-slate-400">{new Date(a.date).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Tendance mensuelle */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-uvci-green" />
                <h3 className="font-bold text-slate-900">Tendance des heures (mois)</h3>
              </div>
              <div className="p-6 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyChartData}>
                    <defs>
                      <linearGradient id="colorH" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#008751" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#008751" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    <Area type="monotone" dataKey="heures" stroke="#008751" strokeWidth={2.5} fill="url(#colorH)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Répartition par enseignant + par cours */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Par enseignant */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" />
                <h3 className="font-bold text-slate-900">Répartition par enseignant</h3>
              </div>
              <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto">
                {(admin.byTeacher || []).length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">Aucune donnée</div>
                ) : (
                  (admin.byTeacher || []).map((t: any) => (
                    <div key={t.id} className="px-6 py-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-uvci-purple/10 flex items-center justify-center text-uvci-purple text-xs font-bold">
                        {t.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800 truncate">{t.name}</p>
                        <p className="text-xs text-slate-500">{t.totalActivities} activité(s)</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600">{Number(t.validatedHours).toFixed(1)}h</p>
                        {Number(t.pendingHours) > 0 && <p className="text-[10px] text-amber-600">{Number(t.pendingHours).toFixed(1)}h en attente</p>}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Par cours */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-500" />
                <h3 className="font-bold text-slate-900">Répartition par cours</h3>
              </div>
              <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto">
                {(admin.byCourse || []).length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">Aucune donnée</div>
                ) : (
                  (admin.byCourse || []).map((c: any, i: number) => (
                    <div key={i} className="px-6 py-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800 truncate">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.department} — {c.totalActivities} activité(s)</p>
                      </div>
                      <p className="text-sm font-bold text-emerald-600">{Number(c.validatedHours).toFixed(1)}h</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

        </>
      )}
    </div>
  );
}
