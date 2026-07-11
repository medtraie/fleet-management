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
}

// ─── Définition des couches de tuiles disponibles (Intégration Google Maps) ──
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

  // States principaux
  const [showSidebar, setShowSidebar] = useState(true);
  const [showNavDropdown, setShowNavDropdown] = useState(false);
  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'objects' | 'events' | 'history' | null>('objects');
  const [activeLayerId, setActiveLayerId] = useState<MapLayerId>('google_roadmap'); // Google Maps par défaut
  const [showLayerPicker, setShowLayerPicker] = useState(false);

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

  // Historique & Alertes
  const [alerts, setAlerts] = useState<any[]>([]);
  const [historyRange, setHistoryRange] = useState('today');
  const [historyPathLength, setHistoryPathLength] = useState(0);
  const historyPolylineRef = useRef<any>(null);
  const historyMarkersRef = useRef<any[]>([]);

  // Simulation
  const [commandSentStatus, setCommandSentStatus] = useState<string | null>(null);

  // Cache d'adresses
  const addressCacheRef = useRef<{ [key: string]: string }>({});

  // ─── Template Popups (style moderne) ────────────────────────────────────────
  const buildPopupHtml = (vehicle: TelemetryUpdate, address?: string) => {
    return `
      <div style="font-family:sans-serif;padding:6px;min-width:200px;max-width:300px">
        <h4 style="font-weight:700;font-size:13px;border-bottom:1px solid rgba(148,163,184,0.1);padding-bottom:4px;margin-bottom:6px;color:#f8fafc">🚗 ${vehicle.name}</h4>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">🚀 Vitesse : <strong style="color:#10b981">${vehicle.speed.toFixed(1)} km/h</strong></p>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">🔑 Contact : <strong>${vehicle.ignition ? '🟢 Allumé' : '⚪ Éteint'}</strong></p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:6px;line-height:1.4">
          🗺️ <strong>Adresse :</strong> ${address || '<span style="color:#64748b;font-style:italic">Recherche de l\'adresse...</span>'}
        </p>
        <p style="font-size:10px;color:#64748b;margin-top:4px">📍 ${vehicle.latitude.toFixed(5)}, ${vehicle.longitude.toFixed(5)}</p>
        <p style="font-size:9px;color:#64748b">🕐 ${new Date(vehicle.timestamp).toLocaleTimeString()}</p>
      </div>
    `;
  };

  // ─── Icône Voiture SVG 3D avec animation de pulsation (Traceur) ──────────────
  const buildCarIcon = (L: any, ignition: boolean, course?: number) => {
    const color = ignition ? '#10b981' : '#64748b';
    const glowColor = ignition ? 'rgba(16,185,129,0.5)' : 'rgba(100,116,139,0.3)';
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
            @keyframes ${uid}-pulse2 {
              0%   { transform:scale(1.0); opacity:0.5; }
              50%  { transform:scale(2.0); opacity:0.0; }
              100% { transform:scale(1.0); opacity:0.0; }
            }
          </style>
          <!-- Anneau de pulsation externe (lent) -->
          <div style="
            position:absolute; width:48px; height:48px; border-radius:50%;
            background:${glowColor};
            animation:${uid}-pulse2 2.5s infinite ease-out;
            pointer-events:none;
          "></div>
          <!-- Anneau de pulsation interne (rapide) -->
          <div style="
            position:absolute; width:36px; height:36px; border-radius:50%;
            background:${glowColor};
            animation:${uid}-pulse 1.8s infinite ease-out;
            pointer-events:none;
          "></div>
          <!-- Corps principal de l'icône avec rotation directionnelle -->
          <div style="
            position:relative; z-index:10;
            transform:rotate(${rotation}deg);
            display:flex; flex-direction:column; align-items:center;
          ">
            <!-- Flèche de direction -->
            <div style="
              width:0; height:0;
              border-left:6px solid transparent;
              border-right:6px solid transparent;
              border-bottom:10px solid ${color};
              filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));
              margin-bottom:1px;
            "></div>
            <!-- Corps SVG de la voiture -->
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.5));">
              <!-- Ombre portée -->
              <ellipse cx="32" cy="58" rx="18" ry="4" fill="rgba(0,0,0,0.3)"/>
              <!-- Corps principal -->
              <rect x="8" y="28" width="48" height="22" rx="6" fill="${color}"/>
              <!-- Toit de la voiture -->
              <rect x="16" y="16" width="32" height="16" rx="5" fill="${ignition ? '#34d399' : '#94a3b8'}"/>
              <!-- Pare-brise avant -->
              <rect x="18" y="17" width="28" height="12" rx="3" fill="rgba(147,210,248,0.8)" stroke="${color}" stroke-width="1"/>
              <!-- Roues -->
              <circle cx="16" cy="50" r="7" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
              <circle cx="48" cy="50" r="7" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
              <circle cx="16" cy="50" r="3" fill="#64748b"/>
              <circle cx="48" cy="50" r="3" fill="#64748b"/>
              <!-- Phares avant (allumés si ignition) -->
              ${ignition ? `
              <circle cx="52" cy="34" r="4" fill="#fef08a" opacity="0.95"/>
              <circle cx="52" cy="34" r="6" fill="rgba(254,240,138,0.3)"/>
              ` : `<circle cx="52" cy="34" r="4" fill="#374151"/>`}
              <!-- Feux arrière -->
              <circle cx="12" cy="34" r="3" fill="${ignition ? '#ef4444' : '#374151'}"/>
              <!-- Badge central (indicateur de vitesse/statut) -->
              <circle cx="32" cy="39" r="5" fill="rgba(0,0,0,0.4)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [64, 64],
      iconAnchor: [32, 32],
      popupAnchor: [0, -35],
    });
  };

  // ─── Charger les Alertes (Evénements) ───────────────────────────────────────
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

  // ─── Tracer l'historique sur la carte ────────────────────────────────────────
  const drawHistory = async (vehicleId: string, range: string) => {
    clearHistory();

    const L = LRef.current;
    if (!L || !mapRef.current) return;

    let start = new Date();
    let end = new Date();

    if (range === 'today') {
      start.setHours(0, 0, 0, 0);
      // Set to the end of today to prevent clock drift issues from hiding recent points
      end.setHours(23, 59, 59, 999);
    } else if (range === 'yesterday') {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
    } else if (range === '24h') {
      start.setDate(start.getDate() - 1);
      // Set to the end of today to prevent clock drift issues from hiding recent points
      end.setHours(23, 59, 59, 999);
    }

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = getApiUrl();
      const res = await fetch(
        `${apiUrl}/api/v1/telemetry/${vehicleId}/history?start=${start.toISOString()}&end=${end.toISOString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.ok) {
        const telemetryPoints = await res.json();
        if (!telemetryPoints || telemetryPoints.length === 0) {
          alert("Aucun historique de trajet trouvé pour cette période.");
          return;
        }

        const latLngs = telemetryPoints.map((pt: any) => [pt.latitude, pt.longitude] as [number, number]);

        // Tracer la ligne brisée en pointillés
        const polyline = L.polyline(latLngs, {
          color: '#10b981',
          weight: 4,
          opacity: 0.85,
          dashArray: '8, 12',
        }).addTo(mapRef.current);

        historyPolylineRef.current = polyline;
        setHistoryPathLength(latLngs.length);

        // Point de départ (Vert)
        const startMarker = L.circleMarker(latLngs[0], {
          radius: 8,
          color: '#10b981',
          fillColor: '#10b981',
          fillOpacity: 1,
          weight: 2,
        }).addTo(mapRef.current).bindPopup("🏁 <strong>Départ de l'itinéraire</strong>");

        // Point d'arrivée (Rouge)
        const endMarker = L.circleMarker(latLngs[latLngs.length - 1], {
          radius: 8,
          color: '#ef4444',
          fillColor: '#ef4444',
          fillOpacity: 1,
          weight: 2,
        }).addTo(mapRef.current).bindPopup("🛑 <strong>Arrivée de l'itinéraire</strong>");

        historyMarkersRef.current.push(startMarker, endMarker);

        // Zoomer sur l'itinéraire complet
        mapRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });
      }
    } catch (err) {
      console.error('Erreur dessin historique:', err);
    }
  };

  const clearHistory = () => {
    if (historyPolylineRef.current) {
      mapRef.current.removeLayer(historyPolylineRef.current);
      historyPolylineRef.current = null;
    }
    historyMarkersRef.current.forEach(m => mapRef.current.removeLayer(m));
    historyMarkersRef.current = [];
    setHistoryPathLength(0);
  };

  // ─── Initialisation Carte & Données ─────────────────────────────────────────
  useEffect(() => {
    const initLeaflet = async () => {
      const L = await import('leaflet');
      import('leaflet/dist/leaflet.css');
      LRef.current = L;

      // Fix icônes Leaflet
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      if (mapContainerRef.current && !mapRef.current) {
        // Initialiser la carte sans contrôles de zoom à gauche
        mapRef.current = L.map(mapContainerRef.current, {
          zoomControl: false,
        }).setView([31.7917, -7.0926], 6);

        // Ajouter le zoom à droite
        L.control.zoom({ position: 'topright' }).addTo(mapRef.current);

        // Couche par défaut: Google Maps Roadmap
        const defaultLayer = MAP_LAYERS.find(l => l.id === 'google_roadmap')!;
        tileLayerRef.current = L.tileLayer(defaultLayer.url, {
          attribution: defaultLayer.attribution,
          maxZoom: defaultLayer.maxZoom,
        }).addTo(mapRef.current);

        // Charger les géofences & les dernières positions connues
        try {
          const token = localStorage.getItem('access_token');
          const apiUrl = getApiUrl();
          
          // 1. Géofences
          const geoResponse = await fetch(`${apiUrl}/api/v1/geofences`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (geoResponse.ok) {
            const geofences = await geoResponse.json();
            geofences.forEach((geo: any) => {
              if (geo.type === 'circle') {
                const [lng, lat] = geo.geom.coordinates;
                L.circle([lat, lng], {
                  radius: parseFloat(geo.radius_meters),
                  color: '#10b981',
                  fillColor: '#10b981',
                  fillOpacity: 0.1,
                  weight: 2,
                }).addTo(mapRef.current).bindPopup(`Zone : <strong>${geo.name}</strong>`);
              } else if (geo.type === 'polygon') {
                const latLngs = geo.geom.coordinates[0].map(([lng, lat]: [number, number]) => [lat, lng]);
                L.polygon(latLngs, {
                  color: '#10b981',
                  fillColor: '#10b981',
                  fillOpacity: 0.1,
                  weight: 2,
                }).addTo(mapRef.current).bindPopup(`Zone : <strong>${geo.name}</strong>`);
              }
            });
          }

          // 2. Dernières positions (Initialisation)
          const posResponse = await fetch(`${apiUrl}/api/v1/telemetry/latest`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (posResponse.ok) {
            const latestPositions: TelemetryUpdate[] = await posResponse.json();
            const initialVehicles: { [key: string]: TelemetryUpdate } = {};
            
            latestPositions.forEach(pos => {
              initialVehicles[pos.vehicleId] = pos;

              const position: [number, number] = [pos.latitude, pos.longitude];
              const cacheKey = `${pos.latitude.toFixed(4)},${pos.longitude.toFixed(4)}`;
              const cachedAddress = addressCacheRef.current[cacheKey];
              const popupContent = buildPopupHtml(pos, cachedAddress);

              // Créer le marqueur 3D directionnel
              const icon = buildCarIcon(L, pos.ignition, pos.course);

              const marker = L.marker(position, { icon })
                .addTo(mapRef.current)
                .bindPopup(popupContent);

              marker.on('click', () => {
                setSelectedVehicleId(pos.vehicleId);
              });

              markersRef.current[pos.vehicleId] = marker;

              // Charger l'adresse Nominatim en arrière-plan
              if (!cachedAddress) {
                fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.latitude}&lon=${pos.longitude}&zoom=18`, {
                  headers: {
                    'Accept-Language': 'fr,ar,en',
                    'User-Agent': 'FleetManagementSystem/1.0'
                  }
                })
                  .then(res => res.json())
                  .then(addrData => {
                    const address = addrData.display_name || 'Adresse inconnue';
                    addressCacheRef.current[cacheKey] = address;
                    if (markersRef.current[pos.vehicleId]) {
                      markersRef.current[pos.vehicleId].setPopupContent(buildPopupHtml(pos, address));
                    }
                  })
                  .catch(err => console.error('Geocoding error:', err));
              }
            });

            setActiveVehicles(initialVehicles);

            // Ajuster zoom
            if (latestPositions.length > 0) {
              const bounds = latestPositions.map(pos => [pos.latitude, pos.longitude] as [number, number]);
              mapRef.current.fitBounds(bounds, { maxZoom: 14, padding: [50, 50] });
            }
          }
        } catch (err) {
          console.error('Erreur chargement initialisations:', err);
        }
      }
    };

    initLeaflet();
    loadAlerts();

    // Rafraîchir les alertes toutes les 15 secondes
    const alertInterval = setInterval(loadAlerts, 15000);

    return () => {
      clearInterval(alertInterval);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      if (historyPolylineRef.current) {
        historyPolylineRef.current = null;
      }
      historyMarkersRef.current = [];
    };
  }, []);

  // ─── Couches de cartes changeur ──────────────────────────────────────────────
  const changeLayer = (layerId: MapLayerId) => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    const layer = MAP_LAYERS.find(l => l.id === layerId);
    if (!layer) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    tileLayerRef.current = L.tileLayer(layer.url, {
      attribution: layer.attribution,
      maxZoom: layer.maxZoom,
    }).addTo(map);

    tileLayerRef.current.setZIndex(0);
    setActiveLayerId(layerId);
    setShowLayerPicker(false);
  };

  // ─── Bruit / Mises à jour en direct WebSockets ──────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handleTelemetryUpdate = (data: any) => {
      const parsedData: TelemetryUpdate = {
        vehicleId: data.vehicleId || data.vehicle_id,
        name: data.name || 'Véhicule',
        latitude: parseFloat(data.latitude),
        longitude: parseFloat(data.longitude),
        speed: parseFloat(data.speed || 0),
        course: data.course ? parseFloat(data.course) : undefined,
        ignition: !!data.ignition,
        timestamp: data.timestamp,
      };

      setActiveVehicles(prev => ({ ...prev, [parsedData.vehicleId]: parsedData }));

      const L = LRef.current;
      const map = mapRef.current;

      if (L && map) {
        const markerKey = parsedData.vehicleId;
        const position: [number, number] = [parsedData.latitude, parsedData.longitude];

        const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
        const cachedAddress = addressCacheRef.current[cacheKey];

        const popupContent = buildPopupHtml(parsedData, cachedAddress);

        if (markersRef.current[markerKey]) {
          markersRef.current[markerKey].setLatLng(position);
          markersRef.current[markerKey].setPopupContent(popupContent);
          // Mettre à jour l'icône 3D directionnelle
          markersRef.current[markerKey].setIcon(buildCarIcon(L, parsedData.ignition, parsedData.course));
        } else {
          // Créer l'icône voiture 3D
          const icon = buildCarIcon(L, parsedData.ignition, parsedData.course);

          const marker = L.marker(position, { icon })
            .addTo(map)
            .bindPopup(popupContent);

          marker.on('click', () => {
            setSelectedVehicleId(parsedData.vehicleId);
          });

          markersRef.current[markerKey] = marker;
        }

        // Géocodage asynchrone Nominatim
        if (!cachedAddress) {
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${parsedData.latitude}&lon=${parsedData.longitude}&zoom=18`, {
            headers: {
              'Accept-Language': 'fr,ar,en',
              'User-Agent': 'FleetManagementSystem/1.0'
            }
          })
            .then(res => res.json())
            .then(addrData => {
              const address = addrData.display_name || 'Adresse inconnue';
              addressCacheRef.current[cacheKey] = address;
              
              const existingMarker = markersRef.current[markerKey];
              if (existingMarker) {
                existingMarker.setPopupContent(buildPopupHtml(parsedData, address));
              }
            })
            .catch(err => console.error('Geocoding error:', err));
        }
      }
    };

    socket.on('telemetry:update', handleTelemetryUpdate);
    return () => { socket.off('telemetry:update', handleTelemetryUpdate); };
  }, [socket]);

  // Filtrage
  const filteredVehicles = Object.values(activeVehicles).filter(vehicle =>
    vehicle.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedVehicle = selectedVehicleId ? activeVehicles[selectedVehicleId] : null;
  const selectedCacheKey = selectedVehicle ? `${selectedVehicle.latitude.toFixed(4)},${selectedVehicle.longitude.toFixed(4)}` : '';
  const selectedAddress = selectedVehicle ? addressCacheRef.current[selectedCacheKey] || 'Recherche de l\'adresse...' : '';

  const handleSendCommand = (cmdName: string) => {
    setCommandSentStatus(`Envoi de la commande [${cmdName}]...`);
    setTimeout(() => {
      setCommandSentStatus(`✅ Commande [${cmdName}] exécutée et acquittée avec succès !`);
      setTimeout(() => setCommandSentStatus(null), 4000);
    }, 1500);
  };

  return (
    <div className="relative w-full h-full flex overflow-hidden bg-slate-950">
      {/* Styles des animations de pulsations CSS 3D */}
      <style>{`
        .leaflet-div-icon {
          background: transparent !important;
          border: none !important;
        }
        .custom-3d-marker {
          background: transparent !important;
          border: none !important;
          overflow: visible !important;
        }
        .leaflet-marker-icon {
          overflow: visible !important;
        }
        @keyframes marker-pulse {
          0% { transform: scale(0.7); opacity: 0.9; }
          50% { transform: scale(1.4); opacity: 0; }
          100% { transform: scale(0.7); opacity: 0.9; }
        }
        @keyframes pulse-ring {
          0% { transform: scale(0.7); opacity: 0.7; }
          50% { transform: scale(1.4); opacity: 0; }
          100% { transform: scale(0.7); opacity: 0; }
        }
      `}</style>

      {/* ─── Barre Latérale Verticale (Dock Menu) ─── */}
      <div className="w-16 h-full bg-slate-950 border-r border-slate-800/80 flex flex-col justify-between items-center py-4 z-30 shrink-0 relative">
        
        {/* En-haut : Logo & Trigger Menu Navigation */}
        <div className="relative">
          <button 
            onClick={() => setShowNavDropdown(prev => !prev)}
            className="w-12 h-12 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-emerald-500/40 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all duration-300 group relative"
            title="Menu Principal"
          >
            <span className="absolute w-2 h-2 rounded-full bg-emerald-500 right-1 top-1 animate-pulse"></span>
            <span className="text-xl group-hover:scale-110 transition-transform">🌐</span>
            <span className="text-[7px] text-slate-500 font-bold uppercase group-hover:text-emerald-400">Menu</span>
          </button>

          {/* Navigation Dropdown List */}
          {showNavDropdown && (
            <div className="absolute top-0 left-14 z-[999] bg-slate-950/95 backdrop-blur-md border border-slate-800 rounded-xl shadow-2xl p-3 min-w-[240px] space-y-2">
              <div className="text-[9px] font-bold text-slate-500 px-2.5 uppercase tracking-wider">
                GpsFleet Navigation
              </div>
              <div className="grid grid-cols-1 gap-1 max-h-[300px] overflow-y-auto custom-scrollbar">
                {navLinks.map((link) => {
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setShowNavDropdown(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/20'
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      <span className="text-sm">{link.icon}</span>
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="border-t border-slate-850 pt-2 mt-1">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-rose-950/20 border border-rose-900/30 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-900/30 hover:text-rose-300 transition-all cursor-pointer"
                >
                  🚪 Déconnexion
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Au milieu : Boutons d'activation des Drawers (Objets, Événements, Historique) */}
        <div className="flex flex-col gap-3.5 w-full items-center">
          
          {/* Objets (🚗) */}
          <button
            onClick={() => setActiveTab(prev => prev === 'objects' ? null : 'objects')}
            className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-300 group relative border ${
              activeTab === 'objects'
                ? 'bg-emerald-600/15 border-emerald-500/50 text-emerald-400 shadow-lg shadow-emerald-950/40'
                : 'bg-slate-900/20 border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            }`}
            title="Objets"
          >
            <span className="text-lg group-hover:scale-115 transition-transform">🚗</span>
            <span className="text-[8px] font-bold uppercase tracking-wider">Objets</span>
          </button>

          {/* Événements (🔔) */}
          <button
            onClick={() => setActiveTab(prev => prev === 'events' ? null : 'events')}
            className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-300 group relative border ${
              activeTab === 'events'
                ? 'bg-emerald-600/15 border-emerald-500/50 text-emerald-400 shadow-lg shadow-emerald-950/40'
                : 'bg-slate-900/20 border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            }`}
            title="Événements"
          >
            {/* Event notifications badge */}
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[8px] font-bold px-1 py-0.5 rounded-full min-w-[14px] text-center border border-slate-950">
                {alerts.length}
              </span>
            )}
            <span className="text-lg group-hover:scale-115 transition-transform">🔔</span>
            <span className="text-[8px] font-bold uppercase tracking-wider">Events</span>
          </button>

          {/* Historique (📅) */}
          <button
            onClick={() => setActiveTab(prev => prev === 'history' ? null : 'history')}
            className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-300 group relative border ${
              activeTab === 'history'
                ? 'bg-emerald-600/15 border-emerald-500/50 text-emerald-400 shadow-lg shadow-emerald-950/40'
                : 'bg-slate-900/20 border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            }`}
            title="Historique"
          >
            <span className="text-lg group-hover:scale-115 transition-transform">📅</span>
            <span className="text-[8px] font-bold uppercase tracking-wider">History</span>
          </button>
        </div>

        {/* En-bas : Bouton de déconnexion rapide */}
        <button
          onClick={handleLogout}
          className="w-10 h-10 rounded-xl bg-slate-900/40 hover:bg-rose-950/20 border border-slate-800/80 hover:border-rose-900/40 flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer transition-all"
          title="Déconnexion"
        >
          🚪
        </button>
      </div>

      {/* ─── Tiroir Coulissant / Drawer (Contenu de l'onglet actif) ─── */}
      <div 
        className="h-full bg-slate-900 border-r border-slate-800/80 flex flex-col z-20 shrink-0 shadow-2xl relative transition-all duration-300 ease-in-out overflow-hidden"
        style={{ width: activeTab ? '320px' : '0px', borderRightWidth: activeTab ? '1px' : '0px' }}
      >
        {activeTab && (
          <div className="w-[320px] h-full flex flex-col">
            
            {/* Header du tiroir */}
            <div className="p-4 border-b border-slate-800 bg-slate-950/40 flex justify-between items-center shrink-0">
              <h2 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                {activeTab === 'objects' && (
                  <>
                    <span>🚗</span> Liste des Objets
                  </>
                )}
                {activeTab === 'events' && (
                  <>
                    <span>🔔</span> Événements Récents
                  </>
                )}
                {activeTab === 'history' && (
                  <>
                    <span>📅</span> Suivi Historique
                  </>
                )}
              </h2>
              <button
                onClick={() => setActiveTab(null)}
                className="text-slate-400 hover:text-rose-500 text-sm p-1.5 cursor-pointer"
                title="Fermer le panneau"
              >
                ✕
              </button>
            </div>

            {/* Barre de recherche (uniquement pour Objets) */}
            {activeTab === 'objects' && (
              <div className="p-3 border-b border-slate-850 bg-slate-950/20 shrink-0">
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un véhicule..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="absolute left-2.5 top-2 text-slate-500 text-xs">🔍</span>
                </div>
              </div>
            )}

            {/* Contenu de l'onglet 1 : Objets */}
            {activeTab === 'objects' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                {filteredVehicles.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    Aucun véhicule actif trouvé.
                  </div>
                ) : (
                  filteredVehicles.map(vehicle => {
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
                        className={`group p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-emerald-600/10 border-emerald-500/50 shadow-lg shadow-emerald-950/20'
                            : 'bg-slate-950/40 border-slate-800/60 hover:bg-slate-800/20 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${vehicle.ignition ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'}`} />
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-200 truncate group-hover:text-slate-100">{vehicle.name}</h4>
                            <span className="text-[9px] text-slate-500 font-medium block mt-0.5">
                              Mis à jour: {new Date(vehicle.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold text-emerald-400 block">{vehicle.speed.toFixed(1)} km/h</span>
                          <span className="text-[9px] text-slate-500 uppercase font-semibold">ACC</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Contenu de l'onglet 2 : Événements */}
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
                    let colorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
                    if (alert.type === 'overspeed') {
                      icon = '⚡';
                      colorClass = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
                    } else if (alert.type === 'geofence_exit') {
                      icon = '🚧';
                      colorClass = 'text-red-500 bg-red-500/10 border-red-500/20';
                    } else if (alert.type === 'geofence_enter') {
                      icon = '📥';
                      colorClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
                    } else if (alert.type === 'ignition_on') {
                      icon = '🔑';
                      colorClass = 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
                    } else if (alert.type === 'ignition_off') {
                      icon = '🔌';
                      colorClass = 'text-slate-400 bg-slate-400/10 border-slate-400/20';
                    }

                    return (
                      <div
                        key={alert.id}
                        onClick={() => {
                          const vehicle = activeVehicles[alert.vehicle_id];
                          if (vehicle && mapRef.current) {
                            mapRef.current.setView([vehicle.latitude, vehicle.longitude], 16);
                            markersRef.current[vehicle.vehicleId]?.openPopup();
                            setSelectedVehicleId(vehicle.vehicleId);
                          } else {
                            if (alert.latitude && alert.longitude && mapRef.current) {
                              mapRef.current.setView([alert.latitude, alert.longitude], 15);
                            } else {
                              window.alert("Le véhicule lié à cette alerte n'est pas actif actuellement.");
                            }
                          }
                        }}
                        className="group p-2.5 bg-slate-950/40 hover:bg-slate-800/30 border border-slate-800/60 rounded-xl cursor-pointer transition-all duration-200 flex items-start gap-2.5 hover:border-slate-700"
                      >
                        <div className={`w-8 h-8 rounded-lg border text-sm flex items-center justify-center shrink-0 ${colorClass}`}>
                          {icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start gap-2 mb-0.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider group-hover:text-slate-300">
                              {alert.vehicles?.name || 'Véhicule'}
                            </span>
                            <span className="text-[9px] text-slate-500 font-medium shrink-0">
                              {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-200 leading-snug font-medium line-clamp-2">
                            {alert.message}
                          </p>
                          {alert.geofences?.name && (
                            <div className="text-[9px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                              <span>📍 Geofence:</span>
                              <span className="underline">{alert.geofences.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Contenu de l'onglet 3 : Historique */}
            {activeTab === 'history' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {!selectedVehicleId ? (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    ⚠️ Veuillez d'abord sélectionner un véhicule sur la carte pour afficher son historique.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Véhicule Sélectionné :</span>
                      <span className="text-xs font-semibold text-slate-200">{activeVehicles[selectedVehicleId]?.name}</span>
                    </div>
                    
                    <div className="space-y-2 text-xs">
                      <label className="text-slate-400 block">Période :</label>
                      <select 
                        value={historyRange} 
                        onChange={e => setHistoryRange(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="today">Aujourd'hui</option>
                        <option value="yesterday">Hier</option>
                        <option value="24h">Dernières 24 heures</option>
                      </select>
                    </div>
                    
                    <button
                      onClick={() => drawHistory(selectedVehicleId, historyRange)}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-emerald-900/20"
                    >
                      🗺️ Tracer l'itinéraire
                    </button>

                    {historyPathLength > 0 && (
                      <div className="space-y-2">
                        <div className="text-[10px] text-slate-400 text-center">
                          📍 {historyPathLength} points tracés
                        </div>
                        <button
                          onClick={clearHistory}
                          className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-2 rounded-lg text-xs transition-all cursor-pointer border border-slate-750"
                        >
                          🗑️ Effacer le tracé
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── Conteneur de la Carte Leaflet et de ses Panneaux Flottants ─── */}
      <div className="flex-1 h-full relative z-0">
        
        {/* Conteneur Leaflet Map */}
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* ─── Sélecteur de couches de cartes flottant ─── */}
        <div className="absolute top-4 right-16 z-[1000]">
          <button
            onClick={() => setShowLayerPicker(prev => !prev)}
            className="bg-slate-900/90 backdrop-blur-md border border-slate-800 text-slate-200 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer shadow-lg flex items-center gap-2 hover:bg-slate-800/80 transition-all"
          >
            <span>🗺️ Layers</span>
            <span>{showLayerPicker ? '▲' : '▼'}</span>
          </button>

          {showLayerPicker && (
            <div className="absolute top-10 right-0 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden shadow-2xl min-w-[200px] mt-1.5">
              {MAP_LAYERS.map(layer => (
                <button
                  key={layer.id}
                  onClick={() => changeLayer(layer.id as MapLayerId)}
                  className={`w-full text-left px-4 py-2.5 text-xs transition-all ${
                    layer.id === activeLayerId
                      ? 'bg-emerald-600/10 text-emerald-400 font-bold'
                      : 'text-slate-300 hover:bg-slate-800/40'
                  }`}
                >
                  {layer.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ─── Panneau d'attributs bas (Style Détails GPSWOX) ─── */}
        {selectedVehicle && (
          <div className="absolute bottom-4 left-4 right-4 z-[1000] bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-xl shadow-2xl p-5 flex flex-col lg:flex-row gap-6 transition-all duration-300 transform translate-y-0 max-h-[300px] overflow-y-auto">
            {/* Bouton Fermer */}
            <button
              onClick={() => {
                setSelectedVehicleId(null);
                clearHistory();
              }}
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-100 text-xs p-1 cursor-pointer"
            >
              ✕
            </button>

            {/* Section 1: Général */}
            <div className="flex-1 space-y-3 min-w-[200px]">
              <div className="flex items-center gap-2">
                <span className="text-xl">🚗</span>
                <div>
                  <h3 className="text-sm font-bold text-slate-200">{selectedVehicle.name}</h3>
                  <span className="text-[10px] text-slate-500">IMEI: {selectedVehicle.vehicleId}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px] uppercase">Vitesse</span>
                  <span className="text-emerald-400 font-bold text-sm mt-0.5 block">
                    {selectedVehicle.speed.toFixed(1)} km/h
                  </span>
                </div>
                <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px] uppercase">Contact (ACC)</span>
                  <span className={`font-bold text-sm mt-0.5 block ${selectedVehicle.ignition ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {selectedVehicle.ignition ? '🟢 Allumé' : '⚪ Éteint'}
                  </span>
                </div>
              </div>
            </div>

            {/* Section 2: Localisation */}
            <div className="flex-1 min-w-[260px] space-y-2 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-6 pt-4 lg:pt-0">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">🗺️ Localisation & Adresse</h4>
              <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800/80 min-h-[60px] flex items-center">
                <p className="text-xs text-slate-200 leading-relaxed">
                  {selectedAddress}
                </p>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>LAT: {selectedVehicle.latitude.toFixed(6)}</span>
                <span>LON: {selectedVehicle.longitude.toFixed(6)}</span>
              </div>
            </div>

            {/* Section 3: GPRS Commands */}
            <div className="flex-1 min-w-[240px] space-y-2 border-t lg:border-t-0 lg:border-l border-slate-800/80 lg:pl-6 pt-4 lg:pt-0">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">⚡ Commandes GPRS du Boîtier</h4>
              
              {commandSentStatus ? (
                <div className="bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-xs p-3 rounded-lg flex items-center justify-center text-center animate-pulse min-h-[60px]">
                  {commandSentStatus}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleSendCommand('Couper Moteur (Block)')}
                    className="bg-red-600/15 hover:bg-red-600/35 border border-red-900/60 text-red-400 font-semibold py-2 rounded-lg text-xs transition-all cursor-pointer"
                  >
                    🛑 Couper Moteur
                  </button>
                  <button
                    onClick={() => handleSendCommand('Restaurer Moteur (Resume)')}
                    className="bg-emerald-600/15 hover:bg-emerald-600/35 border border-emerald-900/60 text-emerald-400 font-semibold py-2 rounded-lg text-xs transition-all cursor-pointer"
                  >
                    ⚡ Rétablir Moteur
                  </button>
                  <button
                    onClick={() => handleSendCommand('Sirène / Alarme')}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2 rounded-lg text-[10px] transition-all cursor-pointer"
                  >
                    🔊 Activer Alarme
                  </button>
                  <button
                    onClick={() => handleSendCommand('Redémarrer Device')}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2 rounded-lg text-[10px] transition-all cursor-pointer"
                  >
                    🔄 Reboot Tracker
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
