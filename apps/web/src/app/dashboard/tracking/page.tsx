'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

// Chargement dynamique du composant MapView (côté client uniquement car Leaflet manipule window/document)
const MapView = dynamic(() => import('../../components/map-view'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[600px] flex items-center justify-center bg-slate-900 border border-slate-800 rounded-lg">
      <p className="text-slate-400 text-sm animate-pulse">Chargement du moteur cartographique WebGL...</p>
    </div>
  ),
});

export default function TrackingPage() {
  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 glass-panel p-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/dashboard" className="hover:text-emerald-400">Dashboard</Link>
            <span>/</span>
            <span className="text-slate-200">Suivi en direct</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Cartographie Temps Réel</h1>
        </div>
      </header>

      {/* Carte Leaflet */}
      <main className="w-full">
        <MapView />
      </main>
    </div>
  );
}
