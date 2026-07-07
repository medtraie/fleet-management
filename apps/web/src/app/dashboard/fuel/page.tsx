'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateFuelLogSchema, CreateFuelLog } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function FuelPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire de log carburant
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateFuelLog>({
    resolver: zodResolver(CreateFuelLogSchema),
    defaultValues: {
      timestamp: new Date(),
    },
  });

  // 1. Charger la liste des logs carburant
  const { data: logs, isLoading: isLogsLoading, error: logsError } = useQuery({
    queryKey: ['fuel-logs'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/fuel`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger les rapports de carburant.');
      }
      return response.json();
    },
  });

  // 2. Charger les véhicules pour liaison
  const { data: vehicles } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/vehicles`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return [];
      return response.json();
    },
  });

  // 3. Mutation pour créer un rapport de carburant
  const createMutation = useMutation({
    mutationFn: async (newLog: CreateFuelLog) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/v1/fuel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newLog),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de l enregistrement.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuel-logs'] });
      reset();
      setShowModal(false);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // 4. Mutation pour supprimer un rapport
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/v1/fuel/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Erreur lors de la suppression.');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuel-logs'] });
    },
  });

  const onSubmit = (data: CreateFuelLog) => {
    setErrorMsg(null);
    createMutation.mutate(data);
  };

  // Calculs statistiques
  const totalLiters = logs?.reduce((sum: number, log: any) => sum + parseFloat(log.amount_liters), 0) || 0;
  const totalCost = logs?.reduce((sum: number, log: any) => sum + (log.cost ? parseFloat(log.cost) : 0), 0) || 0;

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Carburant</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Suivi Consommation Carburant</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Enregistrer un Plein
        </button>
      </header>

      {/* Grid Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Volume Total Ravitaillement</h3>
          <p className="text-3xl font-bold text-emerald-500 mt-2">
            {isLogsLoading ? '...' : `${totalLiters.toFixed(2)} L`}
          </p>
        </div>
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Coût Total Carburant</h3>
          <p className="text-3xl font-bold text-rose-500 mt-2">
            {isLogsLoading ? '...' : `${totalCost.toFixed(2)} €`}
          </p>
        </div>
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Prix Moyen par Litre</h3>
          <p className="text-3xl font-bold text-amber-500 mt-2">
            {isLogsLoading || totalLiters === 0 ? '...' : `${(totalCost / totalLiters).toFixed(3)} €/L`}
          </p>
        </div>
      </div>

      {/* Table des ravitaillements */}
      <section className="glass-panel p-6">
        <h2 className="text-xl font-bold text-slate-100 mb-4">Historique des Pleins</h2>

        {isLogsLoading ? (
          <p className="text-slate-400 text-sm">Chargement des rapports...</p>
        ) : logsError ? (
          <p className="text-rose-400 text-sm">Erreur : {(logsError as Error).message}</p>
        ) : logs && logs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Horodatage</th>
                  <th className="py-3 px-4 font-semibold">Véhicule</th>
                  <th className="py-3 px-4 font-semibold">Volume (L)</th>
                  <th className="py-3 px-4 font-semibold">Coût (€)</th>
                  <th className="py-3 px-4 font-semibold">Odomètre (km)</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {logs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-3 px-4 font-medium text-slate-100">{log.vehicles?.name || 'Inconnu'}</td>
                    <td className="py-3 px-4 font-medium text-emerald-400">{parseFloat(log.amount_liters).toFixed(2)} L</td>
                    <td className="py-3 px-4">{log.cost ? `${parseFloat(log.cost).toFixed(2)} €` : '-'}</td>
                    <td className="py-3 px-4">{log.odometer ? `${parseInt(log.odometer)} km` : '-'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (confirm('Voulez-vous vraiment supprimer ce log carburant ?')) {
                            deleteMutation.mutate(log.id);
                          }
                        }}
                        className="text-xs text-rose-500 hover:text-rose-400 font-medium cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400 text-sm">Aucun ravitaillement enregistré.</p>
        )}
      </section>

      {/* Modal d'ajout de log */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Enregistrer un Plein de Carburant</h2>
              <button
                onClick={() => setShowModal(false)}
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
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Véhicule concerné</label>
                  <select
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('vehicle_id')}
                  >
                    <option value="">-- Choisir un véhicule --</option>
                    {vehicles && vehicles.map((v: any) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.license_plate})
                      </option>
                    ))}
                  </select>
                  {errors.vehicle_id && <p className="mt-1 text-xs text-red-400">{errors.vehicle_id.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Volume de Carburant (Ltres)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      placeholder="60"
                      {...register('amount_liters', { valueAsNumber: true })}
                    />
                    {errors.amount_liters && <p className="mt-1 text-xs text-red-400">{errors.amount_liters.message}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Coût Total (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      placeholder="90"
                      {...register('cost', { valueAsNumber: true })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Index Odométrique (km)</label>
                    <input
                      type="number"
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      placeholder="124500"
                      {...register('odometer', { valueAsNumber: true })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Date du Ravitaillement</label>
                    <input
                      type="datetime-local"
                      required
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      {...register('timestamp')}
                    />
                    {errors.timestamp && <p className="mt-1 text-xs text-red-400">{errors.timestamp.message}</p>}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  {createMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
