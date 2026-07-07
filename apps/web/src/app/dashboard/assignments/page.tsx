'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateAssignmentSchema, CreateAssignment } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AssignmentsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire d'affectation
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateAssignment>({
    resolver: zodResolver(CreateAssignmentSchema),
  });

  // 1. Charger la liste des affectations actives
  const { data: assignments, isLoading: isAssignmentsLoading, error: assignmentsError } = useQuery({
    queryKey: ['assignments'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/assignments`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger les affectations.');
      }
      return response.json();
    },
  });

  // 2. Charger les véhicules disponibles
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

  // 3. Charger les chauffeurs disponibles
  const { data: drivers } = useQuery({
    queryKey: ['drivers'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/drivers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return [];
      return response.json();
    },
  });

  // 4. Mutation pour créer une affectation
  const createMutation = useMutation({
    mutationFn: async (newAssignment: CreateAssignment) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/assignments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAssignment),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la création de l affectation.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      reset();
      setShowModal(false);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // 5. Mutation pour libérer / clôturer une affectation
  const releaseMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/assignments/${id}/release`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Erreur lors de la clôture de l affectation.');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });

  const onSubmit = (data: CreateAssignment) => {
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
            <span className="text-slate-200">Affectations</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Affectations Chauffeurs</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Assigner un Chauffeur
        </button>
      </header>

      {/* Table des affectations actives */}
      <section className="glass-panel p-6">
        {isAssignmentsLoading ? (
          <p className="text-slate-400 text-sm">Chargement des affectations...</p>
        ) : assignmentsError ? (
          <p className="text-rose-400 text-sm">Erreur : {(assignmentsError as Error).message}</p>
        ) : assignments && assignments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Véhicule</th>
                  <th className="py-3 px-4 font-semibold">Plaque d'Immatriculation</th>
                  <th className="py-3 px-4 font-semibold">Chauffeur (Permis)</th>
                  <th className="py-3 px-4 font-semibold">Téléphone Chauffeur</th>
                  <th className="py-3 px-4 font-semibold">Date d'Affectation</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {assignments.map((assignment: any) => (
                  <tr key={assignment.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-100">{assignment.vehicles?.name || 'Inconnu'}</td>
                    <td className="py-3 px-4">{assignment.vehicles?.license_plate || 'Inconnu'}</td>
                    <td className="py-3 px-4 font-medium text-slate-100">{assignment.drivers?.license_number || 'Inconnu'}</td>
                    <td className="py-3 px-4">{assignment.drivers?.phone || 'Non renseigné'}</td>
                    <td className="py-3 px-4">
                      {new Date(assignment.assigned_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (confirm('Voulez-vous vraiment libérer ce chauffeur de ce véhicule ?')) {
                            releaseMutation.mutate(assignment.id);
                          }
                        }}
                        className="text-xs text-amber-500 hover:text-amber-400 font-medium cursor-pointer"
                      >
                        Clôturer / Libérer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400 text-sm">Aucune affectation active pour le moment. Associez un chauffeur à une voiture !</p>
        )}
      </section>

      {/* Modal d'affectation */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Assigner un Chauffeur à un Véhicule</h2>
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">Sélectionner le Véhicule</label>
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

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Sélectionner le Chauffeur</label>
                  <select
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('driver_id')}
                  >
                    <option value="">-- Choisir un chauffeur --</option>
                    {drivers && drivers.map((d: any) => (
                      <option key={d.id} value={d.id}>
                        Permis : {d.license_number} {d.phone ? `(${d.phone})` : ''}
                      </option>
                    ))}
                  </select>
                  {errors.driver_id && <p className="mt-1 text-xs text-red-400">{errors.driver_id.message}</p>}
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
                  {createMutation.isPending ? 'Affectation...' : 'Assigner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
