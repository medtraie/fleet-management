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
  const [showSidebar, setShowSidebar] = useState(true);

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
    <div className="flex h-screen w-screen bg-slate-950 overflow-hidden text-slate-100">
      {/* Sidebar de navigation verticale (Style GPSWOX) */}
      {showSidebar && (
        <aside className="w-64 h-full bg-slate-900/50 backdrop-blur-md border-r border-slate-800/80 flex flex-col justify-between z-20 shrink-0">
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
        {/* Bouton de bascule de la barre latérale avec effet de pulsation (Style 2026) */}
        <button
          onClick={() => setShowSidebar(prev => !prev)}
          className="absolute top-4 left-4 z-[999] bg-slate-900/90 backdrop-blur-md border border-slate-850 text-slate-200 hover:text-emerald-400 hover:border-emerald-500/60 p-2.5 rounded-xl cursor-pointer shadow-2xl transition-all duration-300 flex items-center justify-center group animate-pulse"
          style={{ animationDuration: '3s' }}
          title={showSidebar ? "Masquer la navigation" : "Afficher la navigation"}
        >
          <div className="relative w-5 h-5 flex items-center justify-center">
            {/* Flashing Ring & Core */}
            <span className="absolute w-6 h-6 rounded-full bg-emerald-500/20 animate-ping group-hover:bg-emerald-500/30"></span>
            <span className="absolute w-4 h-4 rounded-full bg-emerald-500/40 animate-pulse group-hover:bg-emerald-500/50"></span>
            <span className="relative z-10 text-xs font-semibold select-none transition-transform duration-300 group-hover:scale-110">
              {showSidebar ? "◀" : "☰"}
            </span>
          </div>
        </button>
        <MapView />
      </main>
    </div>
  );
}
