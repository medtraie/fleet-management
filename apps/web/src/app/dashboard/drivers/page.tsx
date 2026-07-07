'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateDriverSchema, CreateDriver } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function DriversPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire d'enrôlement de chauffeur
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateDriver>({
    resolver: zodResolver(CreateDriverSchema),
    defaultValues: {
      status: 'available',
    },
  });

  // 1. Requête pour récupérer les chauffeurs
  const { data: drivers, isLoading, error } = useQuery({
    queryKey: ['drivers'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/drivers`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger la liste des chauffeurs.');
      }
      return response.json();
    },
  });

  // 2. Mutation pour créer un chauffeur
  const createMutation = useMutation({
    mutationFn: async (newDriver: CreateDriver) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/drivers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newDriver),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la création du chauffeur.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      reset();
      setShowModal(false);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // 3. Mutation pour supprimer un chauffeur (Soft Delete)
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/drivers/${id}`, {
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
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
    },
  });

  const onSubmit = (data: CreateDriver) => {
    setErrorMsg(null);
    createMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Chauffeurs</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Gestion des Chauffeurs</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Ajouter un Chauffeur
        </button>
      </header>

      {/* Table des chauffeurs */}
      <section className="glass-panel p-6">
        {isLoading ? (
          <p className="text-slate-400 text-sm">Chargement des chauffeurs...</p>
        ) : error ? (
          <p className="text-rose-400 text-sm">Erreur : {(error as Error).message}</p>
        ) : drivers && drivers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Numéro de Permis</th>
                  <th className="py-3 px-4 font-semibold">Téléphone</th>
                  <th className="py-3 px-4 font-semibold">Date d'Expiration</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {drivers.map((driver: any) => (
                  <tr key={driver.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-100">{driver.license_number}</td>
                    <td className="py-3 px-4">{driver.phone || 'Non renseigné'}</td>
                    <td className="py-3 px-4">
                      {driver.license_expiry ? new Date(driver.license_expiry).toLocaleDateString() : 'Non renseigné'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full bg-emerald-950/50 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-800">
                        {driver.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (confirm('Voulez-vous vraiment supprimer ce chauffeur ?')) {
                            deleteMutation.mutate(driver.id);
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
          <p className="text-slate-400 text-sm">Aucun chauffeur enregistré pour le moment.</p>
        )}
      </section>

      {/* Modal d'ajout de chauffeur */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Enregistrer un Chauffeur</h2>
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">Numéro de Permis de Conduire</label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="Ex: 14/AA/99999"
                    {...register('license_number')}
                  />
                  {errors.license_number && <p className="mt-1 text-xs text-red-400">{errors.license_number.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Téléphone de contact</label>
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="+33 6 12 34 56 78"
                    {...register('phone')}
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-400">{errors.phone.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Date d'Expiration du Permis</label>
                  <input
                    type="date"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('license_expiry')}
                  />
                  {errors.license_expiry && <p className="mt-1 text-xs text-red-400">{errors.license_expiry.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Statut initial</label>
                  <select
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('status')}
                  >
                    <option value="available">Disponible</option>
                    <option value="busy">En trajet</option>
                    <option value="off_duty">En repos</option>
                  </select>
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
