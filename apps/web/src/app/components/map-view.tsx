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

export default function MapView() {
  const socket = useSocket();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const LRef = useRef<any>(null);
  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});

  useEffect(() => {
    // Import dynamique de Leaflet côté client
    const initLeaflet = async () => {
      const L = await import('leaflet');
      import('leaflet/dist/leaflet.css');
      LRef.current = L;

      // Fix pour les icônes de marqueurs par défaut perdues lors du bundling Webpack/Turbopack
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      if (mapContainerRef.current && !mapRef.current) {
        // Initialiser la carte centrée par défaut sur la France (Paris)
        mapRef.current = L.map(mapContainerRef.current).setView([48.8566, 2.3522], 6);

        // Charger les tuiles OpenStreetMap avec un style sombre/night personnalisé
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          maxZoom: 20,
        }).addTo(mapRef.current);

        // Charger et tracer les السياجات الجغرافية (Geofences)
        try {
          const token = localStorage.getItem('access_token');
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
          const geoResponse = await fetch(`${apiUrl}/api/v1/geofences`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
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
                }).addTo(mapRef.current).bindPopup(`Zone circulaire : <strong>${geo.name}</strong>`);
              } else if (geo.type === 'polygon') {
                // Inverser les coordonnées [lng, lat] en [lat, lng] pour Leaflet
                const latLngs = geo.geom.coordinates[0].map(([lng, lat]: [number, number]) => [lat, lng]);
                L.polygon(latLngs, {
                  color: '#10b981',
                  fillColor: '#10b981',
                  fillOpacity: 0.15,
                }).addTo(mapRef.current).bindPopup(`Zone polygonale : <strong>${geo.name}</strong>`);
              }
            });
          }
        } catch (geoErr) {
          console.error('Erreur lors du tracé des géofences sur la carte:', geoErr);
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

  // Écoute des mises à jour de télémétrie par WebSocket
  useEffect(() => {
    if (!socket) return;

    const handleTelemetryUpdate = (data: any) => {
      const parsedData: TelemetryUpdate = {
        vehicleId: data.vehicleId,
        name: data.name || 'Véhicule',
        latitude: parseFloat(data.latitude),
        longitude: parseFloat(data.longitude),
        speed: parseFloat(data.speed || 0),
        course: data.course ? parseFloat(data.course) : undefined,
        ignition: !!data.ignition,
        timestamp: data.timestamp,
      };

      setActiveVehicles((prev) => ({
        ...prev,
        [parsedData.vehicleId]: parsedData,
      }));

      // Mettre à jour ou ajouter le marqueur sur la carte
      const L = LRef.current;
      const map = mapRef.current;

      if (L && map) {
        const markerKey = parsedData.vehicleId;
        const position: [number, number] = [parsedData.latitude, parsedData.longitude];

        // Créer une bulle d'info personnalisée
        const popupContent = `
          <div class="text-slate-900 font-sans p-2">
            <h4 class="font-bold text-sm border-b border-slate-200 pb-1 mb-1">${parsedData.name}</h4>
            <p class="text-xs">Vitesse : <strong class="text-emerald-600">${parsedData.speed} km/h</strong></p>
            <p class="text-xs">Contact : <strong>${parsedData.ignition ? 'Allumé' : 'Éteint'}</strong></p>
            <p class="text-xs text-slate-400 mt-1">Dernière maj : ${new Date(parsedData.timestamp).toLocaleTimeString()}</p>
          </div>
        `;

        if (markersRef.current[markerKey]) {
          // Si le marqueur existe, modifier sa position de façon fluide (LERP/direct transition)
          markersRef.current[markerKey].setLatLng(position);
          markersRef.current[markerKey].setPopupContent(popupContent);
        } else {
          // Créer un marqueur personnalisé vert si allumé, gris si éteint
          const markerColor = parsedData.ignition ? 'emerald' : 'slate';
          
          const marker = L.marker(position)
            .addTo(map)
            .bindPopup(popupContent);

          markersRef.current[markerKey] = marker;
        }
      }
    };

    socket.on('telemetry:update', handleTelemetryUpdate);

    return () => {
      socket.off('telemetry:update', handleTelemetryUpdate);
    };
  }, [socket]);

  return (
    <div className="relative w-full h-[600px] rounded-lg overflow-hidden border border-slate-800 shadow-2xl">
      <div ref={mapContainerRef} className="w-full h-full" />
      
      {/* Panneau latéral flottant affichant l'état des véhicules actifs */}
      <div className="absolute top-4 right-4 z-[1000] w-64 max-h-[500px] overflow-y-auto glass-panel p-4 space-y-3 bg-slate-950/80 backdrop-blur-md">
        <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider border-b border-slate-800 pb-2">
          Flux en direct
        </h3>
        
        {Object.keys(activeVehicles).length === 0 ? (
          <p className="text-xs text-slate-400">En attente de signaux GPS...</p>
        ) : (
          <div className="space-y-2">
            {Object.values(activeVehicles).map((vehicle) => (
              <div
                key={vehicle.vehicleId}
                onClick={() => {
                  if (mapRef.current) {
                    mapRef.current.setView([vehicle.latitude, vehicle.longitude], 14);
                    markersRef.current[vehicle.vehicleId]?.openPopup();
                  }
                }}
                className="p-2 rounded bg-slate-900/50 hover:bg-slate-900 border border-slate-800 cursor-pointer transition-colors"
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-200">{vehicle.name}</span>
                  <span className={`w-2 h-2 rounded-full ${vehicle.ignition ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                </div>
                <div className="flex justify-between items-center mt-1 text-[10px] text-slate-400">
                  <span>{vehicle.speed} km/h</span>
                  <span>{new Date(vehicle.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
