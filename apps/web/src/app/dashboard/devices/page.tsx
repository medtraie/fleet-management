'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateGpsDeviceSchema, CreateGpsDevice } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function GpsDevicesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire d'enrôlement de boîtier GPS
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateGpsDevice>({
    resolver: zodResolver(CreateGpsDeviceSchema),
    defaultValues: {
      status: 'offline',
      vehicle_id: '',
    },
  });

  // 1. Charger la liste des boîtiers GPS
  const { data: devices, isLoading: isDevicesLoading, error: devicesError } = useQuery({
    queryKey: ['gps-devices'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/gps-devices`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger les boîtiers GPS.');
      }
      return response.json();
    },
  });

  // 2. Charger les véhicules pour pouvoir les lier
  const { data: vehicles } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/vehicles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) return [];
      return response.json();
    },
  });

  // 3. Mutation pour créer un boîtier GPS
  const createMutation = useMutation({
    mutationFn: async (newDevice: CreateGpsDevice) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/gps-devices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newDevice),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la création du boîtier.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gps-devices'] });
      reset();
      setShowModal(false);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // 4. Mutation pour supprimer un boîtier GPS (Hard delete)
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const response = await fetch(`${apiUrl}/api/v1/gps-devices/${id}`, {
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
      queryClient.invalidateQueries({ queryKey: ['gps-devices'] });
    },
  });

  const onSubmit = (data: CreateGpsDevice) => {
    setErrorMsg(null);
    createMutation.mutate(data);
  };

  const getVehicleName = (vehicleId: string) => {
    if (!vehicles) return 'Aucun';
    const vehicle = vehicles.find((v: any) => v.id === vehicleId);
    return vehicle ? `${vehicle.name} (${vehicle.license_plate})` : 'Aucun';
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Matériels GPS</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Boîtiers de Géolocalisation</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Ajouter un Boîtier
        </button>
      </header>

      {/* Table des boîtiers */}
      <section className="glass-panel p-6">
        {isDevicesLoading ? (
          <p className="text-slate-400 text-sm">Chargement des boîtiers GPS...</p>
        ) : devicesError ? (
          <p className="text-rose-400 text-sm">Erreur : {(devicesError as Error).message}</p>
        ) : devices && devices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Numéro IMEI</th>
                  <th className="py-3 px-4 font-semibold">Modèle</th>
                  <th className="py-3 px-4 font-semibold">Numéro SIM</th>
                  <th className="py-3 px-4 font-semibold">Véhicule Associé</th>
                  <th className="py-3 px-4 font-semibold">Statut Ingestion</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {devices.map((device: any) => (
                  <tr key={device.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-100">{device.imei}</td>
                    <td className="py-3 px-4">{device.model || 'Générique'}</td>
                    <td className="py-3 px-4">{device.phone_number || 'Non renseigné'}</td>
                    <td className="py-3 px-4">{getVehicleName(device.vehicle_id)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                        device.status === 'online'
                          ? 'bg-emerald-955/50 text-emerald-300 border-emerald-800'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}>
                        {device.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          if (confirm('Voulez-vous vraiment supprimer ce boîtier ?')) {
                            deleteMutation.mutate(device.id);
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
          <p className="text-slate-400 text-sm">Aucun boîtier GPS enregistré. Connectez-en un pour démarrer le suivi !</p>
        )}
      </section>

      {/* Modal d'ajout de boîtier */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg glass-panel p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-slate-100">Enregistrer un Tracker GPS</h2>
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">Numéro IMEI (15 chiffres)</label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="358976054..."
                    {...register('imei')}
                  />
                  {errors.imei && <p className="mt-1 text-xs text-red-400">{errors.imei.message}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Modèle du Traceur</label>
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="TK103, Teltonika FMB920..."
                    {...register('model')}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Numéro SIM Téléphone</label>
                  <input
                    type="text"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="+33 6 00 00 00 00"
                    {...register('phone_number')}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Associer immédiatement à un véhicule</label>
                  <select
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    {...register('vehicle_id')}
                  >
                    <option value="">Aucun - Garder disponible</option>
                    {vehicles && vehicles.map((v: any) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.license_plate})
                      </option>
                    ))}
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
