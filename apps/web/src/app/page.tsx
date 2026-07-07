import React from 'react';
import Link from 'next/link';

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-slate-50">
      {/* Navigation */}
      <nav className="flex justify-between items-center px-8 py-6 glass-panel mx-6 mt-6">
        <span className="text-xl font-bold tracking-wider text-emerald-400">GpsFleet</span>
        <div className="flex gap-4">
          <Link
            href="/login"
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Se connecter
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
          >
            Créer un espace
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 py-20 max-w-4xl mx-auto">
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-400 bg-clip-text text-transparent">
          Gestion de Flotte GPS <span className="text-emerald-500">Nouvelle Génération</span>
        </h1>
        <p className="mt-6 text-lg text-slate-400 max-w-2xl leading-relaxed">
          Suivez vos véhicules en temps réel, optimisez la consommation de carburant, planifiez la maintenance préventive et protégez vos trajets grâce au géofencing intelligent. Une plateforme Enterprise SaaS cloud-native.
        </p>

        <div className="mt-10 flex gap-4">
          <Link
            href="/register"
            className="rounded-md bg-emerald-600 px-6 py-3 text-base font-medium text-white hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-950/50"
          >
            Commencer l'essai gratuit
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-slate-800 bg-slate-900/50 px-6 py-3 text-base font-medium text-slate-200 hover:border-slate-700 transition-colors"
          >
            Démo en direct
          </Link>
        </div>

        {/* Feature Highlights */}
        <section className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-5xl">
          <div className="glass-panel p-6 text-left">
            <div className="w-10 h-10 rounded-md bg-emerald-900/50 flex items-center justify-center text-emerald-400 border border-emerald-800 mb-4">
              📍
            </div>
            <h3 className="text-lg font-bold text-slate-200">Suivi GPS Temps Réel</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Visualisation cartographique fluide à 60 FPS avec interpolation linéaire (LERP) des marqueurs et calculs spatiotemporels.
            </p>
          </div>
          <div className="glass-panel p-6 text-left">
            <div className="w-10 h-10 rounded-md bg-emerald-900/50 flex items-center justify-center text-emerald-400 border border-emerald-800 mb-4">
              ⛽
            </div>
            <h3 className="text-lg font-bold text-slate-200">Analyse de Carburant</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Algorithmes de surveillance avancés pour identifier instantanément les chutes de niveau suspectes et prévenir les vols.
            </p>
          </div>
          <div className="glass-panel p-6 text-left">
            <div className="w-10 h-10 rounded-md bg-emerald-900/50 flex items-center justify-center text-emerald-400 border border-emerald-800 mb-4">
              🛡️
            </div>
            <h3 className="text-lg font-bold text-slate-200">Isolation Multi-Tenant</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Données et configurations strictement séparées au niveau de la base de données via PostgreSQL Row-Level Security (RLS).
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center text-xs text-slate-600 border-t border-slate-900 mt-12">
        &copy; {new Date().getFullYear()} GpsFleet. Tous droits réservés. Plateforme de Classe Enterprise.
      </footer>
    </div>
  );
}
