'use client';

import React, { useEffect, useRef, useState } from 'react';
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

// ─── Définition des couches de tuiles disponibles ────────────────────────────
const MAP_LAYERS = [
  {
    id: 'dark',
    name: '🌑 Sombre (Carto)',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap contributors © CARTO',
    maxZoom: 20,
  },
  {
    id: 'osm',
    name: '🗺️ Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  },
  {
    id: 'satellite',
    name: '🛰️ Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri',
    maxZoom: 19,
  },
  {
    id: 'topo',
    name: '⛰️ Topographie',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors, SRTM',
    maxZoom: 17,
  },
] as const;

type MapLayerId = typeof MAP_LAYERS[number]['id'];

export default function MapView() {
  const socket = useSocket();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const LRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);

  // Équivalents states
  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'objects' | 'events' | 'history'>('objects');
  const [activeLayerId, setActiveLayerId] = useState<MapLayerId>('dark');
  const [showLayerPicker, setShowLayerPicker] = useState(false);

  // Commandes de simulation
  const [commandSentStatus, setCommandSentStatus] = useState<string | null>(null);

  // Cache d'adresses pour la géolocalisation inverse
  const addressCacheRef = useRef<{ [key: string]: string }>({});

  // ─── Template Popups (style moderne avec verre dépoli) ──────────────────────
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

  // ─── Initialisation de la carte Leaflet ─────────────────────────────────────
  useEffect(() => {
    const initLeaflet = async () => {
      const L = await import('leaflet');
      import('leaflet/dist/leaflet.css');
      LRef.current = L;

      // Fix icônes par défaut Leaflet
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      if (mapContainerRef.current && !mapRef.current) {
        // Initialiser la carte sans contrôles de zoom à gauche (pour éviter l'overlap)
        mapRef.current = L.map(mapContainerRef.current, {
          zoomControl: false,
        }).setView([31.7917, -7.0926], 6);

        // Ajouter le zoom à droite (Style Pro GPSWOX)
        L.control.zoom({ position: 'topright' }).addTo(mapRef.current);

        // Couche de tuile par défaut: Sombre
        const defaultLayer = MAP_LAYERS.find(l => l.id === 'dark')!;
        tileLayerRef.current = L.tileLayer(defaultLayer.url, {
          attribution: defaultLayer.attribution,
          maxZoom: defaultLayer.maxZoom,
        }).addTo(mapRef.current);

        // Charger les géofences depuis la base de données
        try {
          const token = localStorage.getItem('access_token');
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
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

          // Charger les dernières positions connues de la flotte (Initialisation)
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

              // Créer le marqueur sur la carte
              const icon = L.divIcon({
                className: '',
                html: `<div class="marker-car-glow" style="
                  width: 38px; height: 38px; border-radius: 50%;
                  background: ${pos.ignition ? 'rgba(16, 185, 129, 0.9)' : 'rgba(100, 116, 139, 0.9)'};
                  border: 2px solid #ffffff;
                  box-shadow: 0 0 15px ${pos.ignition ? 'rgba(16, 185, 129, 0.6)' : 'rgba(0,0,0,0.5)'};
                  display: flex; align-items: center; justify-content: center;
                  font-size: 18px; transition: all 0.3s ease;
                  transform: rotate(${pos.course || 0}deg);
                ">🚗</div>`,
                iconSize: [38, 38],
                iconAnchor: [19, 19],
                popupAnchor: [0, -22],
              });

              const marker = L.marker(position, { icon })
                .addTo(mapRef.current)
                .bindPopup(popupContent);

              marker.on('click', () => {
                setSelectedVehicleId(pos.vehicleId);
              });

              markersRef.current[pos.vehicleId] = marker;

              // Charger l'adresse en arrière-plan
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

            // Ajuster le niveau de zoom pour inclure tous les véhicules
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

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // ─── Changement de couche de tuiles ──────────────────────────────────────────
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

  // ─── Écoute des mises à jour de télémétrie ───────────────────────────────────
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

        // Vérification du cache pour l'adresse
        const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
        const cachedAddress = addressCacheRef.current[cacheKey];

        const popupContent = buildPopupHtml(parsedData, cachedAddress);

        if (markersRef.current[markerKey]) {
          markersRef.current[markerKey].setLatLng(position);
          markersRef.current[markerKey].setPopupContent(popupContent);
        } else {
          // Icône voiture animée directionnelle ou standard
          const icon = L.divIcon({
            className: '',
            html: `<div class="marker-car-glow" style="
              width: 38px; height: 38px; border-radius: 50%;
              background: ${parsedData.ignition ? 'rgba(16, 185, 129, 0.9)' : 'rgba(100, 116, 139, 0.9)'};
              border: 2px solid #ffffff;
              box-shadow: 0 0 15px ${parsedData.ignition ? 'rgba(16, 185, 129, 0.6)' : 'rgba(0,0,0,0.5)'};
              display: flex; align-items: center; justify-content: center;
              font-size: 18px; transition: all 0.3s ease;
              transform: rotate(${parsedData.course || 0}deg);
            ">🚗</div>`,
            iconSize: [38, 38],
            iconAnchor: [19, 19],
            popupAnchor: [0, -22],
          });

          const marker = L.marker(position, { icon })
            .addTo(map)
            .bindPopup(popupContent);

          // Sélectionner au clic sur le marqueur
          marker.on('click', () => {
            setSelectedVehicleId(parsedData.vehicleId);
          });

          markersRef.current[markerKey] = marker;
        }

        // Si l'adresse n'est pas en cache, la récupérer via Nominatim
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
              // Mettre à jour l'affichage dynamique
              if (selectedVehicleId === parsedData.vehicleId) {
                // Forcer la mise à jour visuelle
                setActiveVehicles(prev => ({ ...prev }));
              }
            })
            .catch(err => console.error('Geocoding error:', err));
        }
      }
    };

    socket.on('telemetry:update', handleTelemetryUpdate);
    return () => { socket.off('telemetry:update', handleTelemetryUpdate); };
  }, [socket, selectedVehicleId]);

  const activeLayer = MAP_LAYERS.find(l => l.id === activeLayerId)!;

  // Filtrer la liste des véhicules selon la recherche
  const filteredVehicles = Object.values(activeVehicles).filter(vehicle =>
    vehicle.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Véhicule sélectionné
  const selectedVehicle = selectedVehicleId ? activeVehicles[selectedVehicleId] : null;
  const selectedCacheKey = selectedVehicle ? `${selectedVehicle.latitude.toFixed(4)},${selectedVehicle.longitude.toFixed(4)}` : '';
  const selectedAddress = selectedVehicle ? addressCacheRef.current[selectedCacheKey] || 'Recherche de l\'adresse...' : '';

  // Simulation d'envoi de commandes
  const handleSendCommand = (cmdName: string) => {
    setCommandSentStatus(`Envoi de la commande [${cmdName}]...`);
    setTimeout(() => {
      setCommandSentStatus(`✅ Commande [${cmdName}] transmise et acquittée par le boîtier GPS !`);
      setTimeout(() => setCommandSentStatus(null), 4000);
    }, 1500);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Conteneur de la carte Leaflet */}
      <div ref={mapContainerRef} className="w-full h-full z-0 relative" />

      {/* ─── Panneau Flottant Gauche (Style Liste GPSWOX) ────────────────────────── */}
      <div className="absolute top-4 left-4 z-[1000] w-80 bg-slate-900/90 backdrop-blur-md border border-slate-800/80 rounded-xl shadow-2xl flex flex-col max-h-[calc(100vh-140px)] overflow-hidden">
        {/* En-tête du panneau */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/40">
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => setActiveTab('objects')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'objects'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/30'
              }`}
            >
              🚗 Objets
            </button>
            <button
              onClick={() => setActiveTab('events')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'events'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/30'
              }`}
            >
              🔔 Événements
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'history'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-800/30'
              }`}
            >
              📅 Historique
            </button>
          </div>

          {/* Barre de recherche (Seulement pour Objets) */}
          {activeTab === 'objects' && (
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Rechercher un véhicule..."
                className="w-full bg-slate-950/80 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <span className="absolute left-2.5 top-2 text-slate-500 text-xs">🔍</span>
            </div>
          )}
        </div>

        {/* Corps du Panneau - Tab: Objets */}
        {activeTab === 'objects' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[400px]">
            {filteredVehicles.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs space-y-2">
                <span className="text-3xl block">📡</span>
                <span>En attente de signaux GPS...</span>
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
                    className={`p-3 rounded-lg border cursor-pointer transition-all flex flex-col gap-2 ${
                      isSelected
                        ? 'bg-emerald-600/10 border-emerald-500/80 shadow-md shadow-emerald-900/5'
                        : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        🚗 {vehicle.name}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          vehicle.ignition ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'
                        }`}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-slate-400">
                      <span className="font-semibold text-emerald-400">{vehicle.speed.toFixed(1)} km/h</span>
                      <span>{new Date(vehicle.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Corps du Panneau - Tab: Événements */}
        {activeTab === 'events' && (
          <div className="flex-1 overflow-y-auto p-4 text-center text-slate-500 text-xs py-12 space-y-2">
            <span className="text-2xl block">🔔</span>
            <span>Aucun événement récent détecté.</span>
          </div>
        )}

        {/* Corps du Panneau - Tab: Historique */}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="space-y-2 text-xs">
              <label className="text-slate-400 block">Période :</label>
              <select className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200">
                <option>Aujourd'hui</option>
                <option>Hier</option>
                <option>Dernières 24 heures</option>
                <option>Personnalisé...</option>
              </select>
            </div>
            <button
              onClick={() => alert("Simulation du tracé historique...")}
              className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2 rounded-lg text-xs transition-all"
            >
              🗺️ Tracer l'itinéraire
            </button>
          </div>
        )}
      </div>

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
          <div className="absolute top-10 right-0 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden shadow-2xl min-w-[170px] mt-1.5">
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

      {/* ─── Panneau d'attributs bas (Style Détails GPSWOX) ───────────────────────── */}
      {selectedVehicle && (
        <div className="absolute bottom-4 left-4 right-4 z-[1000] bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-xl shadow-2xl p-5 flex flex-col lg:flex-row gap-6 transition-all duration-300 transform translate-y-0 max-h-[300px] overflow-y-auto">
          {/* Header & Fermer */}
          <button
            onClick={() => setSelectedVehicleId(null)}
            className="absolute top-3 right-3 text-slate-400 hover:text-slate-100 text-xs p-1"
          >
            ✕
          </button>

          {/* Section 1: Informations Générales */}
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

          {/* Section 2: Localisation / Adresse */}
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

          {/* Section 3: Panneau de Commandes interactif (Exclusif 2026) */}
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
  );
}
