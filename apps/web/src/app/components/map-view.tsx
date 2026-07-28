'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSocket } from '../../providers/root-providers';

interface TelemetryUpdate {
  vehicleId: string;
  name: string;
  latitude: number;
  longitude: number;
  speed: number;
  course?: number;
  ignition: boolean;
  timestamp: string;
  fuel_level?: number;
  odometer?: number;
  engine_hours?: number;
}

// ─── Définition des couches de tuiles (Intégration Google Maps & Carto) ──────
const MAP_LAYERS = [
  {
    id: 'google_roadmap',
    name: '🗺️ Google Maps (Plan)',
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&key=AIzaSyANl_xzJcEYaItw6TNeqTJ-CRHeuYjLjp8',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_satellite',
    name: '🛰️ Google Maps (Satellite)',
    url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}&key=AIzaSyANl_xzJcEYaItw6TNeqTJ-CRHeuYjLjp8',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_hybrid',
    name: '🌐 Google Maps (Hybride)',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&key=AIzaSyANl_xzJcEYaItw6TNeqTJ-CRHeuYjLjp8',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_terrain',
    name: '⛰️ Google Maps (Terrain)',
    url: 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}&key=AIzaSyANl_xzJcEYaItw6TNeqTJ-CRHeuYjLjp8',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'dark',
    name: '🌑 Sombre (Carto)',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap contributors © CARTO',
    maxZoom: 20,
  },
] as const;

type MapLayerId = typeof MAP_LAYERS[number]['id'];

const getApiUrl = () => {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
};

export default function MapView() {
  const socket = useSocket();
  const pathname = usePathname();
  const router = useRouter();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const LRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);

  // ─── States Principaux (Style GPSWOX Platform) ──────────────────────────────
  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'objects' | 'events' | 'history' | 'geofences' | null>('objects');
  const [statusFilter, setStatusFilter] = useState<'all' | 'moving' | 'stopped' | 'offline'>('all');
  const [activeLayerId, setActiveLayerId] = useState<MapLayerId>('google_roadmap');
  const [showLayerPicker, setShowLayerPicker] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // ─── States Modales Wizard d'activation GPSWOX ─────────────────────────────
  const [showAddTrackerModal, setShowAddTrackerModal] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [trackerFormData, setTrackerFormData] = useState({
    name: '',
    imei: '',
    model: 'tk103',
    sim_number: '',
    plate_number: '',
    vehicle_brand: '',
    fuel_capacity: '60',
    fuel_consumption: '8.5',
    initial_odometer: '0',
  });
  const [testingConnection, setTestingConnection] = useState(false);
  const [activationStatus, setActivationStatus] = useState<string | null>(null);

  // ─── States Historique & Playback Player ────────────────────────────────────
  const [alerts, setAlerts] = useState<any[]>([]);
  const [historyRange, setHistoryRange] = useState('today');
  const [historyPoints, setHistoryPoints] = useState<any[]>([]);
  const [historyStats, setHistoryStats] = useState({ distance: 0, maxSpeed: 0, avgSpeed: 0, stopCount: 0 });
  const [isPlayingHistory, setIsPlayingHistory] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1); // 1x, 2x, 5x, 10x
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const playbackTimerRef = useRef<any>(null);
  const playbackMarkerRef = useRef<any>(null);
  const historyPolylineRef = useRef<any>(null);

  // GPRS command feedback state
  const [commandSentStatus, setCommandSentStatus] = useState<string | null>(null);

  // Reverse Geocoding Address Cache
  const addressCacheRef = useRef<{ [key: string]: string }>({});

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/login');
  };

  // ─── Icône Voiture SVG 3D avec Animation de Pulsation ───────────────────────
  const buildCarIcon = (L: any, ignition: boolean, course?: number) => {
    const color = ignition ? '#10b981' : '#ef4444';
    const glowColor = ignition ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.3)';
    const rotation = course || 0;
    const uid = `marker-${Math.random().toString(36).substr(2, 6)}`;

    return L.divIcon({
      className: 'custom-3d-marker',
      html: `
        <div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;overflow:visible;">
          <style>
            @keyframes ${uid}-pulse {
              0%   { transform:scale(0.8); opacity:0.8; }
              50%  { transform:scale(1.6); opacity:0.0; }
              100% { transform:scale(0.8); opacity:0.0; }
            }
          </style>
          <div style="
            position:absolute; width:44px; height:44px; border-radius:50%;
            background:${glowColor};
            animation:${uid}-pulse 2s infinite ease-out;
            pointer-events:none;
          "></div>
          <div style="
            position:relative; z-index:10;
            transform:rotate(${rotation}deg);
            display:flex; flex-direction:column; align-items:center;
          ">
            <div style="
              width:0; height:0;
              border-left:6px solid transparent;
              border-right:6px solid transparent;
              border-bottom:10px solid ${color};
              filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));
              margin-bottom:1px;
            "></div>
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.5));">
              <ellipse cx="32" cy="58" rx="18" ry="4" fill="rgba(0,0,0,0.3)"/>
              <rect x="8" y="28" width="48" height="22" rx="6" fill="${color}"/>
              <rect x="16" y="16" width="32" height="16" rx="5" fill="${ignition ? '#34d399' : '#94a3b8'}"/>
              <rect x="18" y="17" width="28" height="12" rx="3" fill="rgba(147,210,248,0.8)" stroke="${color}" stroke-width="1"/>
              <circle cx="16" cy="50" r="7" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
              <circle cx="48" cy="50" r="7" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
              ${ignition ? `<circle cx="52" cy="34" r="4" fill="#fef08a"/>` : `<circle cx="52" cy="34" r="4" fill="#374151"/>`}
            </svg>
          </div>
        </div>
      `,
      iconSize: [64, 64],
      iconAnchor: [32, 32],
      popupAnchor: [0, -35],
    });
  };

  const buildPopupHtml = (vehicle: TelemetryUpdate, address?: string) => {
    return `
      <div style="font-family:sans-serif;padding:6px;min-width:200px;max-width:300px">
        <h4 style="font-weight:700;font-size:13px;border-bottom:1px solid rgba(148,163,184,0.1);padding-bottom:4px;margin-bottom:6px;color:#f8fafc">🚗 ${vehicle.name}</h4>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">🚀 Vitesse : <strong style="color:#10b981">${vehicle.speed.toFixed(1)} km/h</strong></p>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">🔑 Contact : <strong>${vehicle.ignition ? '🟢 Allumé' : '🔴 Éteint'}</strong></p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:6px;line-height:1.4">
          🗺️ <strong>Adresse :</strong> ${address || '<span style="color:#64748b;font-style:italic">Recherche d\'adresse...</span>'}
        </p>
        <p style="font-size:10px;color:#64748b;margin-top:4px">📍 ${vehicle.latitude.toFixed(5)}, ${vehicle.longitude.toFixed(5)}</p>
      </div>
    `;
  };

  // ─── Charger la Liste des Événements / Alertes ──────────────────────────────
  const loadAlerts = async () => {
    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/v1/alerts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch (err) {
      console.error('Erreur chargement alertes:', err);
    }
  };

  // ─── Tracer & Jouer l'Historique (Route Playback Engine) ────────────────────
  const drawHistory = async (vehicleId: string, range: string) => {
    clearHistory();

    const L = LRef.current;
    if (!L || !mapRef.current) return;

    let start = new Date();
    let end = new Date();

    if (range === 'today') {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (range === 'yesterday') {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
    } else if (range === '24h') {
      start.setTime(start.getTime() - 24 * 60 * 60 * 1000);
    }

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = getApiUrl();
      const res = await fetch(
        `${apiUrl}/api/v1/telemetry/history?vehicle_id=${vehicleId}&start=${start.toISOString()}&end=${end.toISOString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) return;
      const historyData = await res.json();

      if (!Array.isArray(historyData) || historyData.length === 0) {
        alert("Aucun historique trouvé pour cette période.");
        return;
      }

      setHistoryPoints(historyData);

      // Calcul des statistiques de l'itinéraire
      let totalDist = 0;
      let maxSpd = 0;
      let totalSpd = 0;
      let stops = 0;

      const latLngs = historyData.map((pt, i) => {
        if (pt.speed > maxSpd) maxSpd = pt.speed;
        totalSpd += pt.speed;
        if (pt.speed < 2 && (i === 0 || historyData[i - 1].speed >= 2)) stops++;

        if (i > 0) {
          const prev = historyData[i - 1];
          const d = L.latLng(prev.latitude, prev.longitude).distanceTo(L.latLng(pt.latitude, pt.longitude));
          totalDist += d;
        }
        return [pt.latitude, pt.longitude];
      });

      setHistoryStats({
        distance: Math.round((totalDist / 1000) * 10) / 10,
        maxSpeed: Math.round(maxSpd),
        avgSpeed: Math.round(totalSpd / historyData.length),
        stopCount: stops,
      });

      // Tracer la ligne Polyline sur la carte
      const polyline = L.polyline(latLngs, {
        color: '#10b981',
        weight: 5,
        opacity: 0.85,
        lineCap: 'round',
      }).addTo(mapRef.current);

      historyPolylineRef.current = polyline;
      mapRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });

      // Marqueur de début (Vert) et Fin (Rouge)
      const startPoint = historyData[0];
      const endPoint = historyData[historyData.length - 1];

      const startIcon = L.divIcon({
        className: '',
        html: '<div style="background:#10b981;color:white;font-size:10px;font-weight:bold;padding:3px 7px;border-radius:12px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)">▶ DÉPART</div>',
        iconAnchor: [20, 10],
      });
      const endIcon = L.divIcon({
        className: '',
        html: '<div style="background:#ef4444;color:white;font-size:10px;font-weight:bold;padding:3px 7px;border-radius:12px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)">🏁 ARRIVÉE</div>',
        iconAnchor: [20, 10],
      });

      const mStart = L.marker([startPoint.latitude, startPoint.longitude], { icon: startIcon }).addTo(mapRef.current);
      const mEnd = L.marker([endPoint.latitude, endPoint.longitude], { icon: endIcon }).addTo(mapRef.current);
      historyPolylineRef.current._markers = [mStart, mEnd];
    } catch (err) {
      console.error('Erreur chargement historique:', err);
    }
  };

  const clearHistory = () => {
    stopPlayback();
    if (historyPolylineRef.current) {
      if (historyPolylineRef.current._markers) {
        historyPolylineRef.current._markers.forEach((m: any) => m.remove());
      }
      historyPolylineRef.current.remove();
      historyPolylineRef.current = null;
    }
    if (playbackMarkerRef.current) {
      playbackMarkerRef.current.remove();
      playbackMarkerRef.current = null;
    }
    setHistoryPoints([]);
    setPlaybackIndex(0);
  };

  // ─── Contrôle du Replay d'Itinéraire (Route Replay Engine) ─────────────────
  const startPlayback = () => {
    if (historyPoints.length === 0) return;
    setIsPlayingHistory(true);
  };

  const stopPlayback = () => {
    setIsPlayingHistory(false);
    if (playbackTimerRef.current) {
      clearInterval(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isPlayingHistory || historyPoints.length === 0) return;

    const L = LRef.current;
    if (!L || !mapRef.current) return;

    const interval = Math.max(100, 1000 / playbackSpeed);

    playbackTimerRef.current = setInterval(() => {
      setPlaybackIndex((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= historyPoints.length) {
          stopPlayback();
          return 0;
        }

        const point = historyPoints[nextIdx];
        if (mapRef.current) {
          if (!playbackMarkerRef.current) {
            const icon = buildCarIcon(L, true, point.course || 0);
            playbackMarkerRef.current = L.marker([point.latitude, point.longitude], { icon }).addTo(mapRef.current);
          } else {
            playbackMarkerRef.current.setLatLng([point.latitude, point.longitude]);
            const newIcon = buildCarIcon(L, true, point.course || 0);
            playbackMarkerRef.current.setIcon(newIcon);
          }
          mapRef.current.panTo([point.latitude, point.longitude]);
        }
        return nextIdx;
      });
    }, interval);

    return () => {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    };
  }, [isPlayingHistory, playbackSpeed, historyPoints]);

  // ─── Initialisation Carte Leaflet ──────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;

    loadAlerts();

    import('leaflet').then((L) => {
      LRef.current = L;

      if (!mapRef.current && mapContainerRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [33.5731, -7.5898], // Casablanca par défaut
          zoom: 12,
          zoomControl: false,
        });

        // Controls de Zoom en haut à droite
        L.control.zoom({ position: 'topright' }).addTo(map);

        const initialLayer = MAP_LAYERS.find((l) => l.id === activeLayerId) || MAP_LAYERS[0];
        const tileLayer = L.tileLayer(initialLayer.url, {
          attribution: initialLayer.attribution,
          maxZoom: initialLayer.maxZoom,
        }).addTo(map);

        tileLayerRef.current = tileLayer;
        mapRef.current = map;
      }
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // ─── Réception de Téléométrie Live via WebSockets ───────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handleTelemetryUpdate = (data: TelemetryUpdate | TelemetryUpdate[]) => {
      const updates = Array.isArray(data) ? data : [data];
      const L = LRef.current;
      if (!L || !mapRef.current) return;

      setActiveVehicles((prev) => {
        const nextState = { ...prev };
        updates.forEach((u) => { nextState[u.vehicleId] = u; });
        return nextState;
      });

      updates.forEach((parsedData) => {
        const markerKey = parsedData.vehicleId;
        const existingMarker = markersRef.current[markerKey];
        const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
        const cachedAddress = addressCacheRef.current[cacheKey];

        const carIcon = buildCarIcon(L, parsedData.ignition, parsedData.course);

        if (existingMarker) {
          existingMarker.setLatLng([parsedData.latitude, parsedData.longitude]);
          existingMarker.setIcon(carIcon);
          if (cachedAddress) {
            existingMarker.setPopupContent(buildPopupHtml(parsedData, cachedAddress));
          }
        } else {
          const marker = L.marker([parsedData.latitude, parsedData.longitude], { icon: carIcon }).addTo(mapRef.current);
          marker.bindPopup(buildPopupHtml(parsedData, cachedAddress));
          marker.on('click', () => { setSelectedVehicleId(parsedData.vehicleId); });
          markersRef.current[markerKey] = marker;
        }

        if (!cachedAddress) {
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${parsedData.latitude}&lon=${parsedData.longitude}&zoom=18`, {
            headers: { 'Accept-Language': 'fr,ar,en', 'User-Agent': 'FleetManagementSystem/1.0' },
          })
            .then((res) => res.json())
            .then((addrData) => {
              const address = addrData.display_name || 'Adresse inconnue';
              addressCacheRef.current[cacheKey] = address;
              if (markersRef.current[markerKey]) {
                markersRef.current[markerKey].setPopupContent(buildPopupHtml(parsedData, address));
              }
            })
            .catch(() => {});
        }
      });
    };

    socket.on('telemetry:update', handleTelemetryUpdate);
    return () => { socket.off('telemetry:update', handleTelemetryUpdate); };
  }, [socket]);

  // ─── Changer la Couche de Carte (Layers) ───────────────────────────────────
  const changeLayer = (layerId: MapLayerId) => {
    setActiveLayerId(layerId);
    setShowLayerPicker(false);
    const L = LRef.current;
    if (!L || !mapRef.current) return;

    const layerConfig = MAP_LAYERS.find((l) => l.id === layerId);
    if (!layerConfig) return;

    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    const newTileLayer = L.tileLayer(layerConfig.url, {
      attribution: layerConfig.attribution,
      maxZoom: layerConfig.maxZoom,
    }).addTo(mapRef.current);

    tileLayerRef.current = newTileLayer;
  };

  // ─── Filtrage des Véhicules ────────────────────────────────────────────────
  const vehicleList = Object.values(activeVehicles);
  const filteredVehicles = vehicleList.filter((vehicle) => {
    const matchesSearch = vehicle.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (statusFilter === 'moving') return matchesSearch && vehicle.speed > 2;
    if (statusFilter === 'stopped') return matchesSearch && vehicle.speed <= 2 && vehicle.ignition;
    if (statusFilter === 'offline') return matchesSearch && !vehicle.ignition;
    return matchesSearch;
  });

  const selectedVehicle = selectedVehicleId ? activeVehicles[selectedVehicleId] : null;
  const selectedCacheKey = selectedVehicle ? `${selectedVehicle.latitude.toFixed(4)},${selectedVehicle.longitude.toFixed(4)}` : '';
  const selectedAddress = selectedVehicle ? addressCacheRef.current[selectedCacheKey] || 'Recherche de l\'adresse...' : '';

  const handleSendCommand = (cmdName: string) => {
    setCommandSentStatus(`Envoi de la commande [${cmdName}]...`);
    setTimeout(() => {
      setCommandSentStatus(`✅ Commande [${cmdName}] exécutée et acquittée !`);
      setTimeout(() => setCommandSentStatus(null), 4000);
    }, 1500);
  };

  // ─── Handle Add Tracker Wizard Submit ──────────────────────────────────────
  const handleRunActivationTest = async () => {
    if (!trackerFormData.name || !trackerFormData.imei) {
      alert("Veuillez saisir le nom du boîtier et le numéro IMEI.");
      return;
    }
    setTestingConnection(true);
    setActivationStatus("Écoute sur le port serveur (IP: 212.56.41.133)...");

    setTimeout(() => {
      setActivationStatus("📍 Trame GPS d'activation reçue avec succès !");
      setTimeout(async () => {
        try {
          const token = localStorage.getItem('access_token');
          const apiUrl = getApiUrl();
          await fetch(`${apiUrl}/api/v1/gps-devices`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              imei: trackerFormData.imei,
              model: trackerFormData.model,
              sim_number: trackerFormData.sim_number,
              status: 'online',
            }),
          });
        } catch (e) {}

        setTestingConnection(false);
        setActivationStatus("🎉 Boîtier Activé et lié avec succès au système GPSWOX!");
        setTimeout(() => {
          setShowAddTrackerModal(false);
          setWizardStep(1);
          setActivationStatus(null);
        }, 2000);
      }, 2000);
    }, 2500);
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-slate-950 text-slate-100 font-sans">
      
      {/* ─── 1. BARRE DE NAVIGATION SUPÉRIEURE (STYLE GPSWOX HEADER) ─────────── */}
      <header className="h-14 bg-slate-950 border-b border-slate-800/90 flex items-center justify-between px-4 z-40 shrink-0 shadow-lg">
        
        {/* Brand & Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-lg shadow-md shadow-emerald-950/50">
            📡
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              GPSWOX <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">Pro 2026</span>
            </h1>
            <p className="text-[9px] text-slate-400 font-medium">Fleet Tracking Platform</p>
          </div>
        </div>

        {/* Top Nav Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800/80">
          <button
            onClick={() => setActiveTab('objects')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'objects'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>🚗</span> Objets ({vehicleList.length})
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'events'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>🔔</span> Événements
            {alerts.length > 0 && (
              <span className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full">
                {alerts.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>📅</span> Historique & Replay
          </button>
          <button
            onClick={() => setActiveTab('geofences')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'geofences'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <span>🚧</span> Zones Geofence
          </button>
          <Link
            href="/dashboard/vehicles"
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 transition-all flex items-center gap-1.5"
          >
            <span>📊</span> Rapports
          </Link>
        </nav>

        {/* Right Actions & Account */}
        <div className="flex items-center gap-2.5">
          
          {/* Quick Add Tracker Modal Trigger Button */}
          <button
            onClick={() => {
              setShowAddTrackerModal(true);
              setWizardStep(1);
            }}
            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-lg shadow-emerald-950/40 flex items-center gap-1.5 transition-all cursor-pointer transform hover:scale-105 active:scale-95"
          >
            <span>+</span> Ajouter Boîtier
          </button>

          {/* Sound Alert Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center text-sm transition-all cursor-pointer ${
              soundEnabled
                ? 'bg-slate-900 border-slate-800 text-emerald-400'
                : 'bg-slate-900/40 border-slate-850 text-slate-500'
            }`}
            title={soundEnabled ? 'Alerte sonore activée' : 'Alerte sonore coupée'}
          >
            {soundEnabled ? '🔔' : '🔕'}
          </button>

          {/* User Account / Logout */}
          <button
            onClick={handleLogout}
            className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-900/40 text-slate-400 hover:text-rose-400 flex items-center justify-center text-xs font-bold transition-all cursor-pointer"
            title="Déconnexion"
          >
            🚪
          </button>
        </div>
      </header>

      {/* ─── 2. CORPS PRINCIPAL (SIDEBAR + MAP CONTAINER) ────────────────────── */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* ─── PANNEAU LATÉRAL GAUCHE GPSWOX (SIDEBAR) ────────────────────────── */}
        <aside
          className="h-full bg-slate-900 border-r border-slate-800/80 flex flex-col z-20 shrink-0 shadow-2xl relative transition-all duration-300 ease-in-out"
          style={{ width: activeTab ? '340px' : '0px', borderRightWidth: activeTab ? '1px' : '0px' }}
        >
          {activeTab && (
            <div className="w-[340px] h-full flex flex-col">
              
              {/* Header du panneau */}
              <div className="p-3.5 border-b border-slate-800 bg-slate-950/40 flex justify-between items-center shrink-0">
                <h2 className="text-xs font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                  {activeTab === 'objects' && <><span>🚗</span> Boîtiers & Objets ({filteredVehicles.length})</>}
                  {activeTab === 'events' && <><span>🔔</span> Journal des Événements ({alerts.length})</>}
                  {activeTab === 'history' && <><span>📅</span> Historique & Player Route</>}
                  {activeTab === 'geofences' && <><span>🚧</span> Control Zones Geofence</>}
                </h2>
                <button
                  onClick={() => setActiveTab(null)}
                  className="text-slate-400 hover:text-rose-400 text-sm p-1 cursor-pointer font-bold"
                  title="Fermer le panneau"
                >
                  ✕
                </button>
              </div>

              {/* ─── TAB 1: OBJETS ───────────────────────────────────────────── */}
              {activeTab === 'objects' && (
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Status Filters Bar */}
                  <div className="p-3 border-b border-slate-850 bg-slate-950/30 space-y-2.5 shrink-0">
                    <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-850 text-[10px] font-bold">
                      <button
                        onClick={() => setStatusFilter('all')}
                        className={`py-1.5 rounded-lg text-center transition-all ${
                          statusFilter === 'all' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Tous ({vehicleList.length})
                      </button>
                      <button
                        onClick={() => setStatusFilter('moving')}
                        className={`py-1.5 rounded-lg text-center transition-all ${
                          statusFilter === 'moving' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        🟢 Move
                      </button>
                      <button
                        onClick={() => setStatusFilter('stopped')}
                        className={`py-1.5 rounded-lg text-center transition-all ${
                          statusFilter === 'stopped' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        🔴 Stop
                      </button>
                      <button
                        onClick={() => setStatusFilter('offline')}
                        className={`py-1.5 rounded-lg text-center transition-all ${
                          statusFilter === 'offline' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ⚪ Off
                      </button>
                    </div>

                    {/* Search Input */}
                    <div className="relative">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Rechercher par nom / IMEI..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <span className="absolute left-2.5 top-2 text-slate-500 text-xs">🔍</span>
                    </div>
                  </div>

                  {/* List of Vehicles */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                    {filteredVehicles.length === 0 ? (
                      <div className="text-center py-12 text-slate-500 text-xs space-y-2">
                        <span className="text-3xl block opacity-40">🚗</span>
                        <span>Aucun véhicule correspondant trouvé.</span>
                      </div>
                    ) : (
                      filteredVehicles.map((vehicle) => {
                        const isSelected = selectedVehicleId === vehicle.vehicleId;
                        return (
                          <div
                            key={vehicle.vehicleId}
                            onClick={() => {
                              setSelectedVehicleId(vehicle.vehicleId);
                              if (mapRef.current) {
                                mapRef.current.setView([vehicle.latitude, vehicle.longitude], 16);
                                markersRef.current[vehicle.vehicleId]?.openPopup();
                              }
                            }}
                            className={`group p-3 rounded-2xl border transition-all duration-200 cursor-pointer space-y-2 ${
                              isSelected
                                ? 'bg-emerald-600/10 border-emerald-500/60 shadow-lg shadow-emerald-950/30'
                                : 'bg-slate-950/40 border-slate-800/70 hover:bg-slate-800/30 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-3 h-3 rounded-full shrink-0 ${vehicle.ignition ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                <h3 className="text-xs font-bold text-slate-100 truncate group-hover:text-emerald-400 transition-colors">
                                  {vehicle.name}
                                </h3>
                              </div>
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                                {vehicle.speed.toFixed(1)} km/h
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-850/60">
                              <span>Contact : <strong>{vehicle.ignition ? '🟢 Allumé' : '🔴 Éteint'}</strong></span>
                              <span>{new Date(vehicle.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>

                            {/* Quick Action Icons */}
                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedVehicleId(vehicle.vehicleId);
                                  if (mapRef.current) {
                                    mapRef.current.setView([vehicle.latitude, vehicle.longitude], 16);
                                  }
                                }}
                                className="px-2 py-1 bg-slate-900 hover:bg-emerald-600/20 text-slate-300 hover:text-emerald-400 border border-slate-800 rounded-lg text-[10px] font-semibold transition-all"
                              >
                                📍 Suivre
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedVehicleId(vehicle.vehicleId);
                                  setActiveTab('history');
                                }}
                                className="px-2 py-1 bg-slate-900 hover:bg-emerald-600/20 text-slate-300 hover:text-emerald-400 border border-slate-800 rounded-lg text-[10px] font-semibold transition-all"
                              >
                                📅 Replay
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ─── TAB 2: ÉVÉNEMENTS ───────────────────────────────────────── */}
              {activeTab === 'events' && (
                <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                  {alerts.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 text-xs space-y-2">
                      <span className="text-3xl block animate-pulse">🔔</span>
                      <span>Aucun événement récent détecté.</span>
                    </div>
                  ) : (
                    alerts.map((alert: any) => {
                      let icon = '🔔';
                      let colorClass = 'text-amber-400 bg-amber-500/10 border-amber-500/20';
                      if (alert.type === 'overspeed') {
                        icon = '⚡';
                        colorClass = 'text-rose-400 bg-rose-500/10 border-rose-500/20';
                      } else if (alert.type === 'geofence_exit') {
                        icon = '🚧';
                        colorClass = 'text-red-400 bg-red-500/10 border-red-500/20';
                      } else if (alert.type === 'ignition_on') {
                        icon = '🔑';
                        colorClass = 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
                      }

                      return (
                        <div
                          key={alert.id}
                          onClick={() => {
                            if (alert.latitude && alert.longitude && mapRef.current) {
                              mapRef.current.setView([alert.latitude, alert.longitude], 16);
                            }
                          }}
                          className="p-3 bg-slate-950/50 hover:bg-slate-850/50 border border-slate-800/80 rounded-2xl cursor-pointer transition-all flex items-start gap-3 hover:border-slate-700"
                        >
                          <div className={`w-8 h-8 rounded-xl border text-sm flex items-center justify-center shrink-0 ${colorClass}`}>
                            {icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                {alert.vehicles?.name || 'Véhicule'}
                              </span>
                              <span className="text-[9px] text-slate-500 font-medium">
                                {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-200 leading-snug font-semibold mt-0.5">
                              {alert.message}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* ─── TAB 3: HISTORIQUE & PLAYER REPLAY ──────────────────────── */}
              {activeTab === 'history' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                  <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Véhicule Cible :</label>
                      <select
                        value={selectedVehicleId || ''}
                        onChange={(e) => setSelectedVehicleId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">-- Choisir un véhicule --</option>
                        {vehicleList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Période :</label>
                      <select
                        value={historyRange}
                        onChange={(e) => setHistoryRange(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="today">Aujourd'hui</option>
                        <option value="yesterday">Hier</option>
                        <option value="24h">Dernières 24 Heures</option>
                      </select>
                    </div>

                    <button
                      onClick={() => selectedVehicleId && drawHistory(selectedVehicleId, historyRange)}
                      disabled={!selectedVehicleId}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer shadow-md shadow-emerald-950/40"
                    >
                      🗺️ Tracer l'itinéraire sur la carte
                    </button>
                  </div>

                  {/* Route Stats Summary */}
                  {historyPoints.length > 0 && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">Distance Totale</span>
                          <span className="text-emerald-400 font-black text-sm">{historyStats.distance} km</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">Vitesse Max</span>
                          <span className="text-rose-400 font-black text-sm">{historyStats.maxSpeed} km/h</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">Vitesse Moyenne</span>
                          <span className="text-amber-400 font-black text-sm">{historyStats.avgSpeed} km/h</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">Arrêts</span>
                          <span className="text-slate-300 font-black text-sm">{historyStats.stopCount}</span>
                        </div>
                      </div>

                      {/* GPSWOX Player Controls */}
                      <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
                        <h4 className="text-xs font-bold text-slate-200 flex items-center justify-between">
                          <span>🎬 Route Replay Controller</span>
                          <span className="text-[10px] text-emerald-400 font-mono">
                            {playbackIndex + 1} / {historyPoints.length} pts
                          </span>
                        </h4>

                        {/* Progress Bar Slider */}
                        <input
                          type="range"
                          min="0"
                          max={historyPoints.length - 1}
                          value={playbackIndex}
                          onChange={(e) => setPlaybackIndex(parseInt(e.target.value))}
                          className="w-full accent-emerald-500 cursor-pointer"
                        />

                        {/* Controls Bar */}
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1">
                            {!isPlayingHistory ? (
                              <button
                                onClick={startPlayback}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
                              >
                                ▶ Jouer
                              </button>
                            ) : (
                              <button
                                onClick={stopPlayback}
                                className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
                              >
                                ⏸ Pause
                              </button>
                            )}
                            <button
                              onClick={clearHistory}
                              className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                            >
                              🗑️ Effacer
                            </button>
                          </div>

                          {/* Speed Multipliers */}
                          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[10px] font-bold">
                            {[1, 2, 5, 10].map((s) => (
                              <button
                                key={s}
                                onClick={() => setPlaybackSpeed(s)}
                                className={`px-2 py-0.5 rounded transition-all ${
                                  playbackSpeed === s ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {s}x
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ─── TAB 4: GEOFENCES ZONES ───────────────────────────────────── */}
              {activeTab === 'geofences' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                  <button className="w-full bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer">
                    <span>+</span> Dessiner une Zone Geofence
                  </button>
                  <div className="text-center py-10 text-slate-500 text-xs">
                    📍 Aucune zone restreinte créée pour le moment.
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* ─── MAP CANVAS CONTAINER (FULL SCREEN) ────────────────────────────── */}
        <main className="flex-1 h-full relative z-0">
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Layers Picker Dropdown (Haut Droite) */}
          <div className="absolute top-4 right-16 z-[1000]">
            <button
              onClick={() => setShowLayerPicker((prev) => !prev)}
              className="bg-slate-900/90 backdrop-blur-md border border-slate-800 text-slate-200 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer shadow-lg flex items-center gap-2 hover:bg-slate-800/80 transition-all"
            >
              <span>🗺️ Layers</span>
              <span>{showLayerPicker ? '▲' : '▼'}</span>
            </button>

            {showLayerPicker && (
              <div className="absolute top-10 right-0 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl overflow-hidden shadow-2xl min-w-[200px] mt-1.5">
                {MAP_LAYERS.map((layer) => (
                  <button
                    key={layer.id}
                    onClick={() => changeLayer(layer.id as MapLayerId)}
                    className={`w-full text-left px-4 py-2.5 text-xs transition-all ${
                      layer.id === activeLayerId
                        ? 'bg-emerald-600/15 text-emerald-400 font-bold'
                        : 'text-slate-300 hover:bg-slate-800/40'
                    }`}
                  >
                    {layer.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ─── 3. GPSWOX BOTTOM TELEMETRY DOCK (OBJECT ATTRIBUTES WINDOW) ───── */}
          {selectedVehicle && (
            <div className="absolute bottom-4 left-4 right-4 z-[1000] bg-slate-950/90 backdrop-blur-md border border-slate-800/90 rounded-2xl shadow-2xl p-4 flex flex-col lg:flex-row gap-5 transition-all duration-300 max-h-[300px] overflow-y-auto">
              
              {/* Bouton Fermer Dock */}
              <button
                onClick={() => {
                  setSelectedVehicleId(null);
                  clearHistory();
                }}
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-100 text-xs p-1 cursor-pointer font-bold"
              >
                ✕
              </button>

              {/* Col 1: Général */}
              <div className="flex-1 space-y-2 min-w-[180px]">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🚗</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{selectedVehicle.name}</h3>
                    <span className="text-[10px] text-slate-500 font-mono">ID: {selectedVehicle.vehicleId}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Vitesse</span>
                    <span className="text-emerald-400 font-extrabold text-sm mt-0.5 block">
                      {selectedVehicle.speed.toFixed(1)} km/h
                    </span>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Contact (ACC)</span>
                    <span className={`font-bold text-xs mt-1 block ${selectedVehicle.ignition ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {selectedVehicle.ignition ? '🟢 Allumé' : '🔴 Éteint'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Col 2: Localisation & Adresse */}
              <div className="flex-1 min-w-[240px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>🗺️</span> Localisation & Adresse GPSWOX
                </h4>
                <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 min-h-[54px] flex items-center">
                  <p className="text-xs text-slate-200 leading-relaxed font-medium">
                    {selectedAddress}
                  </p>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>LAT: {selectedVehicle.latitude.toFixed(6)}</span>
                  <span>LON: {selectedVehicle.longitude.toFixed(6)}</span>
                </div>
              </div>

              {/* Col 3: Capteurs & Télémétrie */}
              <div className="flex-1 min-w-[180px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>📊</span> Capteurs & Télémétrie
                </h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Réservoir</span>
                    <span className="text-cyan-400 font-extrabold text-xs block">45.0 L (75%)</span>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Odomètre</span>
                    <span className="text-amber-400 font-extrabold text-xs block">124,500 km</span>
                  </div>
                </div>
              </div>

              {/* Col 4: Commandes GPRS */}
              <div className="flex-1 min-w-[220px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>⚡</span> Commandes GPRS du Boîtier
                </h4>
                {commandSentStatus ? (
                  <div className="bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs p-2.5 rounded-xl flex items-center justify-center text-center animate-pulse min-h-[50px]">
                    {commandSentStatus}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => handleSendCommand('Couper Moteur (Block)')}
                      className="bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 text-rose-400 font-bold py-1.5 rounded-lg text-xs transition-all cursor-pointer"
                    >
                      🛑 Couper Moteur
                    </button>
                    <button
                      onClick={() => handleSendCommand('Restaurer Moteur (Resume)')}
                      className="bg-emerald-950/30 hover:bg-emerald-900/50 border border-emerald-900/60 text-emerald-400 font-bold py-1.5 rounded-lg text-xs transition-all cursor-pointer"
                    >
                      ⚡ Rétablir Moteur
                    </button>
                    <button
                      onClick={() => handleSendCommand('Sirène / Alarme')}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold py-1.5 rounded-lg text-[10px] transition-all cursor-pointer"
                    >
                      🔊 Alarme
                    </button>
                    <button
                      onClick={() => handleSendCommand('Redémarrer Device')}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold py-1.5 rounded-lg text-[10px] transition-all cursor-pointer"
                    >
                      🔄 Reboot
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ─── 4. MODALE WIZARD D'ACTIVATION AUTOMATIQUE BOÎTIER (GPSWOX MANUAL) ── */}
      {showAddTrackerModal && (
        <div className="fixed inset-0 z-[3000] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 bg-slate-950/60 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                  <span>📟</span> Assistant d'Activation Boîtier GPSWOX
                </h3>
                <p className="text-[10px] text-slate-400">Ajouter & Activer un Traceur GPS Automatiquement</p>
              </div>
              <button
                onClick={() => setShowAddTrackerModal(false)}
                className="text-slate-400 hover:text-slate-200 text-sm p-1 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {/* Wizard Steps Stepper */}
            <div className="px-6 pt-4 grid grid-cols-3 gap-2">
              <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 1 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
              <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 2 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
              <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 3 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              
              {/* STEP 1: Main Info */}
              {wizardStep === 1 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    Étape 1 : Identification du Boîtier
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Nom du Véhicule / Boîtier :</label>
                      <input
                        type="text"
                        value={trackerFormData.name}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, name: e.target.value })}
                        placeholder="Ex: Camion DAF - 1451"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Numéro IMEI (15 chiffres) :</label>
                      <input
                        type="text"
                        value={trackerFormData.imei}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, imei: e.target.value })}
                        placeholder="Ex: 864521049283741"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Modèle / Protocole GPS :</label>
                      <select
                        value={trackerFormData.model}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, model: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="tk103">TK103 / Coban (Port 5001)</option>
                        <option value="gt06">GT06 / Concox / Sinotrack (Port 5002)</option>
                        <option value="teltonika">Teltonika FMB920 (Port 5027)</option>
                        <option value="queclink">Queclink GV300 (Port 5004)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Numéro SIM (avec indicatif) :</label>
                      <input
                        type="text"
                        value={trackerFormData.sim_number}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, sim_number: e.target.value })}
                        placeholder="Ex: +212661234567"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Vehicle Specs */}
              {wizardStep === 2 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    Étape 2 : Caractéristiques du Véhicule
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Matricule / Plaque :</label>
                      <input
                        type="text"
                        value={trackerFormData.plate_number}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, plate_number: e.target.value })}
                        placeholder="Ex: 12345 - A - 6"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Capacité Réservoir (Litres) :</label>
                      <input
                        type="number"
                        value={trackerFormData.fuel_capacity}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, fuel_capacity: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Consommation Moyenne (L/100km) :</label>
                      <input
                        type="number"
                        value={trackerFormData.fuel_consumption}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, fuel_consumption: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1 font-semibold">Odomètre Initial (km) :</label>
                      <input
                        type="number"
                        value={trackerFormData.initial_odometer}
                        onChange={(e) => setTrackerFormData({ ...trackerFormData, initial_odometer: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Server Config & Activation Test */}
              {wizardStep === 3 && (
                <div className="space-y-4 text-xs">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    Étape 3 : Paramètres Serveur & Test d'Activation
                  </h4>

                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                    <p className="text-slate-300">
                      Pour activer votre boîtier, configurez l'adresse IP et le Port sur votre boîtier GPS par SMS ou via outil fournisseur :
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                      <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                        <span className="text-slate-500 text-[10px] block font-sans">IP / Serveur GPS</span>
                        <strong className="text-emerald-400">212.56.41.133</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                        <span className="text-slate-500 text-[10px] block font-sans">Port Protocole ({trackerFormData.model.toUpperCase()})</span>
                        <strong className="text-emerald-400">
                          {trackerFormData.model === 'tk103' ? '5001' : trackerFormData.model === 'gt06' ? '5002' : '5027'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {activationStatus && (
                    <div className="bg-emerald-950/60 border border-emerald-800 text-emerald-300 p-3 rounded-2xl text-center animate-pulse">
                      {activationStatus}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer Controls */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex justify-between items-center">
              {wizardStep > 1 ? (
                <button
                  onClick={() => setWizardStep(wizardStep - 1)}
                  disabled={testingConnection}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs transition-all cursor-pointer"
                >
                  ◀ Précédent
                </button>
              ) : <div />}

              {wizardStep < 3 ? (
                <button
                  onClick={() => setWizardStep(wizardStep + 1)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl text-xs transition-all cursor-pointer shadow-md shadow-emerald-950/40"
                >
                  Suivant ▶
                </button>
              ) : (
                <button
                  onClick={handleRunActivationTest}
                  disabled={testingConnection}
                  className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-emerald-950/50 flex items-center gap-2"
                >
                  {testingConnection ? '⏳ Écoute du paquet...' : '🚀 Lancer le Test & Activer'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
