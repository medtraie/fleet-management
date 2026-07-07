'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ResolveAlertSchema, ResolveAlert } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AlertsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire de résolution d'alerte
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResolveAlert>({
    resolver: zodResolver(ResolveAlertSchema),
  });

  // 1. Charger toutes les alertes du Tenant
  const { data: alerts, isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/alerts`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger les alertes.');
      }
      return response.json();
    },
  });

  // 2. Mutation pour résoudre une alerte
  const resolveMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/v1/alerts/${id}/resolve`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ notes }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la résolution de l alerte.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      reset();
      setSelectedAlertId(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  const onSubmit = (data: ResolveAlert) => {
    if (!selectedAlertId) return;
    setErrorMsg(null);
    resolveMutation.mutate({ id: selectedAlertId, notes: data.notes });
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Alertes de sécurité</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Alertes & Événements</h1>
        </div>
      </header>

      {/* Table des alertes */}
      <section className="glass-panel p-6">
        {isLoading ? (
          <p className="text-slate-400 text-sm">Chargement des alertes...</p>
        ) : error ? (
          <p className="text-rose-400 text-sm">Erreur : {(error as Error).message}</p>
        ) : alerts && alerts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Horodatage</th>
                  <th className="py-3 px-4 font-semibold">Véhicule</th>
                  <th className="py-3 px-4 font-semibold">Siaje Concerné</th>
                  <th className="py-3 px-4 font-semibold">Message</th>
                  <th className="py-3 px-4 font-semibold">Gravité</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {alerts.map((alert: any) => (
                  <tr key={alert.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      {new Date(alert.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-100">
                      {alert.vehicles?.name || 'Inconnu'} ({alert.vehicles?.license_plate || 'Inconnu'})
                    </td>
                    <td className="py-3 px-4">{alert.geofences?.name || 'Aucun'}</td>
                    <td className="py-3 px-4 text-slate-300">{alert.message}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                        alert.severity === 'critical'
                          ? 'bg-rose-950/50 text-rose-300 border-rose-800'
                          : 'bg-amber-950/50 text-amber-300 border-amber-800'
                      }`}>
                        {alert.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                        alert.resolved
                          ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800'
                          : 'bg-red-950/50 text-red-300 border-red-800 animate-pulse'
                      }`}>
                        {alert.resolved ? 'Résolue' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!alert.resolved ? (
                        <button
                          onClick={() => setSelectedAlertId(alert.id)}
                          className="text-xs text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                        >
                          Résoudre
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">Fermée</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400 text-sm">Aucune alerte de sécurité n'a été levée pour le moment.</p>
        )}
      </section>

      {/* Modal de résolution de l'alerte */}
      {selectedAlertId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Résoudre l'Alerte de Sécurité</h2>
              <button
                onClick={() => setSelectedAlertId(null)}
                className="text-slate-400 hover:text-slate-200 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-md bg-red-900/50 p-4 border border-red-800 text-sm text-red-200">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Notes de Résolution / Motif de fermeture
                </label>
                <textarea
                  required
                  rows={4}
                  className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                  placeholder="Ex: Le chauffeur a pris un itinéraire alternatif validé par la régie..."
                  {...register('notes')}
                />
                {errors.notes && <p className="mt-1 text-xs text-red-400">{errors.notes.message}</p>}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setSelectedAlertId(null)}
                  className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={resolveMutation.isPending}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  {resolveMutation.isPending ? 'Résolution...' : 'Confirmer la Résolution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
