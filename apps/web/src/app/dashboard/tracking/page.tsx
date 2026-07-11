'use client';

import React from 'react';
import dynamic from 'next/dynamic';

// Chargement dynamique du composant MapView (côté client uniquement)
const MapView = dynamic(() => import('../../components/map-view'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-slate-900">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-slate-400 text-sm animate-pulse">Chargement de la cartographie temps réel...</p>
      </div>
    </div>
  ),
});

export default function TrackingPage() {
  return (
    <div className="w-screen h-screen overflow-hidden bg-slate-950">
      <MapView />
    </div>
  );
}
