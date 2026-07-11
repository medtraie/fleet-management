'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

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
  const pathname = usePathname();
  const router = useRouter();
  // Sidebar CACHÉE par défaut — s'ouvre au clic sur le bouton pulsant
  const [showSidebar, setShowSidebar] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/login');
  };

  const navLinks = [
    { href: '/dashboard', label: 'Tableau de bord', icon: '🏠' },
    { href: '/dashboard/tracking', label: 'Suivi Live', icon: '📍' },
    { href: '/dashboard/vehicles', label: 'Véhicules', icon: '🚚' },
    { href: '/dashboard/drivers', label: 'Chauffeurs', icon: '👤' },
    { href: '/dashboard/devices', label: 'Traceurs GPS', icon: '📟' },
    { href: '/dashboard/assignments', label: 'Affectations', icon: '🔗' },
    { href: '/dashboard/maintenance', label: 'Maintenance', icon: '🔧' },
    { href: '/dashboard/fuel', label: 'Carburant', icon: '⛽' },
    { href: '/dashboard/alerts', label: 'Alertes', icon: '⚠️' },
    { href: '/dashboard/settings', label: 'Paramètres', icon: '⚙️' },
  ];

  return (
    <div className="flex h-screen w-screen bg-slate-950 overflow-hidden text-slate-100 relative">

      {/* ─── Bouton Bascule Flottant sur le bord gauche ─────────────────────── */}
      {/* FIXED position : complètement indépendant de la disposition flex.     */}
      {/* z-[9999] garantit visibilité au-dessus du panel MapView (z-[1000]).   */}
      <button
        onClick={() => setShowSidebar(prev => !prev)}
        className="fixed top-1/2 -translate-y-1/2 z-[9999] cursor-pointer group"
        title={showSidebar ? 'Masquer la navigation' : 'Afficher la navigation'}
        style={{ left: showSidebar ? '256px' : '0px', transition: 'left 0.3s ease' }}
      >
        <div className="relative flex flex-col items-center justify-center w-8 h-20 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 border-l-0 rounded-r-xl shadow-2xl hover:bg-slate-800 hover:border-emerald-500/60 transition-all duration-300">
          {/* Point de pulsation GPS en haut */}
          <span className="absolute right-1 top-2.5 w-2.5 h-2.5 rounded-full bg-emerald-500 opacity-70 animate-ping"></span>
          <span className="absolute right-1 top-2.5 w-2 h-2 rounded-full bg-emerald-400"></span>
          {/* Icône */}
          <span className="text-slate-300 group-hover:text-emerald-400 transition-colors text-base font-bold select-none">
            {showSidebar ? '◀' : '▶'}
          </span>
          {/* Label vertical MENU */}
          <span
            className="absolute bottom-2 text-[8px] font-bold text-slate-500 group-hover:text-emerald-500 transition-colors select-none tracking-widest"
            style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)' }}
          >
            MENU
          </span>
        </div>
      </button>

      {/* ─── Sidebar Navigation ─── */}
      {showSidebar && (
        <aside className="w-64 h-full bg-slate-900/95 backdrop-blur-md border-r border-slate-800/80 flex flex-col justify-between z-[9998] shrink-0 shadow-2xl">
          <div>
            {/* Logo Brand */}
            <div className="p-6 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🌐</span>
                <div>
                  <h1 className="text-lg font-bold text-slate-100 tracking-wider">GpsFleet</h1>
                  <p className="text-[10px] text-emerald-400 uppercase font-semibold tracking-widest">Live Platform</p>
                </div>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-180px)]">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-emerald-600/15 text-emerald-400 border-l-4 border-emerald-500 pl-3'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-base">{link.icon}</span>
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Footer info & Logout */}
          <div className="p-4 border-t border-slate-800/80 space-y-3">
            <div className="flex items-center gap-2 px-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-xs text-slate-400">Services GPRS Connectés</span>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800/80 border border-slate-700/60 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-700/80 hover:text-white transition-all cursor-pointer"
            >
              🚪 Déconnexion
            </button>
          </div>
        </aside>
      )}

      {/* Zone Cartographique Full Screen */}
      <main className="flex-1 h-full relative overflow-hidden bg-slate-950">
        <MapView />
      </main>
    </div>
  );
}
