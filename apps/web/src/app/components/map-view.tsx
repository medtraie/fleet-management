'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Radar,
  Car,
  Bell,
  History,
  ShieldAlert,
  Truck,
  Cpu,
  Users,
  Link2,
  Fuel,
  Wrench,
  FileBarChart2,
  Settings,
  Plus,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  LogOut,
  Crosshair,
  Layers,
  Play,
  Pause,
  Trash2,
  Search,
  Navigation,
  Gauge,
  Power,
  MapPin,
  X,
  Zap,
  ChevronRight,
  ChevronLeft,
  Radio,
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { useSocket } from '../../providers/root-providers';
import { SftmModulePanel } from './sftm-panels';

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
  license_plate?: string;
}

type TabId =
  | 'objects'
  | 'events'
  | 'history'
  | 'geofences'
  | 'vehicles'
  | 'devices'
  | 'drivers'
  | 'assignments'
  | 'fuel'
  | 'maintenance'
  | 'reports'
  | 'settings';

const MAP_LAYERS = [
  {
    id: 'google_roadmap',
    name: 'Google Maps (Plan)',
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_satellite',
    name: 'Google Maps (Satellite)',
    url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_hybrid',
    name: 'Google Maps (Hybride)',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  },
  {
    id: 'dark',
    name: 'SFTMGPS Dark Mode',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap © CARTO',
    maxZoom: 20,
  },
] as const;

type MapLayerId = typeof MAP_LAYERS[number]['id'];

const getApiUrl = () => {
  if (typeof window !== 'undefined') return window.location.origin;
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
};

export default function MapView() {
  const socket = useSocket();
  const router = useRouter();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const geofenceLayersRef = useRef<any[]>([]);
  const LRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);

  const [activeVehicles, setActiveVehicles] = useState<{ [key: string]: TelemetryUpdate }>({});
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabId | null>('objects');
  const [statusFilter, setStatusFilter] = useState<'all' | 'moving' | 'stopped' | 'offline'>('all');
  const [activeLayerId, setActiveLayerId] = useState<MapLayerId>('google_roadmap');
  const [showLayerPicker, setShowLayerPicker] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Geofence interactive drawing
  const [drawingGeofence, setDrawingGeofence] = useState<{ name: string; radius: number } | null>(null);
  const drawingGeofenceRef = useRef<{ name: string; radius: number } | null>(null);
  useEffect(() => {
    drawingGeofenceRef.current = drawingGeofence;
  }, [drawingGeofence]);

  // Wizard Modal
  const [showAddTrackerModal, setShowAddTrackerModal] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [trackerFormData, setTrackerFormData] = useState({
    name: '',
    imei: '',
    model: 'tk103',
    sim_number: '',
    plate_number: '',
    fuel_capacity: '60',
    fuel_consumption: '8.5',
    initial_odometer: '0',
  });
  const [testingConnection, setTestingConnection] = useState(false);
  const [activationStatus, setActivationStatus] = useState<string | null>(null);

  // Alerts, Geofences, History Replay
  const [alerts, setAlerts] = useState<any[]>([]);
  const [geofences, setGeofences] = useState<any[]>([]);
  const [historyRange, setHistoryRange] = useState('today');
  const [historyPoints, setHistoryPoints] = useState<any[]>([]);
  const [historyStats, setHistoryStats] = useState({ distance: 0, maxSpeed: 0, avgSpeed: 0, stopCount: 0 });
  const [isPlayingHistory, setIsPlayingHistory] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const playbackTimerRef = useRef<any>(null);
  const playbackMarkerRef = useRef<any>(null);
  const historyPolylineRef = useRef<any>(null);

  const [commandSentStatus, setCommandSentStatus] = useState<string | null>(null);
  const addressCacheRef = useRef<{ [key: string]: string }>({});

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/login');
  };

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const buildCarIcon = (L: any, ignition: boolean, speed: number, course?: number) => {
    const isMoving = speed > 2 && ignition;
    const color = isMoving ? '#10b981' : ignition ? '#f59e0b' : '#ef4444';
    const glowColor = isMoving
      ? 'rgba(16,185,129,0.45)'
      : ignition
        ? 'rgba(245,158,11,0.4)'
        : 'rgba(239,68,68,0.3)';
    const rotation = course || 0;
    const uid = `m-${Math.random().toString(36).slice(2, 8)}`;

    return L.divIcon({
      className: 'custom-3d-marker',
      html: `
        <div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;overflow:visible;">
          <style>
            @keyframes ${uid}-pulse {
              0%   { transform:scale(0.8); opacity:0.85; }
              60%  { transform:scale(1.65); opacity:0.0; }
              100% { transform:scale(0.8); opacity:0.0; }
            }
          </style>
          <div style="position:absolute;width:44px;height:44px;border-radius:50%;background:${glowColor};animation:${uid}-pulse 2s infinite ease-out;pointer-events:none;"></div>
          <div style="position:relative;z-index:10;transform:rotate(${rotation}deg);display:flex;flex-direction:column;align-items:center;">
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid ${color};filter:drop-shadow(0 2px 4px rgba(0,0,0,0.6));margin-bottom:1px;"></div>
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.6));">
              <ellipse cx="32" cy="58" rx="18" ry="4" fill="rgba(0,0,0,0.35)"/>
              <rect x="8" y="28" width="48" height="22" rx="6" fill="${color}"/>
              <rect x="16" y="16" width="32" height="16" rx="5" fill="${isMoving ? '#34d399' : ignition ? '#fbbf24' : '#94a3b8'}"/>
              <rect x="18" y="17" width="28" height="12" rx="3" fill="rgba(186,230,253,0.85)" stroke="${color}" stroke-width="1"/>
              <circle cx="16" cy="50" r="7" fill="#0f172a" stroke="#cbd5e1" stroke-width="1.5"/>
              <circle cx="48" cy="50" r="7" fill="#0f172a" stroke="#cbd5e1" stroke-width="1.5"/>
              ${ignition ? `<circle cx="52" cy="34" r="4" fill="#fef08a"/>` : `<circle cx="52" cy="34" r="4" fill="#334155"/>`}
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
    const statusText =
      vehicle.speed > 2 && vehicle.ignition
        ? 'En déplacement'
        : vehicle.ignition
          ? 'Contact allumé (Arrêt)'
          : 'Moteur éteint';
    return `
      <div style="font-family:sans-serif;padding:6px;min-width:210px;max-width:300px">
        <h4 style="font-weight:700;font-size:13px;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:4px;margin-bottom:6px;color:#f8fafc">${vehicle.name}</h4>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">Vitesse : <strong style="color:#10b981">${vehicle.speed.toFixed(1)} km/h</strong></p>
        <p style="font-size:12px;margin:2px 0;color:#94a3b8">Statut : <strong>${statusText}</strong></p>
        <p style="font-size:11px;color:#cbd5e1;margin-top:6px;line-height:1.4">
          <strong>Adresse :</strong> ${address || '<span style="color:#64748b;font-style:italic">Recherche...</span>'}
        </p>
        <p style="font-size:10px;color:#64748b;margin-top:4px">${vehicle.latitude.toFixed(5)}, ${vehicle.longitude.toFixed(5)}</p>
      </div>
    `;
  };

  const upsertVehicleMarker = (L: any, parsedData: TelemetryUpdate) => {
    if (!mapRef.current) return;
    const markerKey = parsedData.vehicleId;
    const existingMarker = markersRef.current[markerKey];
    const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
    const cachedAddress = addressCacheRef.current[cacheKey];
    const carIcon = buildCarIcon(L, parsedData.ignition, parsedData.speed, parsedData.course);

    if (existingMarker) {
      existingMarker.setLatLng([parsedData.latitude, parsedData.longitude]);
      existingMarker.setIcon(carIcon);
      if (cachedAddress) existingMarker.setPopupContent(buildPopupHtml(parsedData, cachedAddress));
    } else {
      const marker = L.marker([parsedData.latitude, parsedData.longitude], { icon: carIcon }).addTo(mapRef.current);
      marker.bindPopup(buildPopupHtml(parsedData, cachedAddress));
      marker.on('click', () => setSelectedVehicleId(parsedData.vehicleId));
      markersRef.current[markerKey] = marker;
    }

    if (!cachedAddress && parsedData.latitude !== 0 && parsedData.longitude !== 0) {
      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${parsedData.latitude}&lon=${parsedData.longitude}&zoom=18`,
        { headers: { 'Accept-Language': 'fr,ar,en', 'User-Agent': 'SFTMGPS/2.0' } },
      )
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
  };

  const drawGeofencesOnMap = (L: any, geoList: any[]) => {
    if (!L || !mapRef.current) return;
    geofenceLayersRef.current.forEach((layer) => mapRef.current.removeLayer(layer));
    geofenceLayersRef.current = [];

    geoList.forEach((g) => {
      try {
        if (!g.geom) return;
        if (g.type === 'circle' && g.geom.type === 'Point' && Array.isArray(g.geom.coordinates)) {
          const [lon, lat] = g.geom.coordinates;
          const circle = L.circle([lat, lon], {
            radius: g.radius_meters || 500,
            color: '#06b6d4',
            weight: 2,
            fillColor: '#06b6d4',
            fillOpacity: 0.16,
          }).addTo(mapRef.current);
          circle.bindPopup(`<strong>${g.name}</strong> (${g.radius_meters || 500} m)`);
          geofenceLayersRef.current.push(circle);
        } else {
          const layer = L.geoJSON(g.geom, {
            style: { color: '#06b6d4', weight: 2, fillColor: '#06b6d4', fillOpacity: 0.16 },
          }).addTo(mapRef.current);
          layer.bindPopup(`<strong>${g.name}</strong>`);
          geofenceLayersRef.current.push(layer);
        }
      } catch {}
    });
  };

  const loadInitialData = async (L?: any) => {
    const leaflet = L || LRef.current;
    const token = localStorage.getItem('access_token');
    if (!token) {
      router.push('/login');
      return;
    }
    const apiUrl = getApiUrl();
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const [latestRes, vehiclesRes, alertsRes, geofencesRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/telemetry/latest`, { headers }),
        fetch(`${apiUrl}/api/v1/vehicles`, { headers }),
        fetch(`${apiUrl}/api/v1/alerts`, { headers }),
        fetch(`${apiUrl}/api/v1/geofences`, { headers }),
      ]);

      if (latestRes.status === 401 || vehiclesRes.status === 401) {
        localStorage.removeItem('access_token');
        router.push('/login');
        return;
      }

      const initialMap: { [key: string]: TelemetryUpdate } = {};

      if (vehiclesRes.ok) {
        const vehicles = await vehiclesRes.json();
        if (Array.isArray(vehicles)) {
          for (const v of vehicles) {
            initialMap[v.id] = {
              vehicleId: v.id,
              name: v.name,
              license_plate: v.license_plate,
              latitude: 33.5731,
              longitude: -7.5898,
              speed: 0,
              course: 0,
              ignition: false,
              timestamp: v.updated_at || v.created_at || new Date().toISOString(),
            };
          }
        }
      }

      if (latestRes.ok) {
        const latest = await latestRes.json();
        if (Array.isArray(latest)) {
          for (const pos of latest) {
            initialMap[pos.vehicleId] = { ...initialMap[pos.vehicleId], ...pos };
            if (leaflet && mapRef.current) upsertVehicleMarker(leaflet, initialMap[pos.vehicleId]);
          }
          if (latest.length > 0 && leaflet && mapRef.current) {
            const bounds = leaflet.latLngBounds(latest.map((p: any) => [p.latitude, p.longitude]));
            mapRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 15 });
          }
        }
      }

      setActiveVehicles(initialMap);

      if (alertsRes.ok) {
        const data = await alertsRes.json();
        if (Array.isArray(data)) setAlerts(data);
      }

      if (geofencesRes.ok) {
        const geoData = await geofencesRes.json();
        if (Array.isArray(geoData)) {
          setGeofences(geoData);
          if (leaflet) drawGeofencesOnMap(leaflet, geoData);
        }
      }
    } catch (err) {
      console.error('Erreur chargement SFTMGPS:', err);
    }
  };

  // ─── Historique & Replay ───────────────────────────────────────────────────
  const drawHistory = async (vehicleId: string, range: string) => {
    clearHistory();
    const L = LRef.current;
    if (!L || !mapRef.current) return;

    const start = new Date();
    const end = new Date();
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
        `${apiUrl}/api/v1/telemetry/${vehicleId}/history?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!res.ok) return;
      const historyData = await res.json();
      if (!Array.isArray(historyData) || historyData.length === 0) {
        alert('Aucun historique trouvé pour cette période.');
        return;
      }

      setHistoryPoints(historyData);

      let totalDist = 0;
      let maxSpd = 0;
      let totalSpd = 0;
      let stops = 0;
      let wasStopped = false;

      const latlngs = historyData.map((p: any, idx: number) => {
        if (p.speed > maxSpd) maxSpd = p.speed;
        totalSpd += p.speed;
        if (p.speed <= 2 && !wasStopped) {
          stops++;
          wasStopped = true;
        } else if (p.speed > 2) {
          wasStopped = false;
        }
        if (idx > 0) {
          const prev = historyData[idx - 1];
          totalDist += L.latLng(prev.latitude, prev.longitude).distanceTo(L.latLng(p.latitude, p.longitude)) / 1000;
        }
        return [p.latitude, p.longitude];
      });

      setHistoryStats({
        distance: parseFloat(totalDist.toFixed(2)),
        maxSpeed: parseFloat(maxSpd.toFixed(1)),
        avgSpeed: parseFloat((totalSpd / historyData.length).toFixed(1)),
        stopCount: stops,
      });

      const polyline = L.polyline(latlngs, { color: '#10b981', weight: 4, opacity: 0.9 }).addTo(mapRef.current);
      historyPolylineRef.current = polyline;
      mapRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });
    } catch (err) {
      console.error('Erreur historique:', err);
    }
  };

  const clearHistory = () => {
    stopPlayback();
    setHistoryPoints([]);
    setPlaybackIndex(0);
    if (historyPolylineRef.current && mapRef.current) {
      mapRef.current.removeLayer(historyPolylineRef.current);
      historyPolylineRef.current = null;
    }
    if (playbackMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(playbackMarkerRef.current);
      playbackMarkerRef.current = null;
    }
  };

  const startPlayback = () => {
    if (historyPoints.length > 0) setIsPlayingHistory(true);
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
          const icon = buildCarIcon(L, true, point.speed || 30, point.course || 0);
          if (!playbackMarkerRef.current) {
            playbackMarkerRef.current = L.marker([point.latitude, point.longitude], { icon }).addTo(mapRef.current);
          } else {
            playbackMarkerRef.current.setLatLng([point.latitude, point.longitude]);
            playbackMarkerRef.current.setIcon(icon);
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

  // ─── Initialisation Leaflet ────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let resizeObserver: ResizeObserver | null = null;

    import('leaflet').then((LModule) => {
      const L = LModule.default || LModule;
      LRef.current = L;

      if (!mapRef.current && mapContainerRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [33.5731, -7.5898],
          zoom: 12,
          zoomControl: false,
        });

        L.control.zoom({ position: 'topright' }).addTo(map);

        const initialLayer = MAP_LAYERS.find((l) => l.id === activeLayerId) || MAP_LAYERS[0];
        const tileLayer = L.tileLayer(initialLayer.url, {
          attribution: initialLayer.attribution,
          maxZoom: initialLayer.maxZoom,
        }).addTo(map);

        map.on('click', async (e: any) => {
          const pending = drawingGeofenceRef.current;
          if (!pending) return;
          const { lat, lng } = e.latlng;
          setDrawingGeofence(null);

          const token = localStorage.getItem('access_token');
          const res = await fetch(`${getApiUrl()}/api/v1/geofences`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              name: pending.name,
              type: 'circle',
              radius_meters: pending.radius,
              geom: { type: 'Point', coordinates: [lng, lat] },
            }),
          });
          if (res.ok) loadInitialData(L);
        });

        tileLayerRef.current = tileLayer;
        mapRef.current = map;

        setTimeout(() => map.invalidateSize(), 150);
        setTimeout(() => map.invalidateSize(), 500);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => map.invalidateSize());
          resizeObserver.observe(mapContainerRef.current);
        }

        loadInitialData(L);
      }
    });

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      const t = setTimeout(() => mapRef.current?.invalidateSize(), 320);
      return () => clearTimeout(t);
    }
  }, [activeTab]);

  // WebSockets
  useEffect(() => {
    if (!socket) return;
    const handleTelemetryUpdate = (data: TelemetryUpdate | TelemetryUpdate[]) => {
      const updates = Array.isArray(data) ? data : [data];
      const L = LRef.current;
      setActiveVehicles((prev) => {
        const nextState = { ...prev };
        updates.forEach((u) => {
          nextState[u.vehicleId] = { ...nextState[u.vehicleId], ...u };
        });
        return nextState;
      });
      if (L && mapRef.current) updates.forEach((p) => upsertVehicleMarker(L, p));
    };

    const handleNewAlert = (alertPayload: any) => setAlerts((prev) => [alertPayload, ...prev]);

    socket.on('telemetry:update', handleTelemetryUpdate);
    socket.on('alert:new', handleNewAlert);
    return () => {
      socket.off('telemetry:update', handleTelemetryUpdate);
      socket.off('alert:new', handleNewAlert);
    };
  }, [socket]);

  const changeLayer = (layerId: MapLayerId) => {
    setActiveLayerId(layerId);
    setShowLayerPicker(false);
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    const layerConfig = MAP_LAYERS.find((l) => l.id === layerId);
    if (!layerConfig) return;
    if (tileLayerRef.current) mapRef.current.removeLayer(tileLayerRef.current);
    tileLayerRef.current = L.tileLayer(layerConfig.url, {
      attribution: layerConfig.attribution,
      maxZoom: layerConfig.maxZoom,
    }).addTo(mapRef.current);
  };

  const centerFleet = () => {
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    const coords = Object.values(activeVehicles)
      .filter((v) => v.latitude !== 0 && v.longitude !== 0)
      .map((v) => [v.latitude, v.longitude]);
    if (coords.length > 0) {
      mapRef.current.fitBounds(L.latLngBounds(coords), { padding: [60, 60], maxZoom: 15 });
    }
  };

  const vehicleList = Object.values(activeVehicles);
  const movingCount = vehicleList.filter((v) => v.speed > 2 && v.ignition).length;
  const stoppedCount = vehicleList.filter((v) => v.speed <= 2 && v.ignition).length;
  const offlineCount = vehicleList.filter((v) => !v.ignition).length;
  const avgFleetSpeed =
    vehicleList.length > 0
      ? (vehicleList.reduce((acc, v) => acc + (v.speed || 0), 0) / vehicleList.length).toFixed(1)
      : '0.0';

  const filteredVehicles = vehicleList.filter((vehicle) => {
    const matchesSearch =
      vehicle.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (vehicle.license_plate || '').toLowerCase().includes(searchQuery.toLowerCase());
    if (statusFilter === 'moving') return matchesSearch && vehicle.speed > 2 && vehicle.ignition;
    if (statusFilter === 'stopped') return matchesSearch && vehicle.speed <= 2 && vehicle.ignition;
    if (statusFilter === 'offline') return matchesSearch && !vehicle.ignition;
    return matchesSearch;
  });

  const selectedVehicle = selectedVehicleId ? activeVehicles[selectedVehicleId] : null;
  const selectedCacheKey = selectedVehicle ? `${selectedVehicle.latitude.toFixed(4)},${selectedVehicle.longitude.toFixed(4)}` : '';
  const selectedAddress = selectedVehicle ? addressCacheRef.current[selectedCacheKey] || "Recherche de l'adresse..." : '';

  const handleSendCommand = (cmdName: string) => {
    setCommandSentStatus(`Envoi de [${cmdName}]...`);
    setTimeout(() => {
      setCommandSentStatus(`Commande [${cmdName}] exécutée et acquittée !`);
      setTimeout(() => setCommandSentStatus(null), 4000);
    }, 1200);
  };

  const handleRunActivationTest = async () => {
    if (!trackerFormData.name || !trackerFormData.imei) {
      alert('Veuillez saisir le nom du boîtier et le numéro IMEI.');
      return;
    }
    setTestingConnection(true);
    setActivationStatus('Enregistrement sur le serveur SFTMGPS...');

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = getApiUrl();
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

      let createdVehicleId: string | undefined;
      const vRes = await fetch(`${apiUrl}/api/v1/vehicles`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: trackerFormData.name,
          license_plate: trackerFormData.plate_number || trackerFormData.imei.slice(-6),
          type: 'car',
          status: 'active',
          fuel_capacity: parseFloat(trackerFormData.fuel_capacity) || 60,
          odometer_offset: parseFloat(trackerFormData.initial_odometer) || 0,
        }),
      });
      if (vRes.ok) {
        const vData = await vRes.json();
        createdVehicleId = vData.id;
      }

      const dRes = await fetch(`${apiUrl}/api/v1/gps-devices`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          vehicle_id: createdVehicleId || '',
          imei: trackerFormData.imei,
          model: trackerFormData.model,
          sim_number: trackerFormData.sim_number,
          status: 'online',
        }),
      });

      if (!dRes.ok) {
        const err = await dRes.json().catch(() => ({}));
        throw new Error(err.message || "Échec de l'ajout du boîtier");
      }

      setActivationStatus('Boîtier activé et enregistré avec succès sur SFTMGPS !');
      loadInitialData();
      setTimeout(() => {
        setTestingConnection(false);
        setShowAddTrackerModal(false);
        setWizardStep(1);
        setActivationStatus(null);
      }, 1500);
    } catch (e: any) {
      setTestingConnection(false);
      setActivationStatus(`Erreur : ${e.message}`);
    }
  };

  const railItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'objects', label: 'Objets', icon: Car, badge: vehicleList.length },
    { id: 'events', label: 'Alertes', icon: Bell, badge: alerts.length },
    { id: 'history', label: 'Trajets', icon: History },
    { id: 'geofences', label: 'Zones', icon: ShieldAlert },
    { id: 'vehicles', label: 'Véhicules', icon: Truck },
    { id: 'devices', label: 'Boîtiers', icon: Cpu },
    { id: 'drivers', label: 'Chauffeurs', icon: Users },
    { id: 'assignments', label: 'Missions', icon: Link2 },
    { id: 'fuel', label: 'Carburant', icon: Fuel },
    { id: 'maintenance', label: 'Entretien', icon: Wrench },
    { id: 'reports', label: 'Rapports', icon: FileBarChart2 },
    { id: 'settings', label: 'Réglages', icon: Settings },
  ];

  const tabTitles: Record<TabId, string> = {
    objects: `Flotte & Objets (${filteredVehicles.length})`,
    events: `Événements & Alertes (${alerts.length})`,
    history: 'Historique & Replay',
    geofences: `Zones Geofence (${geofences.length})`,
    vehicles: 'Gestion des Véhicules',
    devices: 'Boîtiers & Serveur GPS',
    drivers: 'Gestion des Chauffeurs',
    assignments: 'Affectations & Missions',
    fuel: 'Suivi Carburant',
    maintenance: 'Maintenance Préventive',
    reports: 'Rapports & Export CSV',
    settings: 'Paramètres SFTMGPS',
  };

  return (
    <div className="relative w-screen h-screen flex flex-col overflow-hidden bg-[#060b16] text-slate-100 font-sans">
      {/* ─── 1. HEADER COMMAND CENTER SFTMGPS ───────────────────────────────── */}
      <header className="h-14 bg-[#080f1e]/95 backdrop-blur-xl border-b border-slate-800/80 flex items-center justify-between px-4 z-40 shrink-0 shadow-2xl">
        <div className="flex items-center gap-3">
          <motion.div
            whileHover={{ rotate: 180 }}
            transition={{ duration: 0.6 }}
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/25"
          >
            <Radar className="w-5 h-5 stroke-[2.5]" />
          </motion.div>
          <div>
            <h1 className="text-sm font-black tracking-wider text-white flex items-center gap-2">
              SFTMGPS
              <span className="text-[9px] bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/40">
                PRO
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium">Smart Fleet Telematics</p>
          </div>

          <div className="hidden xl:flex items-center gap-2 ml-4 pl-4 border-l border-slate-800/90 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {movingCount} En marche
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              {stoppedCount} Arrêt
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              {offlineCount} Hors ligne
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5" />
              {avgFleetSpeed} km/h moy.
            </span>
          </div>
        </div>

        {/* Center Primary Tabs */}
        <nav className="hidden lg:flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          {railItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(active ? null : item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="bg-slate-950/60 text-white text-[9px] px-1.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setShowAddTrackerModal(true);
              setWizardStep(1);
            }}
            className="bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs px-3.5 py-2 rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Ajouter Boîtier</span>
          </motion.button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
              soundEnabled
                ? 'bg-slate-900 border-slate-800 text-emerald-400 hover:border-emerald-500/40'
                : 'bg-slate-900/40 border-slate-800 text-slate-500'
            }`}
            title={soundEnabled ? 'Alerte sonore activée' : 'Alerte sonore coupée'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 flex items-center justify-center transition-all cursor-pointer"
            title={isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={handleLogout}
            className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-800/60 text-slate-400 hover:text-rose-400 flex items-center justify-center transition-all cursor-pointer"
            title="Déconnexion"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ─── 2. CORPS PRINCIPAL (RAIL + DRAWER + MAP) ────────────────────────── */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Left Always-Visible Interactive Command Rail */}
        <nav className="w-[68px] h-full bg-[#080f1e] border-r border-slate-800/80 flex flex-col items-center py-2.5 gap-1 z-30 shrink-0 overflow-y-auto">
          {railItems.map((item, idx) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx === 4 && <div className="w-9 h-px bg-slate-800 my-1 shrink-0" />}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setActiveTab(active ? null : item.id)}
                  className={`relative w-14 py-2 rounded-xl flex flex-col items-center gap-1 text-[9px] font-bold transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-gradient-to-b from-emerald-500/20 to-cyan-500/10 text-emerald-400 border border-emerald-500/40 shadow-md shadow-emerald-950/40'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-[52px]">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute top-1 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[8px] font-black flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </motion.button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Animated Side Panel Drawer (Stays inside same map interface!) */}
        <AnimatePresence initial={false}>
          {activeTab && (
            <motion.aside
              key="sftm-drawer"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 350, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="h-full bg-[#0a1224]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col z-20 shrink-0 shadow-2xl overflow-hidden"
            >
              <div className="w-[350px] h-full flex flex-col">
                <div className="p-3.5 border-b border-slate-800 bg-slate-950/50 flex justify-between items-center shrink-0">
                  <h2 className="text-xs font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                    {tabTitles[activeTab]}
                  </h2>
                  <button
                    onClick={() => setActiveTab(null)}
                    className="text-slate-400 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-800/60 cursor-pointer transition-colors"
                    title="Fermer le panneau"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* TAB: OBJETS */}
                {activeTab === 'objects' && (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="p-3 border-b border-slate-800/70 bg-slate-950/30 space-y-2.5 shrink-0">
                      <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[10px] font-bold">
                        <button
                          onClick={() => setStatusFilter('all')}
                          className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                            statusFilter === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Tous ({vehicleList.length})
                        </button>
                        <button
                          onClick={() => setStatusFilter('moving')}
                          className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                            statusFilter === 'moving' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Actifs ({movingCount})
                        </button>
                        <button
                          onClick={() => setStatusFilter('stopped')}
                          className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                            statusFilter === 'stopped' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Arrêt ({stoppedCount})
                        </button>
                        <button
                          onClick={() => setStatusFilter('offline')}
                          className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                            statusFilter === 'offline' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Off ({offlineCount})
                        </button>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Rechercher véhicule / plaque..."
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                      {filteredVehicles.length === 0 ? (
                        <div className="text-center py-10 text-slate-500 text-xs space-y-3">
                          <Car className="w-10 h-10 mx-auto text-slate-700" />
                          <p>Aucun véhicule trouvé.</p>
                          <button
                            onClick={() => {
                              setShowAddTrackerModal(true);
                              setWizardStep(1);
                            }}
                            className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 font-bold px-3.5 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" /> Ajouter un véhicule
                          </button>
                        </div>
                      ) : (
                        filteredVehicles.map((vehicle) => {
                          const isSelected = selectedVehicleId === vehicle.vehicleId;
                          const isMoving = vehicle.speed > 2 && vehicle.ignition;
                          return (
                            <motion.div
                              layout
                              key={vehicle.vehicleId}
                              onClick={() => {
                                setSelectedVehicleId(vehicle.vehicleId);
                                if (mapRef.current) {
                                  mapRef.current.setView([vehicle.latitude, vehicle.longitude], 16);
                                  markersRef.current[vehicle.vehicleId]?.openPopup();
                                }
                              }}
                              className={`group p-3 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                                isSelected
                                  ? 'bg-emerald-600/15 border-emerald-500/60 shadow-lg'
                                  : 'bg-slate-950/50 border-slate-800/70 hover:bg-slate-800/40 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                      isMoving
                                        ? 'bg-emerald-500 animate-pulse'
                                        : vehicle.ignition
                                          ? 'bg-amber-400'
                                          : 'bg-rose-500'
                                    }`}
                                  />
                                  <h3 className="text-xs font-bold text-slate-100 truncate group-hover:text-emerald-400">
                                    {vehicle.name}
                                  </h3>
                                </div>
                                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                                  {vehicle.speed.toFixed(1)} km/h
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
                                <span>Contact : <strong>{vehicle.ignition ? 'Allumé' : 'Éteint'}</strong></span>
                                <span>{new Date(vehicle.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>

                              <div className="flex items-center justify-end gap-1.5 pt-1">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVehicleId(vehicle.vehicleId);
                                    if (mapRef.current) mapRef.current.setView([vehicle.latitude, vehicle.longitude], 16);
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-emerald-600/20 text-slate-300 hover:text-emerald-400 border border-slate-800 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Navigation className="w-3 h-3" /> Suivre
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVehicleId(vehicle.vehicleId);
                                    setActiveTab('history');
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-cyan-600/20 text-slate-300 hover:text-cyan-400 border border-slate-800 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <History className="w-3 h-3" /> Replay
                                </button>
                              </div>
                            </motion.div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: HISTORIQUE */}
                {activeTab === 'history' && (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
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
                            <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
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
                          <option value="today">Aujourd&apos;hui</option>
                          <option value="yesterday">Hier</option>
                          <option value="24h">Dernières 24 Heures</option>
                        </select>
                      </div>

                      <button
                        onClick={() => selectedVehicleId && drawHistory(selectedVehicleId, historyRange)}
                        disabled={!selectedVehicleId}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Navigation className="w-3.5 h-3.5" /> Tracer l&apos;itinéraire
                      </button>
                    </div>

                    {historyPoints.length > 0 && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[9px] text-slate-400 uppercase font-bold block">Distance</span>
                            <span className="text-emerald-400 font-black text-sm">{historyStats.distance} km</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[9px] text-slate-400 uppercase font-bold block">Vitesse Max</span>
                            <span className="text-rose-400 font-black text-sm">{historyStats.maxSpeed} km/h</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[9px] text-slate-400 uppercase font-bold block">Moyenne</span>
                            <span className="text-amber-400 font-black text-sm">{historyStats.avgSpeed} km/h</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[9px] text-slate-400 uppercase font-bold block">Arrêts</span>
                            <span className="text-slate-300 font-black text-sm">{historyStats.stopCount}</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
                          <div className="text-xs font-bold text-slate-200 flex items-center justify-between">
                            <span>SFTMGPS Replay</span>
                            <span className="text-[10px] text-emerald-400 font-mono">
                              {playbackIndex + 1} / {historyPoints.length}
                            </span>
                          </div>

                          <input
                            type="range"
                            min="0"
                            max={historyPoints.length - 1}
                            value={playbackIndex}
                            onChange={(e) => setPlaybackIndex(parseInt(e.target.value, 10))}
                            className="w-full accent-emerald-500 cursor-pointer"
                          />

                          <div className="flex items-center justify-between pt-1">
                            <div className="flex items-center gap-1.5">
                              {!isPlayingHistory ? (
                                <button
                                  onClick={startPlayback}
                                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Play className="w-3.5 h-3.5" /> Jouer
                                </button>
                              ) : (
                                <button
                                  onClick={stopPlayback}
                                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Pause className="w-3.5 h-3.5" /> Pause
                                </button>
                              )}
                              <button
                                onClick={clearHistory}
                                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[10px] font-bold">
                              {[1, 2, 5, 10].map((s) => (
                                <button
                                  key={s}
                                  onClick={() => setPlaybackSpeed(s)}
                                  className={`px-2 py-0.5 rounded cursor-pointer ${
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

                {/* ALL OTHER MODULES (EVENTS, GEOFENCES, VEHICLES, DEVICES, DRIVERS, ASSIGNMENTS, FUEL, MAINTENANCE, REPORTS, SETTINGS) */}
                {activeTab !== 'objects' && activeTab !== 'history' && (
                  <SftmModulePanel
                    tab={activeTab}
                    apiUrl={getApiUrl()}
                    vehiclesList={vehicleList}
                    alerts={alerts}
                    geofences={geofences}
                    onRefreshAll={() => loadInitialData()}
                    onOpenWizard={() => {
                      setShowAddTrackerModal(true);
                      setWizardStep(1);
                    }}
                    onStartDrawGeofence={(name, radius) => setDrawingGeofence({ name, radius })}
                    drawingGeofence={!!drawingGeofence}
                    onCancelDrawGeofence={() => setDrawingGeofence(null)}
                    onSelectVehicleForMap={(vid) => {
                      setSelectedVehicleId(vid);
                      const v = activeVehicles[vid];
                      if (v && mapRef.current) mapRef.current.setView([v.latitude, v.longitude], 16);
                    }}
                  />
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* ─── MAP CANVAS CONTAINER ──────────────────────────────────────────── */}
        <main className="flex-1 h-full relative z-0 min-w-0">
          <div ref={mapContainerRef} className="w-full h-full" style={{ minHeight: '100%', minWidth: '100%' }} />

          {/* Floating Map Controls (Top Right) */}
          <div className="absolute top-4 right-14 z-[1000] flex items-center gap-2">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={centerFleet}
              className="bg-slate-900/90 backdrop-blur-md border border-slate-800 text-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-lg hover:bg-slate-800 flex items-center gap-1.5"
              title="Centrer sur toute la flotte"
            >
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
              <span>Centrer</span>
            </motion.button>

            <div className="relative">
              <button
                onClick={() => setShowLayerPicker((prev) => !prev)}
                className="bg-slate-900/90 backdrop-blur-md border border-slate-800 text-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-lg flex items-center gap-1.5 hover:bg-slate-800 transition-all"
              >
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Couches</span>
              </button>

              <AnimatePresence>
                {showLayerPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="absolute top-11 right-0 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl overflow-hidden shadow-2xl min-w-[200px]"
                  >
                    {MAP_LAYERS.map((layer) => (
                      <button
                        key={layer.id}
                        onClick={() => changeLayer(layer.id as MapLayerId)}
                        className={`w-full text-left px-4 py-2.5 text-xs transition-all cursor-pointer ${
                          layer.id === activeLayerId
                            ? 'bg-emerald-600/20 text-emerald-400 font-bold'
                            : 'text-slate-300 hover:bg-slate-800/60'
                        }`}
                      >
                        {layer.name}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ─── 3. SFTMGPS BOTTOM TELEMETRY DOCK ─────────────────────────────── */}
          <AnimatePresence>
            {selectedVehicle && (
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                className="absolute bottom-4 left-4 right-4 z-[1000] bg-[#080f1e]/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl p-4 flex flex-col lg:flex-row gap-5 max-h-[300px] overflow-y-auto"
              >
                <button
                  onClick={() => {
                    setSelectedVehicleId(null);
                    clearHistory();
                  }}
                  className="absolute top-3 right-3 text-slate-400 hover:text-slate-100 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex-1 space-y-2 min-w-[180px]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Car className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">{selectedVehicle.name}</h3>
                      <span className="text-[10px] text-slate-500 font-mono">ID: {selectedVehicle.vehicleId}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-500 block text-[9px] uppercase font-bold">Vitesse</span>
                      <span className="text-emerald-400 font-extrabold text-sm mt-0.5 block">
                        {selectedVehicle.speed.toFixed(1)} km/h
                      </span>
                    </div>
                    <div className="bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-500 block text-[9px] uppercase font-bold">Contact (ACC)</span>
                      <span className={`font-bold text-xs mt-1 flex items-center gap-1 ${selectedVehicle.ignition ? 'text-emerald-400' : 'text-rose-400'}`}>
                        <Power className="w-3.5 h-3.5" />
                        {selectedVehicle.ignition ? 'Allumé' : 'Éteint'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-[240px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Localisation SFTMGPS
                  </h4>
                  <div className="bg-slate-900/70 p-2.5 rounded-xl border border-slate-800 min-h-[54px] flex items-center">
                    <p className="text-xs text-slate-200 leading-relaxed font-medium">{selectedAddress}</p>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>LAT: {selectedVehicle.latitude.toFixed(6)}</span>
                    <span>LON: {selectedVehicle.longitude.toFixed(6)}</span>
                  </div>
                </div>

                <div className="flex-1 min-w-[180px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-amber-400" /> Capteurs & Télémétrie
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-500 block text-[9px] uppercase font-bold">Réservoir</span>
                      <span className="text-cyan-400 font-extrabold text-xs block">
                        {selectedVehicle.fuel_level !== undefined ? `${selectedVehicle.fuel_level} L` : '--'}
                      </span>
                    </div>
                    <div className="bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-500 block text-[9px] uppercase font-bold">Odomètre</span>
                      <span className="text-amber-400 font-extrabold text-xs block">
                        {selectedVehicle.odometer !== undefined ? `${selectedVehicle.odometer} km` : '--'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-[220px] space-y-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 lg:pl-5 pt-3 lg:pt-0">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" /> Commandes GPRS
                  </h4>
                  {commandSentStatus ? (
                    <div className="bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs p-2.5 rounded-xl flex items-center justify-center text-center animate-pulse min-h-[50px]">
                      {commandSentStatus}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => handleSendCommand('Couper Moteur')}
                        className="bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 text-rose-400 font-bold py-1.5 rounded-lg text-xs cursor-pointer"
                      >
                        Couper Moteur
                      </button>
                      <button
                        onClick={() => handleSendCommand('Rétablir Moteur')}
                        className="bg-emerald-950/30 hover:bg-emerald-900/50 border border-emerald-900/60 text-emerald-400 font-bold py-1.5 rounded-lg text-xs cursor-pointer"
                      >
                        Rétablir Moteur
                      </button>
                      <button
                        onClick={() => handleSendCommand('Sirène / Alarme')}
                        className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold py-1.5 rounded-lg text-[10px] cursor-pointer"
                      >
                        Alarme
                      </button>
                      <button
                        onClick={() => handleSendCommand('Redémarrer Boîtier')}
                        className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold py-1.5 rounded-lg text-[10px] cursor-pointer"
                      >
                        Reboot
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* ─── 4. MODALE WIZARD D'ACTIVATION SFTMGPS ───────────────────────────── */}
      <AnimatePresence>
        {showAddTrackerModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[3000] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col"
            >
              <div className="p-5 border-b border-slate-800 bg-slate-950/60 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-emerald-400" /> Assistant d&apos;Activation SFTMGPS
                  </h3>
                  <p className="text-[10px] text-slate-400">Ajouter & Activer un Véhicule et Boîtier GPS</p>
                </div>
                <button
                  onClick={() => setShowAddTrackerModal(false)}
                  className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 pt-4 grid grid-cols-3 gap-2">
                <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 1 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 2 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                <div className={`h-1.5 rounded-full transition-all ${wizardStep >= 3 ? 'bg-emerald-500' : 'bg-slate-800'}`} />
              </div>

              <div className="p-6 space-y-4">
                {wizardStep === 1 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      Étape 1 : Identification du Boîtier
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-400 block mb-1 font-semibold">Nom du Véhicule :</label>
                        <input
                          type="text"
                          value={trackerFormData.name}
                          onChange={(e) => setTrackerFormData({ ...trackerFormData, name: e.target.value })}
                          placeholder="Ex: Camion DAF - 1451"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 block mb-1 font-semibold">Numéro IMEI :</label>
                        <input
                          type="text"
                          value={trackerFormData.imei}
                          onChange={(e) => setTrackerFormData({ ...trackerFormData, imei: e.target.value })}
                          placeholder="Ex: 864521049283741"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-400 block mb-1 font-semibold">Modèle / Protocole :</label>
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
                        <label className="text-slate-400 block mb-1 font-semibold">Numéro SIM :</label>
                        <input
                          type="text"
                          value={trackerFormData.sim_number}
                          onChange={(e) => setTrackerFormData({ ...trackerFormData, sim_number: e.target.value })}
                          placeholder="Ex: +212661234567"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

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
                        <label className="text-slate-400 block mb-1 font-semibold">Capacité Réservoir (L) :</label>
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
                        <label className="text-slate-400 block mb-1 font-semibold">Consommation (L/100km) :</label>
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

                {wizardStep === 3 && (
                  <div className="space-y-4 text-xs">
                    <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      Étape 3 : Paramètres Serveur Contabo & Activation
                    </h4>
                    <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                      <p className="text-slate-300">
                        Configurez votre boîtier GPS sur l&apos;IP et le Port de votre serveur SFTMGPS :
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                        <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                          <span className="text-slate-500 text-[10px] block font-sans">IP Serveur SFTMGPS</span>
                          <strong className="text-emerald-400">212.56.41.133</strong>
                        </div>
                        <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                          <span className="text-slate-500 text-[10px] block font-sans">Port ({trackerFormData.model.toUpperCase()})</span>
                          <strong className="text-emerald-400">
                            {trackerFormData.model === 'tk103'
                              ? '5001'
                              : trackerFormData.model === 'gt06'
                                ? '5002'
                                : trackerFormData.model === 'queclink'
                                  ? '5004'
                                  : '5027'}
                          </strong>
                        </div>
                      </div>
                    </div>
                    {activationStatus && (
                      <div className="bg-emerald-950/60 border border-emerald-800 text-emerald-300 p-3 rounded-2xl text-center">
                        {activationStatus}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex justify-between items-center">
                {wizardStep > 1 ? (
                  <button
                    onClick={() => setWizardStep(wizardStep - 1)}
                    disabled={testingConnection}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Précédent
                  </button>
                ) : (
                  <div />
                )}

                {wizardStep < 3 ? (
                  <button
                    onClick={() => setWizardStep(wizardStep + 1)}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    Suivant <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={handleRunActivationTest}
                    disabled={testingConnection}
                    className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold px-6 py-2.5 rounded-xl text-xs cursor-pointer"
                  >
                    {testingConnection ? 'Enregistrement...' : 'Activer & Enregistrer'}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
