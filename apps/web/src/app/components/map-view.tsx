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
    id: 'osm',
    name: '🗺️ Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  {
    id: 'dark',
    name: '🌑 Sombre',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
  },
  {
    id: 'satellite',
    name: '🛰️ Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    maxZoom: 19,
  },
  {
    id: 'topo',
    name: '⛰️ Topographie',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, © <a href="http://viewfinderpanoramas.org">SRTM</a>',
    maxZoom: 17,
  },
  {
    id: 'humanitarian',
    name: '🤝 Humanitaire',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Tiles courtesy of Humanitarian OpenStreetMap Team',
    maxZoom: 19,
  },
  {
    id: 'traffic',
    name: '🚦 Trafic (Carto)',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
  },
  {
    id: 'terrain',
    name: '🌲 Terrain',
    url: 'https://stamen-tiles-{s}.a.ssl.fastly.net/terrain/{z}/{x}/{y}{r}.png',
    attribution: 'Map tiles by <a href="http://stamen.com">Stamen Design</a>, CC BY 3.0 — Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18,
  },
  {
    id: 'watercolor',
    name: '🎨 Aquarelle',
    url: 'https://stamen-tiles-{s}.a.ssl.fastly.net/watercolor/{z}/{x}/{y}.jpg',
    attribution: 'Map tiles by <a href="http://stamen.com">Stamen Design</a>, CC BY 3.0 — Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 16,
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
  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});
  const [activeLayerId, setActiveLayerId] = useState<MapLayerId>('dark');
  const [showLayerPicker, setShowLayerPicker] = useState(false);

  // ─── Initialisation de la carte ──────────────────────────────────────────
  useEffect(() => {
    const initLeaflet = async () => {
      const L = await import('leaflet');
      import('leaflet/dist/leaflet.css');
      LRef.current = L;

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      if (mapContainerRef.current && !mapRef.current) {
        // Centré sur le Maroc par défaut
        mapRef.current = L.map(mapContainerRef.current).setView([31.7917, -7.0926], 6);

        // Couche par défaut: Sombre
        const defaultLayer = MAP_LAYERS.find(l => l.id === 'dark')!;
        tileLayerRef.current = L.tileLayer(defaultLayer.url, {
          attribution: defaultLayer.attribution,
          maxZoom: defaultLayer.maxZoom,
        }).addTo(mapRef.current);

        // Charger les géofences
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
                  fillOpacity: 0.15,
                }).addTo(mapRef.current).bindPopup(`Zone : <strong>${geo.name}</strong>`);
              } else if (geo.type === 'polygon') {
                const latLngs = geo.geom.coordinates[0].map(([lng, lat]: [number, number]) => [lat, lng]);
                L.polygon(latLngs, {
                  color: '#10b981', fillColor: '#10b981', fillOpacity: 0.15,
                }).addTo(mapRef.current).bindPopup(`Zone : <strong>${geo.name}</strong>`);
              }
            });
          }
        } catch (err) {
          console.error('Erreur géofences:', err);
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

  // ─── Changement de couche de tuiles ──────────────────────────────────────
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

    // S'assurer que les marqueurs restent au-dessus
    tileLayerRef.current.setZIndex(0);

    setActiveLayerId(layerId);
    setShowLayerPicker(false);
  };

  const addressCacheRef = useRef<{ [key: string]: string }>({});

  const buildPopupHtml = (vehicle: TelemetryUpdate, address?: string) => {
    return `
      <div style="font-family:sans-serif;padding:8px;min-width:200px;max-width:300px">
        <h4 style="font-weight:700;font-size:13px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px">${vehicle.name}</h4>
        <p style="font-size:12px;margin:2px 0">🚀 Vitesse : <strong style="color:#10b981">${vehicle.speed.toFixed(1)} km/h</strong></p>
        <p style="font-size:12px;margin:2px 0">🔑 Contact : <strong>${vehicle.ignition ? '🟢 Allumé' : '⚪ Éteint'}</strong></p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:6px;line-height:1.4">
          🗺️ <strong>Adresse :</strong> ${address || '<span style="color:#94a3b8;font-style:italic">Recherche de l\'adresse...</span>'}
        </p>
        <p style="font-size:10px;color:#94a3b8;margin-top:4px">📍 ${vehicle.latitude.toFixed(5)}, ${vehicle.longitude.toFixed(5)}</p>
        <p style="font-size:9px;color:#94a3b8">🕐 ${new Date(vehicle.timestamp).toLocaleTimeString()}</p>
      </div>
    `;
  };

  // ─── Écoute des mises à jour de télémétrie ───────────────────────────────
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

        // Vérification dans le cache pour l'adresse
        const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
        const cachedAddress = addressCacheRef.current[cacheKey];

        const popupContent = buildPopupHtml(parsedData, cachedAddress);

        if (markersRef.current[markerKey]) {
          markersRef.current[markerKey].setLatLng(position);
          markersRef.current[markerKey].setPopupContent(popupContent);
        } else {
          // Icône personnalisée selon l'état du contact
          const icon = L.divIcon({
            className: '',
            html: `<div style="
              width:36px;height:36px;border-radius:50%;
              background:${parsedData.ignition ? '#10b981' : '#64748b'};
              border:3px solid white;
              box-shadow:0 2px 8px rgba(0,0,0,0.4);
              display:flex;align-items:center;justify-content:center;
              font-size:18px;line-height:1;
            ">🚗</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
            popupAnchor: [0, -20],
          });

          const marker = L.marker(position, { icon })
            .addTo(map)
            .bindPopup(popupContent);

          markersRef.current[markerKey] = marker;
        }

        // Si l'adresse n'est pas en cache, la récupérer de manière asynchrone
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
              
              // Mettre à jour la popup du marqueur si le marqueur existe toujours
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

  const activeLayer = MAP_LAYERS.find(l => l.id === activeLayerId)!;

  return (
    <div className="relative w-full h-[600px] rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* ─── Sélecteur de couche de carte ─── */}
      <div className="absolute bottom-6 left-4 z-[1000]">
        <button
          onClick={() => setShowLayerPicker(prev => !prev)}
          style={{
            background: 'rgba(15,23,42,0.9)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(148,163,184,0.2)',
            borderRadius: '10px',
            color: 'white',
            padding: '8px 14px',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
          }}
        >
          <span>🗺️</span>
          <span>{activeLayer.name}</span>
          <span style={{ fontSize: '10px', opacity: 0.6 }}>{showLayerPicker ? '▲' : '▼'}</span>
        </button>

        {showLayerPicker && (
          <div
            style={{
              position: 'absolute',
              bottom: '44px',
              left: 0,
              background: 'rgba(15,23,42,0.95)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(148,163,184,0.15)',
              borderRadius: '12px',
              overflow: 'hidden',
              minWidth: '180px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ padding: '8px 12px', fontSize: '10px', color: '#64748b', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
              Choisir la carte
            </div>
            {MAP_LAYERS.map((layer) => (
              <button
                key={layer.id}
                onClick={() => changeLayer(layer.id as MapLayerId)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '9px 14px',
                  fontSize: '12px',
                  fontWeight: layer.id === activeLayerId ? 700 : 400,
                  color: layer.id === activeLayerId ? '#10b981' : '#cbd5e1',
                  background: layer.id === activeLayerId ? 'rgba(16,185,129,0.1)' : 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => { if (layer.id !== activeLayerId) (e.target as HTMLElement).style.background = 'rgba(148,163,184,0.08)'; }}
                onMouseLeave={e => { if (layer.id !== activeLayerId) (e.target as HTMLElement).style.background = 'transparent'; }}
              >
                {layer.name}
                {layer.id === activeLayerId && <span style={{ marginLeft: 6, fontSize: 10 }}>✓</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ─── Panneau des véhicules actifs ─── */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 1000,
          width: 240,
          maxHeight: 480,
          overflowY: 'auto',
          background: 'rgba(2,8,23,0.88)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(148,163,184,0.12)',
          borderRadius: '14px',
          padding: '14px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        }}
      >
        <h3 style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid rgba(148,163,184,0.1)', paddingBottom: '8px', marginBottom: '10px' }}>
          🛰️ Flux en direct
        </h3>

        {Object.keys(activeVehicles).length === 0 ? (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>📡</div>
            <p style={{ fontSize: '11px', color: '#475569' }}>En attente de signaux GPS...</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {Object.values(activeVehicles).map((vehicle) => (
              <div
                key={vehicle.vehicleId}
                onClick={() => {
                  if (mapRef.current) {
                    mapRef.current.setView([vehicle.latitude, vehicle.longitude], 15);
                    markersRef.current[vehicle.vehicleId]?.openPopup();
                  }
                }}
                style={{
                  padding: '10px',
                  borderRadius: '10px',
                  background: 'rgba(30,41,59,0.6)',
                  border: '1px solid rgba(148,163,184,0.1)',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(30,41,59,0.9)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(30,41,59,0.6)'; }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#e2e8f0' }}>🚗 {vehicle.name}</span>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: vehicle.ignition ? '#10b981' : '#475569', display: 'inline-block' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '5px' }}>
                  <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>🚀 {vehicle.speed.toFixed(1)} km/h</span>
                  <span style={{ fontSize: '10px', color: '#475569' }}>{new Date(vehicle.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
