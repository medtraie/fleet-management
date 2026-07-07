'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterTenantSchema, RegisterTenant } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterTenant>({
    resolver: zodResolver(RegisterTenantSchema),
  });

  const onSubmit = async (data: RegisterTenant) => {
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/auth/register-tenant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Une erreur est survenue lors de l enregistrement.');
      }

      setSuccessMsg('Votre espace d entreprise a été créé avec succès ! Redirection vers la page de connexion...');
      
      // Attendre un peu avant de rediriger
      setTimeout(() => {
        router.push('/login');
      }, 3000);

    } catch (err: any) {
      setErrorMsg(err.message || 'Impossible d enregistrer votre espace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg space-y-8 glass-panel p-8 glass-card-hover">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-100 tracking-tight">
            Créer votre espace
          </h2>
          <p className="mt-2 text-center text-sm text-slate-400">
            Initialisez l environnement de gestion pour votre flotte
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-md bg-red-900/50 p-4 border border-red-800">
            <p className="text-sm text-red-200">{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div className="rounded-md bg-emerald-950/50 p-4 border border-emerald-800">
            <p className="text-sm text-emerald-200">{successMsg}</p>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4 rounded-md">
            
            {/* Section 1 : Entreprise */}
            <div className="border-b border-slate-800 pb-4 mb-4">
              <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
                Informations Entreprise
              </h3>
              
              <div className="space-y-4">
                <div>
                  <label htmlFor="companyName" className="block text-sm font-medium text-slate-300 mb-1">
                    Nom de la Société
                  </label>
                  <input
                    id="companyName"
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                    placeholder="Logistique SA"
                    {...register('companyName')}
                  />
                  {errors.companyName && (
                    <p className="mt-1 text-xs text-red-400">{errors.companyName.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="subdomain" className="block text-sm font-medium text-slate-300 mb-1">
                    Sous-domaine d'accès
                  </label>
                  <div className="flex rounded-md shadow-sm">
                    <input
                      id="subdomain"
                      type="text"
                      required
                      className="w-full rounded-l-md border border-r-0 border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                      placeholder="nom-espace"
                      {...register('subdomain')}
                    />
                    <span className="inline-flex items-center rounded-r-md border border-l-0 border-slate-800 bg-slate-800 px-3 text-slate-400 sm:text-sm">
                      .fleetgps.com
                    </span>
                  </div>
                  {errors.subdomain && (
                    <p className="mt-1 text-xs text-red-400">{errors.subdomain.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2 : Admin Profile */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
                Compte Administrateur
              </h3>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label htmlFor="firstName" className="block text-sm font-medium text-slate-300 mb-1">
                    Prénom
                  </label>
                  <input
                    id="firstName"
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                    placeholder="Jean"
                    {...register('firstName')}
                  />
                  {errors.firstName && (
                    <p className="mt-1 text-xs text-red-400">{errors.firstName.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="lastName" className="block text-sm font-medium text-slate-300 mb-1">
                    Nom
                  </label>
                  <input
                    id="lastName"
                    type="text"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                    placeholder="Dupont"
                    {...register('lastName')}
                  />
                  {errors.lastName && (
                    <p className="mt-1 text-xs text-red-400">{errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="adminEmail" className="block text-sm font-medium text-slate-300 mb-1">
                    Adresse Email professionnelle
                  </label>
                  <input
                    id="adminEmail"
                    type="email"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                    placeholder="admin@logistique.com"
                    {...register('adminEmail')}
                  />
                  {errors.adminEmail && (
                    <p className="mt-1 text-xs text-red-400">{errors.adminEmail.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="adminPassword" className="block text-sm font-medium text-slate-300 mb-1">
                    Mot de passe de sécurité
                  </label>
                  <input
                    id="adminPassword"
                    type="password"
                    required
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
                    placeholder="••••••••"
                    {...register('adminPassword')}
                  />
                  {errors.adminPassword && (
                    <p className="mt-1 text-xs text-red-400">{errors.adminPassword.message}</p>
                  )}
                </div>
              </div>
            </div>

          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative flex w-full justify-center rounded-md border border-transparent bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:bg-slate-800 disabled:text-slate-500 transition-colors"
            >
              {loading ? 'Création de l espace en cours...' : 'Créer mon espace'}
            </button>
          </div>
        </form>

        <div className="text-center mt-4">
          <p className="text-sm text-slate-400">
            Déjà enregistré ?{' '}
            <Link href="/login" className="font-medium text-emerald-500 hover:text-emerald-400">
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
