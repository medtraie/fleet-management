'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateVehicleSchema, CreateVehicle, VehicleType, VehicleStatus } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function VehiclesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire d'enregistrement de véhicule
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateVehicle>({
    resolver: zodResolver(CreateVehicleSchema),
    defaultValues: {
      type: 'car',
      status: 'active',
      odometer_offset: 0,
    },
  });

  // 1. Requête pour récupérer les véhicules
  const { data: vehicles, isLoading, error } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/vehicles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger la flotte.');
      }
      return response.json();
    },
  });

  // 2. Mutation pour créer un véhicule
  const createMutation = useMutation({
    mutationFn: async (newVehicle: CreateVehicle) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/vehicles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newVehicle),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la création du véhicule.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      reset();
      setShowModal(false);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // 3. Mutation pour supprimer un véhicule (Soft Delete)
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/vehicles/${id}`, {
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
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });

  const onSubmit = (data: CreateVehicle) => {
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
            <span className="text-slate-200">Véhicules</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Gestion de la Flotte</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Ajouter un Véhicule
        </button>
      </header>

      {/* Table de la flotte */}
      <section className="glass-panel p-6">
        {isLoading ? (
          <p className="text-slate-400 text-sm">Chargement des véhicules...</p>
        ) : error ? (
          <p className="text-rose-400 text-sm">Erreur : {(error as Error).message}</p>
        ) : vehicles && vehicles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Nom</th>
                  <th className="py-3 px-4 font-semibold">Immatriculation</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {vehicles.map((vehicle: any) => (
                  <tr key={vehicle.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-100">{vehicle.name}</td>
                    <td className="py-3 px-4">{vehicle.license_plate}</td>
                    <td className="py-3 px-4 capitalize">{vehicle.type}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full bg-emerald-950/50 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-800">
                        {vehicle.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (confirm('Voulez-vous vraiment supprimer ce véhicule ?')) {
                            deleteMutation.mutate(vehicle.id);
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
          <p className="text-slate-400 text-sm">Aucun véhicule enregistré dans votre flotte.</p>
        )}
      </section>

      {/* Modal d'ajout de véhicule */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Enregistrer un Véhicule</h2>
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nom du Véhicule</label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="Camion A-12"
                    {...register('name')}
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Plaque d'Immatriculation</label>
                  <input
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="AA-123-AA"
                    {...register('license_plate')}
                  />
                  {errors.license_plate && <p className="mt-1 text-xs text-red-400">{errors.license_plate.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Type de Véhicule</label>
                  <select
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('type')}
                  >
                    <option value="car">Voiture</option>
                    <option value="truck">Camion</option>
                    <option value="van">Fourgonnette</option>
                    <option value="motorcycle">Moto</option>
                    <option value="trailer">Remorque</option>
                    <option value="heavy_machinery">Engin de Chantier</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Numéro de VIN (17 caract.)</label>
                  <input
                    type="text"
                    maxLength={17}
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="17 caractères"
                    {...register('vin')}
                  />
                  {errors.vin && <p className="mt-1 text-xs text-red-400">{errors.vin.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Marque</label>
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="Volvo, Renault..."
                    {...register('make')}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Modèle</label>
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="FH16, Master..."
                    {...register('model')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Capacité Carburant (L)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="400"
                    {...register('fuel_capacity', { valueAsNumber: true })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Ajustement Kilométrage (km)</label>
                  <input
                    type="number"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="12000"
                    {...register('odometer_offset', { valueAsNumber: true })}
                  />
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
