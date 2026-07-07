'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function DashboardPage() {
  const router = useRouter();

  // Requête TanStack Query pour charger la flotte de véhicules
  const { data: vehicles, error, isLoading } = useQuery({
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
        if (response.status === 401) {
          localStorage.removeItem('access_token');
          router.push('/login');
        }
        throw new Error('Impossible de charger la flotte de véhicules.');
      }

      return response.json();
    },
  });

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Navigation & Header */}
      <header className="glass-panel p-4 mb-8">
        <div className="flex justify-between items-center border-b border-slate-800 pb-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100 tracking-wide">GpsFleet Console</h1>
            <p className="text-sm text-slate-400">Plateforme Enterprise Multi-Tenant</p>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Déconnexion
          </button>
        </div>

        {/* Menu de Navigation Horizontal */}
        <nav className="flex flex-wrap gap-2 text-sm">
          <Link
            href="/dashboard"
            className="rounded bg-emerald-600/20 text-emerald-400 border border-emerald-800/40 px-3 py-1.5 font-medium hover:bg-emerald-600/30 transition-colors"
          >
            🏠 Accueil
          </Link>
          <Link
            href="/dashboard/tracking"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            📍 Suivi Live
          </Link>
          <Link
            href="/dashboard/vehicles"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            🚚 Véhicules
          </Link>
          <Link
            href="/dashboard/drivers"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            👤 Chauffeurs
          </Link>
          <Link
            href="/dashboard/devices"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            📟 Traceurs GPS
          </Link>
          <Link
            href="/dashboard/assignments"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            🔗 Affectations
          </Link>
          <Link
            href="/dashboard/maintenance"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            🔧 Maintenance
          </Link>
          <Link
            href="/dashboard/fuel"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            ⛽ Carburant
          </Link>
          <Link
            href="/dashboard/alerts"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            ⚠️ Alertes
          </Link>
          <Link
            href="/dashboard/settings"
            className="rounded bg-slate-900 border border-slate-800 px-3 py-1.5 font-medium hover:border-slate-700 transition-colors"
          >
            ⚙️ Paramètres
          </Link>
        </nav>
      </header>

      {/* Grid des statistiques globales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Véhicules Actifs</h3>
          <p className="text-3xl font-bold text-emerald-500 mt-2">
            {isLoading ? '...' : vehicles?.length || 0}
          </p>
        </div>
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Alertes Actives</h3>
          <p className="text-3xl font-bold text-rose-500 mt-2">0</p>
        </div>
        <div className="glass-panel p-6">
          <h3 className="text-slate-400 text-sm font-medium uppercase">Taux d'allumage</h3>
          <p className="text-3xl font-bold text-amber-500 mt-2">0%</p>
        </div>
      </div>

      {/* Liste de la Flotte */}
      <section className="glass-panel p-6">
        <h2 className="text-xl font-bold text-slate-100 mb-4">Liste des Véhicules</h2>

        {isLoading ? (
          <p className="text-slate-400 text-sm">Chargement de la flotte...</p>
        ) : error ? (
          <p className="text-rose-400 text-sm">Erreur de chargement : {(error as Error).message}</p>
        ) : vehicles && vehicles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm text-slate-200">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-3 px-4 font-semibold">Nom</th>
                  <th className="py-3 px-4 font-semibold">Plaque d'immatriculation</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {vehicles.map((vehicle: any) => (
                  <tr key={vehicle.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-100">{vehicle.name}</td>
                    <td className="py-3 px-4">{vehicle.license_plate}</td>
                    <td className="py-3 px-4 capitalize">{vehicle.type}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full bg-emerald-955/50 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-800">
                        {vehicle.status}
                      </span>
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
    </div>
  );
}
