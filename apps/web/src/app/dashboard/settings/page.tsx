'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface TenantSettings {
  logoUrl?: string;
  themeColorPrimary?: string;
  themeColorSecondary?: string;
  mapProvider?: string;
  smtpSenderName?: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulaire de configuration
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<TenantSettings>();

  // 1. Charger la configuration actuelle du Tenant
  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant-settings'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        router.push('/login');
        throw new Error('Non authentifié');
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/tenants/settings`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Impossible de charger les configurations.');
      }
      return response.json();
    },
  });

  // Remplir le formulaire dès que les données du tenant sont disponibles
  useEffect(() => {
    if (tenant && tenant.settings) {
      const settings = tenant.settings as TenantSettings;
      setValue('logoUrl', settings.logoUrl || '');
      setValue('themeColorPrimary', settings.themeColorPrimary || '#10b981');
      setValue('themeColorSecondary', settings.themeColorSecondary || '#0f172a');
      setValue('mapProvider', settings.mapProvider || 'osm');
      setValue('smtpSenderName', settings.smtpSenderName || '');
    }
  }, [tenant, setValue]);

  // 2. Mutation pour sauvegarder les configurations
  const updateMutation = useMutation({
    mutationFn: async (updatedSettings: TenantSettings) => {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/v1/tenants/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updatedSettings),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Erreur lors de la sauvegarde.');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-settings'] });
      setSuccessMsg('Configurations White-Label enregistrées avec succès !');
      setTimeout(() => setSuccessMsg(null), 3000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
      setTimeout(() => setErrorMsg(null), 5000);
    },
  });

  const onSubmit = (data: TenantSettings) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    updateMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Paramètres</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Configurations de l'Entreprise</h1>
        </div>
      </header>

      {/* Main Settings Card */}
      <div className="max-w-2xl mx-auto">
        <div className="glass-panel p-8 space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-xl font-bold text-slate-100">Personnalisation Marque Blanche (White-Label)</h2>
            <p className="text-xs text-slate-400 mt-1">
              Modifiez l'identité visuelle de votre portail et configurez vos intégrations système.
            </p>
          </div>

          {isLoading ? (
            <p className="text-slate-400 text-sm">Chargement des données entreprise...</p>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {successMsg && (
                <div className="rounded-md bg-emerald-950/50 p-4 border border-emerald-800 text-sm text-emerald-200">
                  {successMsg}
                </div>
              )}

              {errorMsg && (
                <div className="rounded-md bg-red-900/50 p-4 border border-red-800 text-sm text-red-200">
                  {errorMsg}
                </div>
              )}

              {/* Métadonnées de l'Entreprise (Read-only) */}
              <div className="grid grid-cols-2 gap-4 border-b border-slate-800 pb-6 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase">Raison Sociale</label>
                  <p className="text-sm font-medium text-slate-200 mt-1">{tenant?.name}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase">Sous-domaine réservé</label>
                  <p className="text-sm font-medium text-slate-200 mt-1">{tenant?.subdomain}.fleetgps.com</p>
                </div>
              </div>

              {/* Form Inputs */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">URL de votre logo d'entreprise</label>
                  <input
                    type="url"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="https://mon-entreprise.com/logo.png"
                    {...register('logoUrl')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Couleur Primaire (Thème)</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        className="w-10 h-10 rounded border border-slate-800 bg-transparent p-0 cursor-pointer"
                        {...register('themeColorPrimary')}
                      />
                      <input
                        type="text"
                        className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                        {...register('themeColorPrimary')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Couleur Secondaire (Backdrop)</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        className="w-10 h-10 rounded border border-slate-800 bg-transparent p-0 cursor-pointer"
                        {...register('themeColorSecondary')}
                      />
                      <input
                        type="text"
                        className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                        {...register('themeColorSecondary')}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Fournisseur de Cartes par Défaut</label>
                    <select
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      {...register('mapProvider')}
                    >
                      <option value="osm">OpenStreetMap (Standard gratuit)</option>
                      <option value="mapbox">Mapbox GL JS (Nécessite clé API)</option>
                      <option value="google">Google Maps (Nécessite clé API)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Nom Expéditeur SMTP (Emails)</label>
                    <input
                      type="text"
                      className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 sm:text-sm focus:border-emerald-500 focus:outline-none"
                      placeholder="Nom d'expéditeur personnalisé"
                      {...register('smtpSenderName')}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4 mt-6">
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-md bg-emerald-600 px-6 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-lg shadow-emerald-950/50"
                >
                  {updateMutation.isPending ? 'Sauvegarde...' : 'Sauvegarder les Paramètres'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
