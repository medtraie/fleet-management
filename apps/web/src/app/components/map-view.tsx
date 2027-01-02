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
  Award,
  Share2,
  Activity,
  Ruler,
  Eye,
  Tag,
  Route,
  LocateFixed,
  Compass,
  ExternalLink,
  PlayCircle,
  LayoutGrid,
  MessageSquare,
  Camera,
  FolderTree,
  BarChart3,
  Boxes,
  Stethoscope,
  Terminal,
  FolderLock,
  ShieldCheck,
  MessageCircle,
  FileSignature,
  Smartphone,
  KeyRound,
  ClipboardCheck,
  Wrench,
  SlidersHorizontal,
  CreditCard,
  Thermometer,
  CalendarCheck2,
  Droplets,
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { useSocket } from '../../providers/root-providers';
import { SftmModulePanel } from './sftm-panels';
import { SftmIntelPanel } from './sftm-intel-panel';
import { SftmRadarPanel, RadarItem, RadarAlertItem } from './sftm-radar-panel';
import { SftmDiagnosticPanel } from './sftm-diagnostic-panel';
import { DEFAULT_MOROCCO_RADARS } from '../../lib/scdb-morocco-radars';
import {
  renderTopDownVehicleSvg,
  DEFAULT_TRACEUR_PROFILE,
  TraceurProfile,
} from '../../lib/traceur-icons';
import {
  SmartTraceReasoner,
  filterGpsJitter,
  catmullRomSpline,
  snapPointToPath,
} from '../../lib/smart-trace-reasoner';
import {
  LiveVehicleMotionState,
  classifyLivePacket,
  computeBearingDeg,
  computeLookAheadBearing,
  computeSymmetricTangentBearing,
  smoothHeadingUnwrapped,
  haversineDistanceMeters,
  lerpAngleDeg,
  nextAdaptiveDuration,
  stepLiveVehicleMotion,
} from '../../lib/live-motion';
import { SFTM_LANGUAGES, SFTM_DICT, SftmLang } from '../../lib/sftm-i18n';
import {
  SftmBentoCockpit,
  SftmTelemetryGraph,
  SftmDashcamWidget,
  SftmCommandPalette,
} from './sftm-bento-cockpit';
import {
  SftmSettingsCenter,
  SftmMasterSettings,
  loadMasterSettings,
} from './sftm-settings-center';
import { SftmReportsCenter } from './sftm-reports-center';
import { SftmFuelCenter, FuelCenterTab } from './sftm-fuel-center';
import { SftmMaintenanceCenter, MaintenanceCenterTab } from './sftm-maintenance-center';
import { SftmMissionsCenter, MissionsCenterTab } from './sftm-missions-center';
import { SftmAnalyticsCenter, AnalyticsCenterTab } from './sftm-analytics-center';
import { SftmAlertsSecurityCenter, AlertsSecurityTab } from './sftm-alerts-security-center';
import { SftmMediaCommsCenter, MediaCommsTab } from './sftm-media-comms-center';
import { SftmFleetHardwareCenter, FleetHardwareTab } from './sftm-fleet-hardware-center';
import { SftmTrajetsCenter, TrajetsCenterTab } from './sftm-trajets-center';
import { SftmReplayDock } from './sftm-replay-dock';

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
  altitude?: number;
  satellites?: number;
  license_plate?: string;
  group_id?: string | null;
}

type TabId =
  | 'objects'
  | 'events'
  | 'radar'
  | 'history'
  | 'geofences'
  | 'eco'
  | 'intel'
  | 'diagnostic'
  | 'commands'
  | 'docs'
  | 'security'
  | 'whatsapp'
  | 'epod'
  | 'archive'
  | 'users'
  | 'dvir'
  | 'service'
  | 'revision'
  | 'activation'
  | 'trip_pnl'
  | 'cold_chain'
  | 'carburant'
  | 'ai_fuel'
  | 'scheduled'
  | 'traceur'
  | 'media'
  | 'chat'
  | 'vehicles'
  | 'devices'
  | 'sensors'
  | 'drivers'
  | 'assignments'
  | 'fuel'
  | 'sharing'
  | 'reports'
  | 'settings';

const MAP_LAYERS = [
  {
    id: 'google_roadmap',
    name: 'Google Maps (Plan)',
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'] as string[],
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_traffic',
    name: 'Google Traffic (Trafic Live)',
    url: 'https://mt{s}.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'] as string[],
    attribution: '© Google Traffic',
    maxZoom: 20,
  },
  {
    id: 'google_satellite',
    name: 'Google Maps (Satellite)',
    url: 'https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'] as string[],
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'google_hybrid',
    name: 'Google Maps (Hybride)',
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'] as string[],
    attribution: '© Google',
    maxZoom: 20,
  },
  {
    id: 'osm',
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'] as string[],
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  },
  {
    id: 'dark',
    name: 'SFTMGPS Dark Mode',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    subdomains: ['a', 'b', 'c', 'd'] as string[],
    attribution: '© OpenStreetMap © CARTO',
    maxZoom: 20,
  },
] as const;

type MapLayerId = typeof MAP_LAYERS[number]['id'];
type CameraMode = 'smart' | 'lock' | 'nav' | 'overview' | 'free';

const CAMERA_MODES: { id: CameraMode; label: string; short: string; desc: string }[] = [
  { id: 'smart', label: 'Smart Box', short: 'Smart', desc: 'Recentre uniquement près des bords (0 tuile noire)' },
  { id: 'lock', label: 'Verrouillé', short: 'Centré', desc: 'Suit le véhicule centré en douceur' },
  { id: 'nav', label: 'Navigation z17', short: 'Nav 17', desc: 'Zoom rue rapproché avec suivi fluide' },
  { id: 'overview', label: 'Vue Globale', short: 'Global', desc: 'Affiche tout le trajet ou la flotte sans bouger' },
  { id: 'free', label: 'Caméra Libre', short: 'Libre', desc: 'Contrôle manuel libre de la carte' },
];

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
  const tailsDataRef = useRef<{ [key: string]: [number, number][] }>({});
  const tailLayersRef = useRef<{ [key: string]: any }>({});
  const geofenceLayersRef = useRef<any[]>([]);
  const poiLayersRef = useRef<any[]>([]);
  const routeLayersRef = useRef<any[]>([]);
  const rulerLayersRef = useRef<any[]>([]);
  const tempRouteLayerRef = useRef<any>(null);
  const searchPinRef = useRef<any>(null);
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

  // ─── GPSWOX Pro Map Toolbar Toggles ────────────────────────────────────────
  const [showObjectsOnMap, setShowObjectsOnMap] = useState(true);
  const [showLabelsOnMap, setShowLabelsOnMap] = useState(true);
  const [showTailsOnMap, setShowTailsOnMap] = useState(true);
  const [showZonesOnMap, setShowZonesOnMap] = useState(true);
  const [clusterMode, setClusterMode] = useState(false);
  const clusterLayersRef = useRef<any[]>([]);
  const [autoFollow, setAutoFollow] = useState(false);
  const [rulerActive, setRulerActive] = useState(false);
  const [rulerDistanceKm, setRulerDistanceKm] = useState(0);
  const rulerPointsRef = useRef<[number, number][]>([]);
  const rulerActiveRef = useRef(false);

  // Address Search & Street View Widget
  const [showAddressSearch, setShowAddressSearch] = useState(false);
  const [mapAddressInput, setMapAddressInput] = useState('');
  const [streetViewCoords, setStreetViewCoords] = useState<{ lat: number; lng: number; title: string } | null>(null);

  // Interactive Map Creation Modes (Geofence / POI / Planned Route / Mission Pickup Pin)
  const [drawingGeofence, setDrawingGeofence] = useState<{
    name: string;
    radius: number;
    color: string;
    shape: 'circle' | 'rectangle' | 'polygon';
  } | null>(null);
  const drawingGeofenceRef = useRef<{
    name: string;
    radius: number;
    color: string;
    shape: 'circle' | 'rectangle' | 'polygon';
  } | null>(null);
  const [zonePoints, setZonePoints] = useState<[number, number][]>([]);
  const zonePointsRef = useRef<[number, number][]>([]);
  const tempZoneLayerRef = useRef<any>(null);

  const [placingPoi, setPlacingPoi] = useState<{ name: string; category: string; color: string; description: string } | null>(null);
  const placingPoiRef = useRef<{ name: string; category: string; color: string; description: string } | null>(null);

  const [drawingRoute, setDrawingRoute] = useState<{ name: string; color: string } | null>(null);
  const drawingRouteRef = useRef<{ name: string; color: string } | null>(null);
  const [routeWaypoints, setRouteWaypoints] = useState<[number, number][]>([]);
  const routeWaypointsRef = useRef<[number, number][]>([]);

  const [pickingMissionPickup, setPickingMissionPickup] = useState(false);
  const pickingMissionPickupRef = useRef(false);
  const [pickedMissionPickup, setPickedMissionPickup] = useState<{ address: string; lat: number; lng: number; ts: number } | null>(null);

  // Live GPS Demo Simulator
  const [simulatingDemo, setSimulatingDemo] = useState(false);
  const demoTimerRef = useRef<any>(null);

  useEffect(() => {
    drawingGeofenceRef.current = drawingGeofence;
  }, [drawingGeofence]);
  useEffect(() => {
    zonePointsRef.current = zonePoints;
  }, [zonePoints]);
  useEffect(() => {
    pickingMissionPickupRef.current = pickingMissionPickup;
  }, [pickingMissionPickup]);
  useEffect(() => {
    placingPoiRef.current = placingPoi;
  }, [placingPoi]);
  useEffect(() => {
    drawingRouteRef.current = drawingRoute;
  }, [drawingRoute]);
  useEffect(() => {
    routeWaypointsRef.current = routeWaypoints;
  }, [routeWaypoints]);
  useEffect(() => {
    rulerActiveRef.current = rulerActive;
  }, [rulerActive]);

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

  // Data Collections
  const [alerts, setAlerts] = useState<any[]>([]);
  const [geofences, setGeofences] = useState<any[]>([]);
  const [pois, setPois] = useState<any[]>([]);
  const [plannedRoutes, setPlannedRoutes] = useState<any[]>([]);
  const [vehicleGroups, setVehicleGroups] = useState<any[]>([]);
  const [radars, setRadars] = useState<RadarItem[]>(DEFAULT_MOROCCO_RADARS);
  const [radarAlerts, setRadarAlerts] = useState<RadarAlertItem[]>([]);
  const [showRadarsOnMap, setShowRadarsOnMap] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [activeViolationBanner, setActiveViolationBanner] = useState<RadarAlertItem | null>(null);
  const radarsLayerRef = useRef<any>(null);
  const violationPulseRef = useRef<any>(null);
  const radarCooldownRef = useRef<Record<string, number>>({});
  const [groupByFolder, setGroupByFolder] = useState(false);
  const [showBentoCockpit, setShowBentoCockpit] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return loadMasterSettings().openCockpitOnLogin !== false;
    }
    return true;
  });
  const [showSettingsCenter, setShowSettingsCenter] = useState(false);
  const [showReportsCenter, setShowReportsCenter] = useState(false);
  const [showFuelCenter, setShowFuelCenter] = useState(false);
  const [fuelCenterTab, setFuelCenterTab] = useState<FuelCenterTab>('estimation');
  const [showMaintenanceCenter, setShowMaintenanceCenter] = useState(false);
  const [maintenanceCenterTab, setMaintenanceCenterTab] = useState<MaintenanceCenterTab>('revision');
  const [showMissionsCenter, setShowMissionsCenter] = useState(false);
  const [missionsCenterTab, setMissionsCenterTab] = useState<MissionsCenterTab>('assignments');
  const [showAnalyticsCenter, setShowAnalyticsCenter] = useState(false);
  const [analyticsCenterTab, setAnalyticsCenterTab] = useState<AnalyticsCenterTab>('safety');
  const [showAlertsCenter, setShowAlertsCenter] = useState(false);
  const [alertsCenterTab, setAlertsCenterTab] = useState<AlertsSecurityTab>('events');
  const [showMediaCommsCenter, setShowMediaCommsCenter] = useState(false);
  const [mediaCommsTab, setMediaCommsTab] = useState<MediaCommsTab>('media');
  const [showFleetHardwareCenter, setShowFleetHardwareCenter] = useState(false);
  const [fleetHardwareTab, setFleetHardwareTab] = useState<FleetHardwareTab>('vehicles');
  const [showTrajetsCenter, setShowTrajetsCenter] = useState(false);
  const [trajetsCenterTab, setTrajetsCenterTab] = useState<TrajetsCenterTab>('history');
  const [meContext, setMeContext] = useState<{
    accountType: 'super_admin' | 'reseller' | 'sub_reseller' | 'client';
    isSuperAdmin: boolean;
    isReseller: boolean;
    isClient: boolean;
    enforcedHiddenModules: string[];
    tenantName?: string;
  } | null>(null);
  const [impersonatingName, setImpersonatingName] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sftm_impersonating_name');
    }
    return null;
  });
  const [objectSort, setObjectSort] = useState<'status' | 'speed' | 'name'>('status');
  const [hubSubModes, setHubSubModes] = useState<Record<string, TabId>>({});
  const [hiddenModules, setHiddenModules] = useState<string[]>(() => loadMasterSettings().hiddenModules || []);
  const [uiVisibility, setUiVisibility] = useState(() => loadMasterSettings().uiVisibility);
  const [followOnlyVehicleId, setFollowOnlyVehicleId] = useState<string | null>(null);
  const followOnlyVehicleIdRef = useRef<string | null>(null);
  const followIsolateEnabledRef = useRef<boolean>(loadMasterSettings().isolateFollowedVehicle !== false);
  const liveRefreshSecondsRef = useRef<number>(loadMasterSettings().liveRefreshSeconds || 3);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [rightToolbarOpen, setRightToolbarOpen] = useState(false);
  const [dashcamVehicleId, setDashcamVehicleId] = useState<string | null>(null);
  const [telemetrySamples, setTelemetrySamples] = useState<{ [key: string]: { speed: number; fuel_level?: number }[] }>({});
  const [showWidgetConfig, setShowWidgetConfig] = useState(false);
  const [lang, setLang] = useState<SftmLang>(() => {
    if (typeof window !== 'undefined') {
      const s = localStorage.getItem('sftm_lang') as SftmLang | null;
      if (s && SFTM_DICT[s]) return s;
    }
    return 'fr';
  });
  const t = SFTM_DICT[lang];
  const langDir = SFTM_LANGUAGES.find((l) => l.code === lang)?.dir || 'ltr';
  const [showCameraMenu, setShowCameraMenu] = useState(false);
  const [dockMinimized, setDockMinimized] = useState(false);
  const [hudWidgets, setHudWidgets] = useState<{
    graph: boolean;
    gprs: boolean;
    sensors: boolean;
    streetView: boolean;
    location: boolean;
    driver: boolean;
  }>(() => {
    const defaults = { graph: true, gprs: true, sensors: true, streetView: true, location: true, driver: false };
    if (typeof window !== 'undefined') {
      try {
        const master = loadMasterSettings();
        if (master?.uiVisibility) {
          return {
            graph: master.uiVisibility.dockGraph !== false,
            gprs: master.uiVisibility.dockGprs !== false,
            sensors: master.uiVisibility.dockSensors !== false,
            streetView: master.uiVisibility.dockStreetView !== false,
            location: master.uiVisibility.dockLocation !== false,
            driver: master.uiVisibility.dockDriver === true,
          };
        }
        const saved = localStorage.getItem('sftm_hud_widgets');
        if (saved) return { ...defaults, ...JSON.parse(saved) };
      } catch {}
    }
    return defaults;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [historyRange, setHistoryRange] = useState('today');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 16));
  const [historySmoothCurves, setHistorySmoothCurves] = useState(true);
  const [historyRoadMatch, setHistoryRoadMatch] = useState(true);
  const [historyFilterJitter, setHistoryFilterJitter] = useState(true);
  const [historyColorBySpeed, setHistoryColorBySpeed] = useState(false);
  const [historyShowNumbers, setHistoryShowNumbers] = useState(true);
  const [historyMatchStatus, setHistoryMatchStatus] = useState<{
    loading: boolean;
    matchedPct: number;
    rejectedDetours: number;
    mode: string;
  } | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('smart');
  const cameraModeRef = useRef<CameraMode>('smart');
  const lastCameraPanTsRef = useRef<number>(0);
  const cameraPosRef = useRef<[number, number] | null>(null);
  const tailPolylinesRef = useRef<Record<string, { casing: any; line: any }>>({});
  const [historyPoints, setHistoryPoints] = useState<any[]>([]);
  const [historyStats, setHistoryStats] = useState({ distance: 0, maxSpeed: 0, avgSpeed: 0, stopCount: 0 });
  const [isPlayingHistory, setIsPlayingHistory] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const playbackTimerRef = useRef<any>(null);
  const playbackMarkerRef = useRef<any>(null);
  const historyPolylineRef = useRef<any>(null);
  const historyWaypointsRef = useRef<any>(null);
  const [historyStopsList, setHistoryStopsList] = useState<
    { num: number; label: string; lat: number; lng: number; time: string; speed: number; type: 'start' | 'stop' | 'end' | 'point' }[]
  >([]);

  const [commandSentStatus, setCommandSentStatus] = useState<string | null>(null);
  const [pendingEngineCut, setPendingEngineCut] = useState<boolean>(false);
  const [drawerWideOverride, setDrawerWideOverride] = useState<boolean | null>(null);
  const addressCacheRef = useRef<{ [key: string]: string }>({});
  const traceurProfilesRef = useRef<Record<string, TraceurProfile>>({});
  const liveMotionRef = useRef<Record<string, LiveVehicleMotionState>>({});
  const liveRafRef = useRef<number | null>(null);
  const routePathRef = useRef<[number, number][]>([]);
  const playbackBearingRef = useRef<number>(0);
  const replaySegIdxRef = useRef<number>(0);
  const replaySegProgressRef = useRef<number>(0);
  const autoFollowRef = useRef(false);
  const selectedVehicleIdRef = useRef<string | null>(null);
  const [snappedRouteCoords, setSnappedRouteCoords] = useState<[number, number][]>([]);

  useEffect(() => {
    autoFollowRef.current = autoFollow;
  }, [autoFollow]);

  useEffect(() => {
    selectedVehicleIdRef.current = selectedVehicleId;
  }, [selectedVehicleId]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    followOnlyVehicleIdRef.current = followOnlyVehicleId;
  }, [followOnlyVehicleId]);

  useEffect(() => {
    const turbo = loadMasterSettings().turboPerformanceMode !== false;
    document.body.classList.toggle('sftm-turbo', turbo);
    const token = localStorage.getItem('access_token');
    if (token) {
      fetch(`${getApiUrl()}/api/v1/fleet-tools/me-context`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((ctx) => {
          if (ctx) setMeContext(ctx);
        })
        .catch(() => {});
    }
  }, []);

  const applyMasterSettings = (s: SftmMasterSettings) => {
    document.body.classList.toggle('sftm-turbo', s.turboPerformanceMode !== false);
    const nextHidden = Array.isArray(s.hiddenModules) ? s.hiddenModules : [];
    setHiddenModules(nextHidden);
    if (s.uiVisibility) {
      setUiVisibility(s.uiVisibility);
      const nextWidgets = {
        graph: s.uiVisibility.dockGraph !== false,
        gprs: s.uiVisibility.dockGprs !== false,
        sensors: s.uiVisibility.dockSensors !== false,
        streetView: s.uiVisibility.dockStreetView !== false,
        location: s.uiVisibility.dockLocation !== false,
        driver: s.uiVisibility.dockDriver === true,
      };
      setHudWidgets(nextWidgets);
      try {
        localStorage.setItem('sftm_hud_widgets', JSON.stringify(nextWidgets));
      } catch {}
    }
    if (activeTab && activeTab !== 'settings' && nextHidden.includes(activeTab)) {
      setActiveTab(null);
    }
    followIsolateEnabledRef.current = s.isolateFollowedVehicle !== false;
    liveRefreshSecondsRef.current = Math.max(2, Number(s.liveRefreshSeconds || 3));
    setCameraMode(s.defaultCameraMode);
    cameraModeRef.current = s.defaultCameraMode;
    setSoundEnabled(s.soundAlertsEnabled);
    setShowLabelsOnMap(s.showLabelsOnStart);
    setShowTailsOnMap(s.showTailsOnStart);
    setShowZonesOnMap(s.showZonesOnStart);
    setHistoryRoadMatch(s.defaultRoadMatch);
    if (s.defaultMapLayer && s.defaultMapLayer !== activeLayerId) {
      changeLayer(s.defaultMapLayer as MapLayerId);
    }
    if (s.language && SFTM_DICT[s.language as SftmLang]) {
      setLang(s.language as SftmLang);
      try {
        localStorage.setItem('sftm_lang', s.language);
      } catch {}
    }
  };

  // Dedicated instant live-follow polling fallback (guarantees immediate updates every 2-3s)
  useEffect(() => {
    if (!followOnlyVehicleId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (!token || cancelled) return;
        // Skip HTTP poll if WebSocket already delivered a live packet within the last 5 seconds
        const existingMotion = liveMotionRef.current[followOnlyVehicleId];
        if (existingMotion && performance.now() - existingMotion.lastPacketTimeMs < 5000 && socket?.connected) {
          return;
        }
        const res = await fetch(`${getApiUrl()}/api/v1/telemetry/latest`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const rows = await res.json();
        if (!Array.isArray(rows) || cancelled) return;
        const target = rows.find((r: any) => r.vehicleId === followOnlyVehicleId);
        if (!target || !LRef.current || !mapRef.current) return;
        const parsed: TelemetryUpdate = {
          vehicleId: target.vehicleId,
          name: target.name || activeVehicles[target.vehicleId]?.name || 'Véhicule',
          latitude: Number(target.latitude),
          longitude: Number(target.longitude),
          speed: Number(target.speed || 0),
          course: Number(target.course || 0),
          ignition: Boolean(target.ignition),
          timestamp: target.timestamp || new Date().toISOString(),
          fuel_level: target.fuel_level !== undefined ? Number(target.fuel_level) : undefined,
          odometer: target.odometer !== undefined ? Number(target.odometer) : undefined,
          satellites: target.satellites !== undefined ? Number(target.satellites) : undefined,
          license_plate: target.license_plate,
          group_id: target.group_id,
        };
        setActiveVehicles((prev) => ({ ...prev, [parsed.vehicleId]: { ...prev[parsed.vehicleId], ...parsed } }));
        upsertVehicleMarker(LRef.current, parsed, showLabelsOnMap, true);
      } catch {}
    };

    poll();
    const intervalMs = Math.max(2000, (liveRefreshSecondsRef.current || 3) * 1000);
    const timer = setInterval(poll, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [followOnlyVehicleId, showLabelsOnMap]);

  const startLiveFollow = (vehicle: TelemetryUpdate) => {
    const L = LRef.current;
    const map = mapRef.current;
    setClusterMode(false);
    setShowObjectsOnMap(true);
    setSelectedVehicleId(vehicle.vehicleId);
    selectedVehicleIdRef.current = vehicle.vehicleId;
    setAutoFollow(true);
    autoFollowRef.current = true;
    setCameraMode('lock');
    cameraModeRef.current = 'lock';

    if (followIsolateEnabledRef.current) {
      setFollowOnlyVehicleId(vehicle.vehicleId);
      followOnlyVehicleIdRef.current = vehicle.vehicleId;
      if (map) {
        // Hide ALL other vehicle markers and tails immediately for clean isolated tracking
        Object.keys(markersRef.current).forEach((vid) => {
          if (vid !== vehicle.vehicleId) {
            try {
              map.removeLayer(markersRef.current[vid]);
            } catch {}
            delete markersRef.current[vid];
          }
        });
        Object.keys(tailLayersRef.current).forEach((vid) => {
          if (vid !== vehicle.vehicleId) {
            try {
              map.removeLayer(tailLayersRef.current[vid]);
            } catch {}
            delete tailLayersRef.current[vid];
            delete tailPolylinesRef.current[vid];
          }
        });
      }
    }

    if (L && map) {
      if (!markersRef.current[vehicle.vehicleId]) {
        upsertVehicleMarker(L, vehicle, showLabelsOnMap, true);
      }
      const m = markersRef.current[vehicle.vehicleId];
      if (m) {
        m.setZIndexOffset?.(1200);
        const curM = liveMotionRef.current[vehicle.vehicleId];
        const liveCourse = Number(vehicle.course || 0);
        if (curM && liveCourse > 0 && Math.abs(curM.curBearing % 360) < 0.5) {
          curM.curBearing = liveCourse;
          curM.startBearing = liveCourse;
          curM.targetBearing = liveCourse;
        }
        const el = m.getElement?.();
        const rot = el?.querySelector?.('.sftm-car-rotator') as HTMLElement | null;
        if (rot && curM) {
          rot.style.transition = 'none';
          rot.style.transform = `rotate(${curM.curBearing}deg)`;
        }
      }
      const cur = liveMotionRef.current[vehicle.vehicleId];
      const focusLat = cur?.curLat ?? vehicle.latitude;
      const focusLng = cur?.curLng ?? vehicle.longitude;
      cameraPosRef.current = [focusLat, focusLng];
      map.setView([focusLat, focusLng], 17, { animate: false });
      map.invalidateSize?.();
    }
  };

  const stopLiveFollow = () => {
    setFollowOnlyVehicleId(null);
    followOnlyVehicleIdRef.current = null;
    setAutoFollow(false);
    autoFollowRef.current = false;
    cameraPosRef.current = null;
    const L = LRef.current;
    if (L && mapRef.current) {
      Object.values(activeVehicles).forEach((v) => {
        upsertVehicleMarker(L, v, showLabelsOnMap, showTailsOnMap);
      });
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      mapRef.current?.invalidateSize?.();
    }, 180);
    return () => clearTimeout(t);
  }, [activeTab]);

  // 60fps Lockstep Camera Controller:
  // - In 'lock' / 'nav': smoothly tracks the marker via animate:false (no fighting Leaflet PosAnimation!)
  //   with pixel-threshold gating so map tiles stay crisp (updateWhenIdle: false).
  // - In 'smart': keeps the vehicle inside the central 55% safe box with gentle panning.
  const applyCameraFollow = (lat: number, lng: number, force = false) => {
    const map = mapRef.current;
    if (!map || map._animatingZoom) return;
    const mode = cameraModeRef.current;
    if (mode === 'free' || mode === 'overview') return;

    const now = performance.now();
    if (mode === 'smart') {
      const bounds = map.getBounds?.();
      if (!force && bounds) {
        const padded = bounds.pad(-0.22);
        if (padded.contains([lat, lng])) return;
      }
      if (!force && now - lastCameraPanTsRef.current < 500) return;
      lastCameraPanTsRef.current = now;
      cameraPosRef.current = [lat, lng];
      map.panTo([lat, lng], { animate: true, duration: 0.4 });
      return;
    }

    if (mode === 'nav' && (map.getZoom?.() || 12) < 16) {
      lastCameraPanTsRef.current = now;
      cameraPosRef.current = [lat, lng];
      map.setView([lat, lng], 17, { animate: false });
      return;
    }

    // Lockstep 60fps follow ('lock' & 'nav'): damped interpolation without Leaflet PosAnimation fight
    if (force || !cameraPosRef.current) {
      cameraPosRef.current = [lat, lng];
      map.panTo([lat, lng], { animate: false, noMoveStart: true });
      return;
    }
    const [prevCamLat, prevCamLng] = cameraPosRef.current;
    const alpha = 0.22;
    const nextCamLat = prevCamLat + (lat - prevCamLat) * alpha;
    const nextCamLng = prevCamLng + (lng - prevCamLng) * alpha;
    cameraPosRef.current = [nextCamLat, nextCamLng];

    // Only call panTo when camera actually moved >= 1px on screen to avoid redundant DOM writes
    const center = map.getCenter?.();
    if (center && map.latLngToContainerPoint) {
      const p1 = map.latLngToContainerPoint(center);
      const p2 = map.latLngToContainerPoint([nextCamLat, nextCamLng]);
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 1) return;
    }
    map.panTo([nextCamLat, nextCamLng], { animate: false, noMoveStart: true });
  };

  const switchCameraMode = (mode: CameraMode) => {
    setCameraMode(mode);
    cameraModeRef.current = mode;
    const map = mapRef.current;
    if (!map) return;
    if (mode === 'free') {
      setAutoFollow(false);
      return;
    }
    if (mode === 'overview') {
      setAutoFollow(false);
      if (historyPolylineRef.current?.getBounds) {
        map.fitBounds(historyPolylineRef.current.getBounds(), { padding: [55, 55], maxZoom: 16 });
      } else {
        centerFleet();
      }
      return;
    }
    setAutoFollow(true);
    if (selectedVehicleId) {
      const cur = liveMotionRef.current[selectedVehicleId];
      const veh = activeVehicles[selectedVehicleId];
      const lat = cur?.curLat ?? veh?.latitude;
      const lng = cur?.curLng ?? veh?.longitude;
      if (lat && lng) {
        if (mode === 'nav') {
          map.setView([lat, lng], 17, { animate: true });
        } else {
          applyCameraFollow(lat, lng, true);
        }
      }
    }
  };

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

  const buildCarIcon = (
    L: any,
    ignition: boolean,
    speed: number,
    course?: number,
    labelText?: string,
    vehicleId?: string,
  ) => {
    const prof: TraceurProfile =
      (vehicleId && traceurProfilesRef.current[vehicleId]) || DEFAULT_TRACEUR_PROFILE;
    const isMoving = speed > 2 && ignition;
    const statusColor = isMoving ? '#10b981' : ignition ? '#f59e0b' : '#ef4444';
    const bodyColor = prof.colorByStatus ? statusColor : prof.color || '#f8fafc';
    const glowColor = isMoving
      ? 'rgba(16,185,129,0.40)'
      : ignition
        ? 'rgba(245,158,11,0.35)'
        : 'rgba(239,68,68,0.25)';
    const rotation = prof.rotateHeading !== false ? course || 0 : 0;
    const uid = `m-${Math.random().toString(36).slice(2, 8)}`;
    const px = Math.min(36, Math.max(20, Number(prof.size || 28)));
    const svgHtml = renderTopDownVehicleSvg(prof.iconType || 'sedan', bodyColor, px, ignition);

    const labelBadge = labelText
      ? `<div class="sftm-label-badge" style="position:absolute;top:-18px;left:50%;transform:translateX(-50%);white-space:nowrap;background:rgba(8,15,30,0.92);border:1px solid rgba(16,185,129,0.45);color:#f8fafc;font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.5);z-index:20;pointer-events:none;">${labelText} • <span style="color:#34d399">${speed.toFixed(0)} km/h</span></div>`
      : '';

    return L.divIcon({
      className: `custom-3d-marker ${prof.smoothMove !== false ? 'sftm-smooth-marker' : ''}`,
      html: `
        <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;overflow:visible;">
          <style>
            @keyframes ${uid}-pulse {
              0%   { transform:scale(0.7); opacity:0.75; }
              65%  { transform:scale(1.45); opacity:0.0; }
              100% { transform:scale(0.7); opacity:0.0; }
            }
          </style>
          ${labelBadge}
          ${prof.showPulse !== false ? `<div class="sftm-pulse-ring" style="position:absolute;width:30px;height:30px;border-radius:50%;background:${glowColor};animation:${uid}-pulse 2.2s infinite ease-out;pointer-events:none;"></div>` : ''}
          <div class="sftm-car-rotator" style="position:relative;z-index:10;width:${px}px;height:${px}px;transform:rotate(${rotation}deg);transform-origin:center center;display:flex;align-items:center;justify-content:center;pointer-events:none;">
            ${svgHtml}
          </div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      popupAnchor: [0, -24],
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

  const updateLiveTailTip = (vid: string, curLat: number, curLng: number, showTail: boolean) => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (!showTail) {
      if (tailLayersRef.current[vid]) {
        try {
          map.removeLayer(tailLayersRef.current[vid]);
        } catch {}
        delete tailLayersRef.current[vid];
        delete tailPolylinesRef.current[vid];
      }
      return;
    }

    const basePts = tailsDataRef.current[vid] || [];
    const livePts: [number, number][] = [...basePts, [curLat, curLng]];
    if (livePts.length < 2) return;

    const existing = tailPolylinesRef.current[vid];
    if (existing && tailLayersRef.current[vid]) {
      existing.casing.setLatLngs(livePts);
      existing.line.setLatLngs(livePts);
      return;
    }

    const casing = L.polyline(livePts, {
      color: '#050811',
      weight: 6,
      opacity: 0.45,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 1.0,
    });
    const line = L.polyline(livePts, {
      color: '#10b981',
      weight: 3.5,
      opacity: 0.92,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 1.0,
    });
    tailPolylinesRef.current[vid] = { casing, line };
    tailLayersRef.current[vid] = L.layerGroup([casing, line]).addTo(map);
  };

  const ensureLiveAnimatorRunning = () => {
    if (liveRafRef.current !== null) return;
    const tick = (nowMs: number) => {
      let anyActive = false;
      const entries = Object.entries(liveMotionRef.current);
      for (const [vid, st] of entries) {
        const marker = markersRef.current[vid];
        if (!marker) continue;
        const prof = traceurProfilesRef.current[vid] || DEFAULT_TRACEUR_PROFILE;
        const isFollowed =
          followOnlyVehicleIdRef.current === vid ||
          (autoFollowRef.current && selectedVehicleIdRef.current === vid);
        if (prof.smoothMove === false && !isFollowed) continue;

        const res = stepLiveVehicleMotion(st, nowMs);
        if (res.active) anyActive = true;
        marker.setLatLng([res.lat, res.lng]);
        const el = marker.getElement?.();
        if (el) {
          el.style.transition = 'none';
          const rot = el.querySelector?.('.sftm-car-rotator') as HTMLElement | null;
          if (rot && prof.rotateHeading !== false) {
            rot.style.transition = 'none';
            rot.style.transform = `rotate(${res.bearing}deg)`;
          }
        }

        // Keep tail tip welded directly underneath the moving vehicle icon (zero ahead/backward loop!)
        const shouldDrawTail = isFollowed || showTailsOnMap;
        if (shouldDrawTail && (tailsDataRef.current[vid]?.length || 0) >= 1) {
          updateLiveTailTip(vid, res.lat, res.lng, true);
        }

        if (isFollowed && mapRef.current && routePathRef.current.length < 2) {
          applyCameraFollow(res.lat, res.lng, false);
        }
      }
      if (anyActive) {
        liveRafRef.current = requestAnimationFrame(tick);
      } else {
        liveRafRef.current = null;
      }
    };
    liveRafRef.current = requestAnimationFrame(tick);
  };

  const upsertVehicleMarker = (L: any, parsedData: TelemetryUpdate, showLabel = showLabelsOnMap, showTail = showTailsOnMap) => {
    if (!mapRef.current) return;
    const markerKey = parsedData.vehicleId;
    // Focus Isolation Mode: when following a single vehicle, keep all other vehicles hidden
    if (followOnlyVehicleIdRef.current && markerKey !== followOnlyVehicleIdRef.current) {
      if (markersRef.current[markerKey]) {
        try {
          mapRef.current.removeLayer(markersRef.current[markerKey]);
        } catch {}
        delete markersRef.current[markerKey];
      }
      if (tailLayersRef.current[markerKey]) {
        try {
          mapRef.current.removeLayer(tailLayersRef.current[markerKey]);
        } catch {}
        delete tailLayersRef.current[markerKey];
        delete tailPolylinesRef.current[markerKey];
      }
      return;
    }
    const existingMarker = markersRef.current[markerKey];
    const cacheKey = `${parsedData.latitude.toFixed(4)},${parsedData.longitude.toFixed(4)}`;
    const cachedAddress = addressCacheRef.current[cacheKey];
    const prof = traceurProfilesRef.current[markerKey] || DEFAULT_TRACEUR_PROFILE;
    const isFocusedLive = followOnlyVehicleIdRef.current === markerKey;

    const nowMs = performance.now();
    const packetTsMs = parsedData.timestamp ? Date.parse(parsedData.timestamp) || 0 : 0;
    const prevMotion = liveMotionRef.current[markerKey];

    // Guard against out-of-order (stale), GPS multipath spikes, or identical duplicate packets from polling vs WebSocket
    if (existingMarker && prevMotion) {
      const verdict = classifyLivePacket(
        prevMotion,
        parsedData.latitude,
        parsedData.longitude,
        packetTsMs,
        parsedData.speed,
      );
      if (verdict === 'stale') {
        return; // Never jump backward or draw a backward tail loop on stale/glitch packets!
      }
      if (verdict === 'duplicate') {
        // Refresh label speed, heading & popup only; DO NOT reset animation timer or corrupt measuredDelta!
        const el = existingMarker.getElement?.();
        const badge = el?.querySelector?.('.sftm-label-badge') as HTMLElement | null;
        if (showLabel && badge) {
          badge.innerHTML = `${parsedData.name} • <span style="color:#34d399">${parsedData.speed.toFixed(0)} km/h</span>`;
        }
        // If GPS reports a valid non-zero course while moving and current heading was still 0°, align immediately!
        if (
          parsedData.speed > 2 &&
          Number.isFinite(parsedData.course) &&
          Number(parsedData.course) > 0 &&
          Math.abs(prevMotion.curBearing % 360) < 0.5
        ) {
          prevMotion.curBearing = Number(parsedData.course);
          prevMotion.targetBearing = Number(parsedData.course);
          prevMotion.startBearing = Number(parsedData.course);
        }
        const rot = el?.querySelector?.('.sftm-car-rotator') as HTMLElement | null;
        if (rot && prof.rotateHeading !== false) {
          rot.style.transition = 'none';
          rot.style.transform = `rotate(${prevMotion.curBearing}deg)`;
        }
        if (cachedAddress) existingMarker.setPopupContent(buildPopupHtml(parsedData, cachedAddress));
        if (isFocusedLive || (autoFollowRef.current && selectedVehicleIdRef.current === markerKey)) {
          applyCameraFollow(prevMotion.curLat, prevMotion.curLng, false);
        }
        return;
      }
    }

    const startLat = prevMotion ? prevMotion.curLat : parsedData.latitude;
    const startLng = prevMotion ? prevMotion.curLng : parsedData.longitude;
    const prevRawLat = prevMotion?.lastRawLat ?? startLat;
    const prevRawLng = prevMotion?.lastRawLng ?? startLng;
    const distM = L.latLng(startLat, startLng).distanceTo(L.latLng(parsedData.latitude, parsedData.longitude));
    const rawStepM = L.latLng(prevRawLat, prevRawLng).distanceTo(L.latLng(parsedData.latitude, parsedData.longitude));

    // Stationary/slow GPS deadband (default 10m while speed <= 3 km/h so parked vehicles never jitter)
    const deadbandM = Math.max(6, Number(prof.deadbandMeters ?? 10));
    const isStationaryDrift = Boolean(prevMotion) && rawStepM < deadbandM && parsedData.speed <= 3;
    const targetLat = isStationaryDrift ? startLat : parsedData.latitude;
    const targetLng = isStationaryDrift ? startLng : parsedData.longitude;

    // Clean heading fusion: prefer real displacement bearing over >= 5m steps, else valid GPS course
    const rawCourse = Number(parsedData.course);
    const hasValidCourse = Number.isFinite(rawCourse) && (rawCourse > 0 || parsedData.speed > 4);
    const prevBearing = prevMotion ? prevMotion.curBearing : hasValidCourse ? rawCourse : 0;
    const targetBearing = isStationaryDrift
      ? prevBearing
      : rawStepM >= 5 && parsedData.speed > 2
        ? computeBearingDeg(prevRawLat, prevRawLng, targetLat, targetLng, hasValidCourse ? rawCourse : prevBearing)
        : hasValidCourse && parsedData.speed > 2
          ? rawCourse
          : prevBearing;
    // If vehicle was previously uninitialized at 0°, immediately face targetBearing instead of sweeping from North
    const startBearing =
      prevMotion && Math.abs(prevMotion.curBearing % 360) < 0.5 && Math.abs(targetBearing) > 5
        ? targetBearing
        : prevBearing;

    // True real-time GPS cadence (1.5s .. 32s): matches 20-30s GPS box reporting without racing & freezing!
    const measuredDelta = prevMotion ? nowMs - prevMotion.lastPacketTimeMs : 8000;
    const { avgMs, durationMs } = nextAdaptiveDuration(prevMotion?.avgIntervalMs || 8000, measuredDelta);
    const physicalMs = parsedData.speed > 3 ? (distM / (parsedData.speed / 3.6)) * 1000 : distM * 90;
    const safeDurationMs = Math.min(
      32000,
      Math.max(1500, physicalMs > 1200 && physicalMs < 32000 ? Math.round(physicalMs * 1.05) : durationMs),
    );

    const carIcon = buildCarIcon(
      L,
      parsedData.ignition,
      parsedData.speed,
      startBearing,
      showLabel ? parsedData.name : undefined,
      parsedData.vehicleId,
    );

    if (existingMarker) {
      if (prof.smoothMove === false && !isFocusedLive) {
        existingMarker.setLatLng([targetLat, targetLng]);
        existingMarker.setIcon(
          buildCarIcon(
            L,
            parsedData.ignition,
            parsedData.speed,
            targetBearing,
            showLabel ? parsedData.name : undefined,
            parsedData.vehicleId,
          ),
        );
        if (autoFollowRef.current && selectedVehicleIdRef.current === markerKey) {
          applyCameraFollow(targetLat, targetLng, true);
        }
      } else {
        const el = existingMarker.getElement?.();
        const hasSvg = Boolean(el?.querySelector?.('.sftm-car-rotator svg'));
        const hasBadge = Boolean(el?.querySelector?.('.sftm-label-badge'));
        const statusChanged =
          !prevMotion ||
          prevMotion.ignition !== parsedData.ignition ||
          (prevMotion.speedKmh > 2) !== (parsedData.speed > 2) ||
          hasBadge !== Boolean(showLabel);

        if (distM > 5000) {
          // True long-distance teleport (>5km): jump directly to target
          existingMarker.setLatLng([targetLat, targetLng]);
          existingMarker.setIcon(carIcon);
        } else if (!hasSvg || statusChanged) {
          // Update icon AT CURRENT smooth position (never teleport forward and rewind!)
          existingMarker.setIcon(carIcon);
          const elAfter = existingMarker.getElement?.();
          if (elAfter) elAfter.style.transition = 'none';
        } else {
          // Safely update ONLY the explicit .sftm-label-badge without touching .sftm-car-rotator or SVG
          const badge = el?.querySelector?.('.sftm-label-badge') as HTMLElement | null;
          if (showLabel && badge) {
            badge.innerHTML = `${parsedData.name} • <span style="color:#34d399">${parsedData.speed.toFixed(0)} km/h</span>`;
          }
        }

        const effectiveStartLat = distM > 5000 ? targetLat : startLat;
        const effectiveStartLng = distM > 5000 ? targetLng : startLng;
        const nextState: LiveVehicleMotionState = {
          startLat: effectiveStartLat,
          startLng: effectiveStartLng,
          targetLat,
          targetLng,
          curLat: effectiveStartLat,
          curLng: effectiveStartLng,
          startBearing,
          targetBearing,
          curBearing: startBearing,
          speedKmh: parsedData.speed,
          ignition: parsedData.ignition,
          startTimeMs: nowMs,
          durationMs: distM > 5000 ? 800 : safeDurationMs,
          lastPacketTimeMs: nowMs,
          avgIntervalMs: avgMs,
          lastTimestampMs: packetTsMs || prevMotion?.lastTimestampMs,
          lastRawLat: parsedData.latitude,
          lastRawLng: parsedData.longitude,
        };
        liveMotionRef.current[markerKey] = nextState;
        ensureLiveAnimatorRunning();

        // Non-blocking OSRM road-snapping for live segments >= 18m (curves & roundabouts stay on real asphalt!)
        if (!isStationaryDrift && distM >= 18 && distM <= 2500 && parsedData.speed > 3) {
          const snapStart: [number, number] = [effectiveStartLat, effectiveStartLng];
          const snapEnd: [number, number] = [targetLat, targetLng];
          const stateRef = nextState;
          SmartTraceReasoner.matchLiveSegment(snapStart, snapEnd).then((roadPts) => {
            if (roadPts && roadPts.length >= 2 && liveMotionRef.current[markerKey] === stateRef) {
              stateRef.path = roadPts;
            }
          });
        }
      }
      if (cachedAddress) existingMarker.setPopupContent(buildPopupHtml(parsedData, cachedAddress));
    } else if (showObjectsOnMap) {
      const marker = L.marker([parsedData.latitude, parsedData.longitude], { icon: carIcon }).addTo(mapRef.current);
      marker.bindPopup(buildPopupHtml(parsedData, cachedAddress));
      marker.on('click', () => setSelectedVehicleId(parsedData.vehicleId));
      markersRef.current[markerKey] = marker;
      liveMotionRef.current[markerKey] = {
        startLat: parsedData.latitude,
        startLng: parsedData.longitude,
        targetLat: parsedData.latitude,
        targetLng: parsedData.longitude,
        curLat: parsedData.latitude,
        curLng: parsedData.longitude,
        startBearing: parsedData.course || 0,
        targetBearing: parsedData.course || 0,
        curBearing: parsedData.course || 0,
        speedKmh: parsedData.speed,
        ignition: parsedData.ignition,
        startTimeMs: nowMs,
        durationMs: 9000,
        lastPacketTimeMs: nowMs,
        avgIntervalMs: 9000,
        lastTimestampMs: packetTsMs || undefined,
        lastRawLat: parsedData.latitude,
        lastRawLng: parsedData.longitude,
      };
    }

    // Record ONLY clean confirmed GPS coordinates into tailsDataRef (never lagging diagonal shortcuts!)
    const prevTail = tailsDataRef.current[markerKey] || [];
    const lastPt = prevTail[prevTail.length - 1];
    const distFromLastM = lastPt
      ? L.latLng(lastPt[0], lastPt[1]).distanceTo(L.latLng(targetLat, targetLng))
      : 999;
    const passJitter = !isStationaryDrift && !(parsedData.speed <= 3 && distFromLastM < 12);

    if (passJitter && (!lastPt || distFromLastM >= 6)) {
      tailsDataRef.current[markerKey] = [...prevTail.slice(-39), [targetLat, targetLng] as [number, number]];
    }
    updateLiveTailTip(markerKey, startLat, startLng, showTail || isFocusedLive);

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

  useEffect(() => {
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    clusterLayersRef.current.forEach((l) => mapRef.current.removeLayer(l));
    clusterLayersRef.current = [];

    if (!showObjectsOnMap) {
      Object.values(activeVehicles).forEach((v) => {
        if (markersRef.current[v.vehicleId]) {
          mapRef.current.removeLayer(markersRef.current[v.vehicleId]);
          delete markersRef.current[v.vehicleId];
        }
      });
      return;
    }

    if (clusterMode) {
      // Hide individual markers and render smart grid clusters
      Object.values(markersRef.current).forEach((m) => mapRef.current.removeLayer(m));
      markersRef.current = {};

      const zoom = mapRef.current.getZoom() || 12;
      const cellDeg = Math.max(0.005, 0.25 / Math.pow(2, zoom - 8));
      const buckets: Record<string, TelemetryUpdate[]> = {};
      Object.values(activeVehicles).forEach((v) => {
        if (v.latitude === 0 && v.longitude === 0) return;
        const key = `${Math.floor(v.latitude / cellDeg)}_${Math.floor(v.longitude / cellDeg)}`;
        if (!buckets[key]) buckets[key] = [];
        buckets[key].push(v);
      });

      Object.values(buckets).forEach((group) => {
        if (group.length === 1) {
          upsertVehicleMarker(L, group[0], showLabelsOnMap, showTailsOnMap);
          return;
        }
        const avgLat = group.reduce((a, v) => a + v.latitude, 0) / group.length;
        const avgLng = group.reduce((a, v) => a + v.longitude, 0) / group.length;
        const clusterIcon = L.divIcon({
          className: 'sftm-cluster-marker',
          html: `<div style="width:42px;height:42px;border-radius:999px;background:linear-gradient(135deg,#10b981,#06b6d4);border:2px solid rgba(255,255,255,0.85);color:#020617;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 22px rgba(16,185,129,0.55);cursor:pointer;">${group.length}</div>`,
          iconSize: [42, 42],
          iconAnchor: [21, 21],
        });
        const cm = L.marker([avgLat, avgLng], { icon: clusterIcon }).addTo(mapRef.current);
        cm.on('click', () => {
          mapRef.current.fitBounds(L.latLngBounds(group.map((g) => [g.latitude, g.longitude])), { padding: [50, 50], maxZoom: 16 });
        });
        clusterLayersRef.current.push(cm);
      });
    } else {
      Object.values(activeVehicles).forEach((v) => {
        upsertVehicleMarker(L, v, showLabelsOnMap, showTailsOnMap);
        if (!showTailsOnMap && tailLayersRef.current[v.vehicleId]) {
          mapRef.current.removeLayer(tailLayersRef.current[v.vehicleId]);
          delete tailLayersRef.current[v.vehicleId];
          delete tailPolylinesRef.current[v.vehicleId];
        }
      });
    }
  }, [showObjectsOnMap, showLabelsOnMap, showTailsOnMap, clusterMode]);

  useEffect(() => {
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    if (!showZonesOnMap) {
      geofenceLayersRef.current.forEach((l) => mapRef.current.removeLayer(l));
      poiLayersRef.current.forEach((l) => mapRef.current.removeLayer(l));
      routeLayersRef.current.forEach((l) => mapRef.current.removeLayer(l));
    } else {
      drawGeofencesOnMap(L, geofences);
      drawPoisOnMap(L, pois);
      drawRoutesOnMap(L, plannedRoutes);
    }
  }, [showZonesOnMap]);

  const getPoiCategoryMeta = (cat?: string) => {
    const k = String(cat || 'client').toLowerCase();
    if (k === 'depot') return { icon: '', label: 'Dépôt / Entrepôt', color: '#06b6d4' };
    if (k === 'station' || k === 'fuel') return { icon: '', label: 'Station Service', color: '#f59e0b' };
    if (k === 'parking') return { icon: '🅿', label: 'Parking', color: '#8b5cf6' };
    if (k === 'danger') return { icon: '', label: 'Zone Danger', color: '#ef4444' };
    return { icon: '', label: 'Client', color: '#10b981' };
  };

  const drawGeofencesOnMap = (L: any, geoList: any[]) => {
    if (!L || !mapRef.current) return;
    geofenceLayersRef.current.forEach((layer) => mapRef.current.removeLayer(layer));
    geofenceLayersRef.current = [];
    if (!showZonesOnMap) return;

    geoList.forEach((g) => {
      try {
        if (!g.geom) return;
        const zColor = g.color || '#06b6d4';
        const shapeLbl = g.shape === 'rectangle' ? 'Rectangle' : g.type === 'circle' ? 'Cercle' : 'Polygone';
        if (g.type === 'circle' && g.geom.type === 'Point' && Array.isArray(g.geom.coordinates)) {
          const [lon, lat] = g.geom.coordinates;
          const circle = L.circle([lat, lon], {
            radius: g.radius_meters || 500,
            color: zColor,
            weight: 2.5,
            fillColor: zColor,
            fillOpacity: 0.18,
          }).addTo(mapRef.current);
          circle.bindPopup(`<strong>${g.name}</strong><br/><span style="font-size:11px;color:${zColor}">${shapeLbl} • ${g.radius_meters || 500} m</span>`);
          geofenceLayersRef.current.push(circle);
        } else {
          const layer = L.geoJSON(g.geom, {
            style: { color: zColor, weight: 2.5, fillColor: zColor, fillOpacity: 0.18 },
          }).addTo(mapRef.current);
          layer.bindPopup(`<strong>${g.name}</strong><br/><span style="font-size:11px;color:${zColor}">${shapeLbl}</span>`);
          geofenceLayersRef.current.push(layer);
        }
      } catch {}
    });
  };

  const drawPoisOnMap = (L: any, poiList: any[]) => {
    if (!L || !mapRef.current) return;
    poiLayersRef.current.forEach((layer) => mapRef.current.removeLayer(layer));
    poiLayersRef.current = [];
    if (!showZonesOnMap) return;

    poiList.forEach((p) => {
      const meta = getPoiCategoryMeta(p.category);
      const c = p.color || meta.color;
      const icon = L.divIcon({
        className: 'poi-pin-',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translateY(-6px);">
            <div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
              <span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${c};opacity:0.65;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
              <div style="width:32px;height:32px;border-radius:999px;background:radial-gradient(circle at 30% 30%, ${c}, #020617);border:2px solid #ffffff;box-shadow:0 0 16px ${c};display:flex;align-items:center;justify-content:center;font-size:15px;">
                ${meta.icon}
              </div>
            </div>
            <div style="margin-top:3px;background:rgba(2,6,23,0.92);border:1px solid ${c};color:#f8fafc;font-weight:800;font-size:9px;padding:1px 7px;border-radius:999px;box-shadow:0 3px 10px rgba(0,0,0,0.6);white-space:nowrap;">
              ${p.name}
            </div>
          </div>
        `,
        iconSize: [110, 56],
        iconAnchor: [55, 36],
      });
      const marker = L.marker([p.latitude, p.longitude], { icon }).addTo(mapRef.current);
      marker.bindPopup(`<strong>${meta.icon} ${p.name}</strong><br/><span style="font-size:11px;color:${c}">${meta.label}</span>`);
      poiLayersRef.current.push(marker);
    });
  };

  const drawRoutesOnMap = (L: any, routeList: any[]) => {
    if (!L || !mapRef.current) return;
    routeLayersRef.current.forEach((layer) => mapRef.current.removeLayer(layer));
    routeLayersRef.current = [];
    if (!showZonesOnMap) return;

    routeList.forEach((rt) => {
      if (!Array.isArray(rt.waypoints) || rt.waypoints.length < 2) return;
      const poly = L.polyline(rt.waypoints, {
        color: rt.color || '#06b6d4',
        weight: 4,
        opacity: 0.8,
        dashArray: '8, 6',
      }).addTo(mapRef.current);
      poly.bindPopup(`<strong>${rt.name}</strong> (${rt.distance_km} km)`);
      routeLayersRef.current.push(poly);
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
      const [latestRes, vehiclesRes, alertsRes, geofencesRes, poisRes, routesRes, groupsRes, radarsRes, rAlertsRes, traceurRes] =
        await Promise.all([
          fetch(`${apiUrl}/api/v1/telemetry/latest`, { headers }),
          fetch(`${apiUrl}/api/v1/vehicles`, { headers }),
          fetch(`${apiUrl}/api/v1/alerts`, { headers }),
          fetch(`${apiUrl}/api/v1/geofences`, { headers }),
          fetch(`${apiUrl}/api/v1/fleet-tools/pois`, { headers }),
          fetch(`${apiUrl}/api/v1/fleet-tools/routes`, { headers }),
          fetch(`${apiUrl}/api/v1/fleet-tools/groups`, { headers }),
          fetch(`${apiUrl}/api/v1/fleet-intel/radars`, { headers }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-intel/radar-alerts`, { headers }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-intel/traceur`, { headers }).catch(() => null),
        ]);
      try {
        const cachedRaw = localStorage.getItem('sftm_traceur_profiles_v1');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && typeof parsed === 'object') {
            traceurProfilesRef.current = { ...traceurProfilesRef.current, ...parsed };
          }
        }
      } catch {}
      if (traceurRes && traceurRes.ok) {
        const td = await traceurRes.json().catch(() => null);
        if (td?.profiles && typeof td.profiles === 'object') {
          traceurProfilesRef.current = { ...traceurProfilesRef.current, ...td.profiles };
          try {
            localStorage.setItem('sftm_traceur_profiles_v1', JSON.stringify(traceurProfilesRef.current));
          } catch {}
        }
      }
      if (radarsRes && radarsRes.ok) {
        const rd = await radarsRes.json();
        if (Array.isArray(rd) && rd.length > 0) setRadars(rd);
      }
      if (rAlertsRes && rAlertsRes.ok) {
        const ra = await rAlertsRes.json();
        if (Array.isArray(ra)) setRadarAlerts(ra);
      }

      if (latestRes.status === 401 || vehiclesRes.status === 401) {
        localStorage.removeItem('access_token');
        router.push('/login');
        return;
      }

      if (groupsRes.ok) {
        const gData = await groupsRes.json();
        if (Array.isArray(gData)) setVehicleGroups(gData);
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
              group_id: v.group_id || null,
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

      if (poisRes.ok) {
        const poiData = await poisRes.json();
        if (Array.isArray(poiData)) {
          setPois(poiData);
          if (leaflet) drawPoisOnMap(leaflet, poiData);
        }
      }

      if (routesRes.ok) {
        const rData = await routesRes.json();
        if (Array.isArray(rData)) {
          setPlannedRoutes(rData);
          if (leaflet) drawRoutesOnMap(leaflet, rData);
        }
      }
    } catch (err) {
      console.error('Erreur chargement SFTMGPS:', err);
    }
  };

  // ─── Interactive Ruler Reset ───────────────────────────────────────────────
  const clearRuler = () => {
    rulerPointsRef.current = [];
    setRulerDistanceKm(0);
    if (mapRef.current) {
      rulerLayersRef.current.forEach((l) => mapRef.current.removeLayer(l));
    }
    rulerLayersRef.current = [];
  };

  const toggleRuler = () => {
    if (rulerActive) {
      setRulerActive(false);
      clearRuler();
    } else {
      setDrawingGeofence(null);
      setPlacingPoi(null);
      setDrawingRoute(null);
      clearRuler();
      setRulerActive(true);
    }
  };

  // ─── Finish Planned Route Creation ─────────────────────────────────────────
  const handleFinishDrawRoute = async () => {
    if (!drawingRoute || routeWaypoints.length < 2) return;
    const L = LRef.current;
    let distKm = 0;
    if (L) {
      for (let i = 1; i < routeWaypoints.length; i++) {
        distKm += L.latLng(routeWaypoints[i - 1]).distanceTo(L.latLng(routeWaypoints[i])) / 1000;
      }
    }
    const token = localStorage.getItem('access_token');
    const res = await fetch(`${getApiUrl()}/api/v1/fleet-tools/routes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: drawingRoute.name,
        color: drawingRoute.color,
        waypoints: routeWaypoints,
        distance_km: parseFloat(distKm.toFixed(2)),
      }),
    });
    if (tempRouteLayerRef.current && mapRef.current) {
      mapRef.current.removeLayer(tempRouteLayerRef.current);
      tempRouteLayerRef.current = null;
    }
    setDrawingRoute(null);
    setRouteWaypoints([]);
    if (res.ok) loadInitialData();
  };

  const handleFinishDrawGeofence = async () => {
    if (!drawingGeofence || zonePoints.length < 3) return;
    const token = localStorage.getItem('access_token');
    const ring = [...zonePoints.map(([la, ln]) => [ln, la]), [zonePoints[0][1], zonePoints[0][0]]];
    const res = await fetch(`${getApiUrl()}/api/v1/geofences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: drawingGeofence.name,
        type: 'polygon',
        shape: 'polygon',
        color: drawingGeofence.color,
        geom: { type: 'Polygon', coordinates: [ring] },
      }),
    });
    if (tempZoneLayerRef.current && mapRef.current) {
      mapRef.current.removeLayer(tempZoneLayerRef.current);
      tempZoneLayerRef.current = null;
    }
    setDrawingGeofence(null);
    setZonePoints([]);
    if (res.ok) loadInitialData();
  };

  const handleCancelDrawGeofence = () => {
    if (tempZoneLayerRef.current && mapRef.current) {
      mapRef.current.removeLayer(tempZoneLayerRef.current);
      tempZoneLayerRef.current = null;
    }
    setDrawingGeofence(null);
    setZonePoints([]);
  };

  const handleCancelDrawRoute = () => {
    if (tempRouteLayerRef.current && mapRef.current) {
      mapRef.current.removeLayer(tempRouteLayerRef.current);
      tempRouteLayerRef.current = null;
    }
    setDrawingRoute(null);
    setRouteWaypoints([]);
  };

  // ─── Address / Coordinate Search on Map ────────────────────────────────────
  const handleSearchAddressOnMap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapAddressInput.trim() || !mapRef.current || !LRef.current) return;
    const L = LRef.current;

    const coordMatch = mapAddressInput.trim().match(/^(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[3]);
      mapRef.current.setView([lat, lng], 16);
      if (searchPinRef.current) mapRef.current.removeLayer(searchPinRef.current);
      searchPinRef.current = L.marker([lat, lng]).addTo(mapRef.current).bindPopup(`Point GPS: ${lat}, ${lng}`).openPopup();
      return;
    }

    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(mapAddressInput)}&limit=1`,
        { headers: { 'Accept-Language': 'fr,ar,en' } },
      );
      const data = await r.json();
      if (Array.isArray(data) && data[0]) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        mapRef.current.setView([lat, lon], 15);
        if (searchPinRef.current) mapRef.current.removeLayer(searchPinRef.current);
        searchPinRef.current = L.marker([lat, lon]).addTo(mapRef.current).bindPopup(data[0].display_name).openPopup();
      }
    } catch {}
  };

  // ─── Live Demo GPS Simulator (Tests Real Backend + Tails + Alerts!) ────────
  const toggleDemoSimulation = async (targetVehicleId?: string) => {
    if (simulatingDemo) {
      setSimulatingDemo(false);
      if (demoTimerRef.current) clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
      return;
    }

    const token = localStorage.getItem('access_token');
    const apiUrl = getApiUrl();
    let vid = targetVehicleId || selectedVehicleId || Object.keys(activeVehicles)[0];

    // If fleet has 0 vehicles, auto-create a demo vehicle so simulation works out of the box!
    if (!vid) {
      const vRes = await fetch(`${apiUrl}/api/v1/vehicles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: 'SFTM-Demo Cruiser',
          license_plate: '88420-A-1',
          type: 'car',
          status: 'active',
          fuel_capacity: 65,
        }),
      });
      if (vRes.ok) {
        const created = await vRes.json();
        vid = created.id;
        await loadInitialData();
      }
    }
    if (!vid) return;

    setSelectedVehicleId(vid);
    setSimulatingDemo(true);
    let step = 0;
    const baseLat = activeVehicles[vid]?.latitude || 33.5883;
    const baseLng = activeVehicles[vid]?.longitude || -7.6114;

    demoTimerRef.current = setInterval(async () => {
      step++;
      const angle = step * 0.28;
      const lat = baseLat + Math.sin(angle) * 0.008 + step * 0.0004;
      const lng = baseLng + Math.cos(angle) * 0.008 + step * 0.0004;
      const course = Math.round(((angle * 180) / Math.PI) % 360);
      const speed = 55 + Math.round(Math.abs(Math.sin(step * 0.5)) * 65);

      try {
        await fetch(`${apiUrl}/api/v1/telemetry/simulate-vehicle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            vehicleId: vid,
            latitude: lat,
            longitude: lng,
            speed,
            course: course < 0 ? course + 360 : course,
            ignition: true,
            fuel_level: Math.max(12, parseFloat((52 - step * 0.15).toFixed(1))),
            odometer: 14250 + step * 0.4,
          }),
        });
      } catch {}
    }, 2200);
  };

  useEffect(() => {
    return () => {
      if (demoTimerRef.current) clearInterval(demoTimerRef.current);
    };
  }, []);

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
    } else if (range === '7d') {
      start.setTime(start.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === 'custom') {
      const s = new Date(customStart);
      const e = new Date(customEnd);
      if (!isNaN(s.getTime())) start.setTime(s.getTime());
      if (!isNaN(e.getTime())) end.setTime(e.getTime());
    }

    try {
      clearHistory();
      const token = localStorage.getItem('access_token');
      const apiUrl = getApiUrl();
      const res = await fetch(
        `${apiUrl}/api/v1/telemetry/${vehicleId}/history?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!res.ok) return;
      const rawHistory = await res.json();
      const historyData = Array.isArray(rawHistory)
        ? rawHistory
            .map((p: any) => ({
              ...p,
              latitude: Number(p.latitude),
              longitude: Number(p.longitude),
              speed: Number(p.speed || 0),
            }))
            .filter(
              (p: any) =>
                Number.isFinite(p.latitude) &&
                Number.isFinite(p.longitude) &&
                (Math.abs(p.latitude) > 0.01 || Math.abs(p.longitude) > 0.01),
            )
        : [];

      if (historyData.length === 0) {
        alert('Aucun historique trouvé pour cette période.');
        return;
      }

      setHistoryPoints(historyData);

      let totalDist = 0;
      let maxSpd = 0;
      let totalSpd = 0;
      let driveCount = 0;
      let stopCount = 0;
      const checkpoints: {
        num: number;
        label: string;
        lat: number;
        lng: number;
        time: string;
        endTime?: string;
        durationMin?: number;
        distanceKm?: number;
        speed: number;
        type: 'start' | 'stop' | 'end' | 'point';
      }[] = [];

      const fmtT = (ts: any) =>
        ts ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--';

      // Segment history into GPSWOX-style alternating Drives (Départ 1, 2...) & Stops (Arrêt 1, 2...)
      let i = 0;
      const cleanHistory = historyFilterJitter ? filterGpsJitter(historyData) : historyData;
      cleanHistory.forEach((p: any, idx: number) => {
        if (p.speed > maxSpd) maxSpd = p.speed;
        totalSpd += p.speed;
        if (idx > 0) {
          const prev = cleanHistory[idx - 1];
          totalDist += L.latLng(prev.latitude, prev.longitude).distanceTo(L.latLng(p.latitude, p.longitude)) / 1000;
        }
      });

      setHistoryMatchStatus({ loading: true, matchedPct: 0, rejectedDetours: 0, mode: 'loading' });
      const matchRes = await SmartTraceReasoner.matchRouteWithGuardrails(cleanHistory, {
        enableRoadMatch: historyRoadMatch,
        smoothFallback: historySmoothCurves,
      });
      const latlngs = matchRes.coords;
      routePathRef.current = latlngs;
      setSnappedRouteCoords(latlngs);
      setHistoryMatchStatus({
        loading: false,
        matchedPct: matchRes.totalLegs > 0 ? Math.round((matchRes.matchedLegs / matchRes.totalLegs) * 100) : 0,
        rejectedDetours: matchRes.rejectedDetours,
        mode: matchRes.mode,
      });

      while (i < historyData.length) {
        const cur = historyData[i];
        const isMoving = cur.speed > 2;
        let j = i + 1;
        let segDist = 0;
        let segMaxSpd = cur.speed;
        while (j < historyData.length && (historyData[j].speed > 2) === isMoving) {
          segDist +=
            L.latLng(historyData[j - 1].latitude, historyData[j - 1].longitude).distanceTo(
              L.latLng(historyData[j].latitude, historyData[j].longitude),
            ) / 1000;
          if (historyData[j].speed > segMaxSpd) segMaxSpd = historyData[j].speed;
          j++;
        }
        const segEnd = historyData[j - 1];
        const tStart = cur.timestamp ? new Date(cur.timestamp).getTime() : 0;
        const tEnd = segEnd.timestamp ? new Date(segEnd.timestamp).getTime() : tStart;
        const durMin = Math.max(1, Math.round((tEnd - tStart) / 60000));

        if (isMoving) {
          driveCount++;
          checkpoints.push({
            num: 0,
            label: `Départ Trajet #${driveCount}`,
            lat: cur.latitude,
            lng: cur.longitude,
            time: fmtT(cur.timestamp),
            endTime: fmtT(segEnd.timestamp),
            durationMin: durMin,
            distanceKm: parseFloat(segDist.toFixed(2)),
            speed: segMaxSpd,
            type: 'start',
          });
          // Add intermediate cyan checkpoints if a single drive is long
          if (j - i >= 12) {
            const step = Math.max(4, Math.floor((j - i) / 4));
            for (let k = i + step; k < j - 2; k += step) {
              const pt = historyData[k];
              checkpoints.push({
                num: 0,
                label: `Passage • ${Math.round(pt.speed)} km/h`,
                lat: pt.latitude,
                lng: pt.longitude,
                time: fmtT(pt.timestamp),
                speed: pt.speed,
                type: 'point',
              });
            }
          }
        } else if (i > 0 && j < historyData.length) {
          stopCount++;
          checkpoints.push({
            num: 0,
            label: `Arrêt #${stopCount}`,
            lat: cur.latitude,
            lng: cur.longitude,
            time: fmtT(cur.timestamp),
            endTime: fmtT(segEnd.timestamp),
            durationMin: durMin,
            speed: 0,
            type: 'stop',
          });
        }
        i = j;
      }

      if (checkpoints.length === 0 && historyData.length > 0) {
        const firstPt = historyData[0];
        checkpoints.push({
          num: 1,
          label: 'Départ #1',
          lat: firstPt.latitude,
          lng: firstPt.longitude,
          time: fmtT(firstPt.timestamp),
          speed: firstPt.speed,
          type: 'start',
        });
      }

      const lastPt = historyData[historyData.length - 1];
      if (historyData.length > 1) {
        checkpoints.push({
          num: 0,
          label: 'Arrivée Finale',
          lat: lastPt.latitude,
          lng: lastPt.longitude,
          time: fmtT(lastPt.timestamp),
          speed: lastPt.speed,
          type: 'end',
        });
      }

      // Sequential GPSWOX numbering 1..N (snapped within 45m onto matched asphalt road so pins stay off buildings)
      const numbered = checkpoints.map((c, idx) => {
        const [snappedLat, snappedLng] = snapPointToPath(c.lat, c.lng, latlngs, 45);
        return { ...c, lat: snappedLat, lng: snappedLng, num: idx + 1 };
      });
      setHistoryStopsList(numbered);

      setHistoryStats({
        distance: parseFloat(totalDist.toFixed(2)),
        maxSpeed: parseFloat(maxSpd.toFixed(1)),
        avgSpeed: parseFloat((totalSpd / historyData.length).toFixed(1)),
        stopCount,
      });

      const routeLayers: any[] = [
        L.polyline(latlngs, { color: '#050811', weight: 8, opacity: 0.55, smoothFactor: 1.0, lineCap: 'round', lineJoin: 'round' }),
      ];
      if (historyColorBySpeed && latlngs.length >= 2 && cleanHistory.length >= 2) {
        for (let sIdx = 0; sIdx < latlngs.length - 1; sIdx++) {
          const hIdx = Math.min(
            cleanHistory.length - 1,
            Math.round((sIdx / Math.max(1, latlngs.length - 1)) * (cleanHistory.length - 1)),
          );
          const spd = Number(cleanHistory[hIdx]?.speed || 0);
          const segColor = spd > 85 ? '#ef4444' : spd > 50 ? '#f59e0b' : '#10b981';
          routeLayers.push(
            L.polyline([latlngs[sIdx], latlngs[sIdx + 1]], {
              color: segColor,
              weight: 4.5,
              opacity: 0.95,
              lineCap: 'round',
              lineJoin: 'round',
            }),
          );
        }
      } else {
        routeLayers.push(
          L.polyline(latlngs, { color: '#10b981', weight: 4.5, opacity: 0.95, smoothFactor: 1.0, lineCap: 'round', lineJoin: 'round' }),
        );
      }
      const polyline = L.featureGroup(routeLayers).addTo(mapRef.current);
      historyPolylineRef.current = polyline;

      const wpGroup = L.layerGroup();
      const waypointsToRender = historyShowNumbers ? numbered : numbered.filter((w) => w.type === 'start' || w.type === 'end');
      for (const wp of waypointsToRender) {
        const bg =
          wp.type === 'start'
            ? '#10b981'
            : wp.type === 'end'
              ? '#ef4444'
              : wp.type === 'stop'
                ? '#f59e0b'
                : '#06b6d4';
        const badgeText = wp.type === 'stop' ? `${wp.num}` : `${wp.num}`;
        const icon = L.divIcon({
          className: 'sftm-history-wp',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#050811;border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;font-family:monospace;">${badgeText}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        const m = L.marker([wp.lat, wp.lng], { icon, zIndexOffset: 900 });
        const addrId = `wp-addr-${wp.num}`;
        const cacheKey = `${wp.lat.toFixed(4)},${wp.lng.toFixed(4)}`;
        const initialAddr = addressCacheRef.current[cacheKey] || 'Chargement adresse...';

        m.bindPopup(`
          <div style="min-width:210px;font-family:system-ui,sans-serif;font-size:12px;line-height:1.45;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid rgba(255,255,255,0.12);">
              <span style="font-weight:900;color:#fff;">#${wp.num} • ${wp.label}</span>
              <span style="background:${bg};color:#050811;font-size:9px;font-weight:900;padding:2px 7px;border-radius:999px;">
                ${wp.type === 'start' ? 'DÉPART' : wp.type === 'stop' ? 'ARRÊT' : wp.type === 'end' ? 'FIN' : 'POINT'}
              </span>
            </div>
            <div style="color:#cbd5e1;font-size:11px;space-y:3px;">
              <div> <b>Heure :</b> ${wp.time}${wp.endTime ? ` → ${wp.endTime}` : ''}</div>
              ${wp.durationMin ? `<div> <b>Durée :</b> ${wp.durationMin} min</div>` : ''}
              ${wp.distanceKm !== undefined ? `<div> <b>Distance :</b> ${wp.distanceKm} km</div>` : ''}
              <div> <b>Vitesse :</b> <span style="color:#34d399;font-weight:800;">${Math.round(wp.speed)} km/h</span></div>
              <div style="margin-top:4px;color:#94a3b8;font-size:10px;"> <span id="${addrId}">${initialAddr}</span></div>
            </div>
            <div style="margin-top:7px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;font-size:10px;">
              <span style="color:#64748b;font-family:monospace;">${wp.lat.toFixed(5)}, ${wp.lng.toFixed(5)}</span>
              <a href="https://www.google.com/maps?q=${wp.lat},${wp.lng}" target="_blank" rel="noreferrer" style="color:#38bdf8;font-weight:700;text-decoration:none;">Maps ↗</a>
            </div>
          </div>
        `);

        m.on('popupopen', async () => {
          if (addressCacheRef.current[cacheKey]) {
            const el = document.getElementById(addrId);
            if (el) el.textContent = addressCacheRef.current[cacheKey];
            return;
          }
          try {
            const resp = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${wp.lat}&lon=${wp.lng}&zoom=18`,
            );
            if (resp.ok) {
              const geo = await resp.json();
              const addr = geo.display_name ? String(geo.display_name).split(',').slice(0, 3).join(', ') : `${wp.lat.toFixed(4)}, ${wp.lng.toFixed(4)}`;
              addressCacheRef.current[cacheKey] = addr;
              const el = document.getElementById(addrId);
              if (el) el.textContent = addr;
            }
          } catch {}
        });

        wpGroup.addLayer(m);
      }
      wpGroup.addTo(mapRef.current);
      historyWaypointsRef.current = wpGroup;

      replaySegIdxRef.current = 0;
      replaySegProgressRef.current = 0;
      if (latlngs.length >= 2) {
        const startBrg = computeLookAheadBearing(latlngs, 0, latlngs[0][0], latlngs[0][1], 16, 6, 0);
        playbackBearingRef.current = startBrg;
        movePlaybackMarkerSmooth(L, latlngs[0][0], latlngs[0][1], startBrg, historyData[0]?.speed || 0);
      }

      mapRef.current.invalidateSize?.();
      mapRef.current.fitBounds(polyline.getBounds(), { padding: [60, 60], maxZoom: 16 });
      setTimeout(() => mapRef.current?.invalidateSize?.(), 200);
      // Auto-start smooth Replay right after route finishes drawing
      if (latlngs.length >= 2) {
        setIsPlayingHistory(true);
      }
    } catch (err) {
      setHistoryMatchStatus(null);
      console.error('Erreur historique:', err);
    }
  };

  const clearHistory = () => {
    stopPlayback();
    setHistoryPoints([]);
    setHistoryStopsList([]);
    setHistoryMatchStatus(null);
    setPlaybackIndex(0);
    routePathRef.current = [];
    replaySegIdxRef.current = 0;
    replaySegProgressRef.current = 0;
    if (historyPolylineRef.current && mapRef.current) {
      mapRef.current.removeLayer(historyPolylineRef.current);
      historyPolylineRef.current = null;
    }
    if (historyWaypointsRef.current && mapRef.current) {
      mapRef.current.removeLayer(historyWaypointsRef.current);
      historyWaypointsRef.current = null;
    }
    if (playbackMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(playbackMarkerRef.current);
      playbackMarkerRef.current = null;
    }
  };

  const startPlayback = () => {
    const pathLen = routePathRef.current.length >= 2 ? routePathRef.current.length : historyPoints.length;
    if (pathLen < 2) return;
    if (replaySegIdxRef.current >= pathLen - 2) {
      replaySegIdxRef.current = 0;
      replaySegProgressRef.current = 0;
      setPlaybackIndex(0);
    }
    setIsPlayingHistory(true);
  };

  const stopPlayback = () => {
    setIsPlayingHistory(false);
    if (playbackTimerRef.current) {
      clearInterval(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
  };

  const computeGpsBearing = (lat1: number, lng1: number, lat2: number, lng2: number, fallback = 0) => {
    const dLat = Math.abs(lat2 - lat1);
    const dLng = Math.abs(lng2 - lng1);
    if (dLat < 0.000015 && dLng < 0.000015) return fallback;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
    const x =
      Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  };

  const movePlaybackMarkerSmooth = (L: any, lat: number, lng: number, bearing: number, speed: number) => {
    if (!mapRef.current) return;
    if (!playbackMarkerRef.current) {
      const icon = buildCarIcon(L, true, speed, bearing, undefined, selectedVehicleId || undefined);
      playbackMarkerRef.current = L.marker([lat, lng], { icon, zIndexOffset: 2000 }).addTo(mapRef.current);
      const elInit = playbackMarkerRef.current.getElement?.();
      if (elInit) elInit.style.transition = 'none';
    } else {
      playbackMarkerRef.current.setLatLng([lat, lng]);
      const el = playbackMarkerRef.current.getElement?.();
      if (el) el.style.transition = 'none';
      const rot = el?.querySelector?.('.sftm-car-rotator') as HTMLElement | null;
      if (rot) {
        rot.style.transition = 'none';
        rot.style.transform = `rotate(${bearing}deg)`;
      }
    }
  };

  const playbackSpeedRef = useRef<number>(playbackSpeed);
  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  const snapScrubToRoute = (idx: number) => {
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    const path = routePathRef.current.length >= 2 ? routePathRef.current : historyPoints.map((p) => [p.latitude, p.longitude] as [number, number]);
    if (path.length < 2) return;
    const ratio = historyPoints.length > 1 ? idx / (historyPoints.length - 1) : 0;
    const rIdx = Math.min(path.length - 2, Math.max(0, Math.floor(ratio * (path.length - 1))));
    replaySegIdxRef.current = rIdx;
    replaySegProgressRef.current = 0;
    const ptA = path[rIdx];
    const brg = computeSymmetricTangentBearing(path, rIdx, ptA[0], ptA[1], playbackBearingRef.current);
    playbackBearingRef.current = brg;
    movePlaybackMarkerSmooth(L, ptA[0], ptA[1], brg, historyPoints[idx]?.speed || 30);
    mapRef.current.panTo([ptA[0], ptA[1]], { animate: false, noMoveStart: true });
  };

  useEffect(() => {
    const routePath: [number, number][] =
      routePathRef.current.length >= 2
        ? routePathRef.current
        : historyPoints.map((p) => [p.latitude, p.longitude]);
    if (!isPlayingHistory || routePath.length < 2) return;
    const L = LRef.current;
    if (!L || !mapRef.current) return;

    let rafId = 0;
    if (replaySegIdxRef.current === 0 && playbackIndex > 0 && historyPoints.length > 1) {
      const ratio = playbackIndex / (historyPoints.length - 1);
      replaySegIdxRef.current = Math.min(routePath.length - 2, Math.max(0, Math.floor(ratio * (routePath.length - 1))));
      replaySegProgressRef.current = 0;
    }

    let prevFrameTs = performance.now();
    const initIdx = replaySegIdxRef.current;
    const initA = routePath[initIdx];
    playbackBearingRef.current = computeSymmetricTangentBearing(routePath, initIdx, initA[0], initA[1], playbackBearingRef.current);
    movePlaybackMarkerSmooth(L, initA[0], initA[1], playbackBearingRef.current, 35);

    const stepFrame = (now: number) => {
      const livePath = routePathRef.current.length >= 2 ? routePathRef.current : routePath;
      const dtMs = Math.min(60, Math.max(1, now - prevFrameTs));
      prevFrameTs = now;
      const dtSec = dtMs / 1000;
      const spdMult = Math.max(0.25, playbackSpeedRef.current || 1);

      let segIdx = replaySegIdxRef.current;
      const curMapped =
        historyPoints.length > 1
          ? Math.min(historyPoints.length - 1, Math.round((segIdx / Math.max(1, livePath.length - 1)) * (historyPoints.length - 1)))
          : 0;
      const rawKmh = Number(historyPoints[curMapped]?.speed || 0);

      // Realistic GPS-coupled arc-length velocity (immediately visible at 1x, smooth 0.5x..10x scaling)
      const baseMs = Math.max(22, Math.min(48, rawKmh > 3 ? (rawKmh / 3.6) * 2.2 : 24));
      let progressM = replaySegProgressRef.current + baseMs * spdMult * dtSec;

      while (segIdx < livePath.length - 2) {
        const a = livePath[segIdx];
        const b = livePath[segIdx + 1];
        const dM = haversineDistanceMeters(a[0], a[1], b[0], b[1]);
        if (dM < 0.2) {
          segIdx += 1;
          continue;
        }
        if (progressM >= dM) {
          progressM -= dM;
          segIdx += 1;
        } else {
          break;
        }
      }

      if (segIdx >= livePath.length - 1) {
        replaySegIdxRef.current = 0;
        replaySegProgressRef.current = 0;
        stopPlayback();
        setPlaybackIndex(0);
        return;
      }

      replaySegIdxRef.current = segIdx;
      const ptA = livePath[segIdx];
      const ptB = livePath[segIdx + 1];
      const segDistM = Math.max(0.2, haversineDistanceMeters(ptA[0], ptA[1], ptB[0], ptB[1]));
      const t = Math.min(1, progressM / segDistM);

      if (t >= 1 && segIdx >= livePath.length - 2) {
        replaySegIdxRef.current = 0;
        replaySegProgressRef.current = 0;
        stopPlayback();
        setPlaybackIndex(0);
        return;
      }

      replaySegProgressRef.current = progressM;
      const lat = ptA[0] + (ptB[0] - ptA[0]) * t;
      const lng = ptA[1] + (ptB[1] - ptA[1]) * t;

      // Symmetric road-tangent heading + continuous unwrapped rate-limited steering
      const targetBrg = computeSymmetricTangentBearing(livePath, segIdx, lat, lng, playbackBearingRef.current);
      playbackBearingRef.current = smoothHeadingUnwrapped(
        playbackBearingRef.current,
        targetBrg,
        dtSec,
        135 * Math.max(0.75, Math.min(4, spdMult)),
        7.5 * Math.max(0.75, Math.min(2.5, spdMult)),
      );

      const mappedIdx =
        historyPoints.length > 1
          ? Math.min(historyPoints.length - 1, Math.round((segIdx / Math.max(1, livePath.length - 1)) * (historyPoints.length - 1)))
          : 0;
      const curSpd = historyPoints[mappedIdx]?.speed || 35;

      movePlaybackMarkerSmooth(L, lat, lng, playbackBearingRef.current, curSpd);

      applyCameraFollow(lat, lng, false);

      setPlaybackIndex((prev) => (prev === mappedIdx ? prev : mappedIdx));
      rafId = requestAnimationFrame(stepFrame);
    };

    rafId = requestAnimationFrame(stepFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlayingHistory, historyPoints, selectedVehicleId]);

  // ─── Initialisation Leaflet & Map Click Handlers ───────────────────────────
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

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        const initialLayer = MAP_LAYERS.find((l) => l.id === activeLayerId) || MAP_LAYERS[0];
        const tileLayer = L.tileLayer(initialLayer.url, {
          subdomains: initialLayer.subdomains,
          attribution: initialLayer.attribution,
          maxZoom: initialLayer.maxZoom,
          updateWhenIdle: false,
          updateWhenZooming: false,
          keepBuffer: 6,
        }).addTo(map);

        map.on('click', async (e: any) => {
          const { lat, lng } = e.latlng;
          const token = localStorage.getItem('access_token');

          // 0. Mission Pickup Pin Mode
          if (pickingMissionPickupRef.current) {
            setPickingMissionPickup(false);
            let addr = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            try {
              const geoRes = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
              );
              if (geoRes.ok) {
                const geoData = await geoRes.json().catch(() => null);
                if (geoData?.display_name) addr = geoData.display_name;
              }
            } catch {}
            setPickedMissionPickup({ address: addr, lat, lng, ts: Date.now() });
            return;
          }

          // 1. Ruler Distance Mode
          if (rulerActiveRef.current) {
            const pts = [...rulerPointsRef.current, [lat, lng] as [number, number]];
            rulerPointsRef.current = pts;
            const dot = L.circleMarker([lat, lng], {
              radius: 5,
              color: '#f59e0b',
              fillColor: '#fbbf24',
              fillOpacity: 1,
            }).addTo(map);
            rulerLayersRef.current.push(dot);

            if (pts.length >= 2) {
              const seg = L.polyline([pts[pts.length - 2], pts[pts.length - 1]], {
                color: '#f59e0b',
                weight: 3,
                dashArray: '6, 6',
              }).addTo(map);
              rulerLayersRef.current.push(seg);

              let totalM = 0;
              for (let i = 1; i < pts.length; i++) {
                totalM += L.latLng(pts[i - 1]).distanceTo(L.latLng(pts[i]));
              }
              setRulerDistanceKm(totalM / 1000);
            }
            return;
          }

          // 2. Geofence Placement Mode (Circle / Rectangle / Polygon)
          const pendingGeo = drawingGeofenceRef.current;
          if (pendingGeo) {
            const zColor = pendingGeo.color || '#06b6d4';
            if (pendingGeo.shape === 'circle') {
              setDrawingGeofence(null);
              setZonePoints([]);
              const res = await fetch(`${getApiUrl()}/api/v1/geofences`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                  name: pendingGeo.name,
                  type: 'circle',
                  shape: 'circle',
                  color: zColor,
                  radius_meters: pendingGeo.radius,
                  geom: { type: 'Point', coordinates: [lng, lat] },
                }),
              });
              if (res.ok) loadInitialData(L);
              return;
            }

            if (pendingGeo.shape === 'rectangle') {
              const pts = zonePointsRef.current;
              if (pts.length === 0) {
                setZonePoints([[lat, lng]]);
                if (tempZoneLayerRef.current) map.removeLayer(tempZoneLayerRef.current);
                tempZoneLayerRef.current = L.circleMarker([lat, lng], {
                  radius: 6,
                  color: zColor,
                  fillColor: zColor,
                  fillOpacity: 1,
                }).addTo(map);
              } else {
                const [lat1, lng1] = pts[0];
                const ring = [
                  [lng1, lat1],
                  [lng, lat1],
                  [lng, lat],
                  [lng1, lat],
                  [lng1, lat1],
                ];
                if (tempZoneLayerRef.current) {
                  map.removeLayer(tempZoneLayerRef.current);
                  tempZoneLayerRef.current = null;
                }
                setDrawingGeofence(null);
                setZonePoints([]);
                const res = await fetch(`${getApiUrl()}/api/v1/geofences`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({
                    name: pendingGeo.name,
                    type: 'polygon',
                    shape: 'rectangle',
                    color: zColor,
                    geom: { type: 'Polygon', coordinates: [ring] },
                  }),
                });
                if (res.ok) loadInitialData(L);
              }
              return;
            }

            // Polygon multi-point mode
            const nextPts: [number, number][] = [...zonePointsRef.current, [lat, lng]];
            setZonePoints(nextPts);
            if (tempZoneLayerRef.current) map.removeLayer(tempZoneLayerRef.current);
            tempZoneLayerRef.current = L.polygon(nextPts, {
              color: zColor,
              weight: 2.5,
              dashArray: '5, 5',
              fillColor: zColor,
              fillOpacity: 0.2,
            }).addTo(map);
            return;
          }

          // 3. POI Placement Mode
          const pendingPoi = placingPoiRef.current;
          if (pendingPoi) {
            setPlacingPoi(null);
            const res = await fetch(`${getApiUrl()}/api/v1/fleet-tools/pois`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                ...pendingPoi,
                latitude: lat,
                longitude: lng,
              }),
            });
            if (res.ok) loadInitialData(L);
            return;
          }

          // 4. Planned Route Waypoints Mode
          const pendingRoute = drawingRouteRef.current;
          if (pendingRoute) {
            const nextWps: [number, number][] = [...routeWaypointsRef.current, [lat, lng]];
            setRouteWaypoints(nextWps);
            if (tempRouteLayerRef.current) map.removeLayer(tempRouteLayerRef.current);
            tempRouteLayerRef.current = L.polyline(nextWps, {
              color: pendingRoute.color || '#06b6d4',
              weight: 4,
              dashArray: '5, 5',
            }).addTo(map);
          }
        });

        tileLayerRef.current = tileLayer;
        mapRef.current = map;
        setMapReady(true);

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
        setMapReady(false);
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      const t = setTimeout(() => mapRef.current?.invalidateSize(), 320);
      return () => clearTimeout(t);
    }
  }, [activeTab]);

  // WebSockets Live Stream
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
      setTelemetrySamples((prev) => {
        const next = { ...prev };
        updates.forEach((u) => {
          const arr = next[u.vehicleId] || [];
          next[u.vehicleId] = [...arr.slice(-19), { speed: u.speed || 0, fuel_level: u.fuel_level ?? 48 }];
        });
        return next;
      });
      if (L && mapRef.current) {
        updates.forEach((p) => {
          upsertVehicleMarker(L, p);
        });
      }
    };

    const handleNewAlert = (alertPayload: any) => setAlerts((prev) => [alertPayload, ...prev]);

    socket.on('telemetry:update', handleTelemetryUpdate);
    socket.on('alert:new', handleNewAlert);
    return () => {
      socket.off('telemetry:update', handleTelemetryUpdate);
      socket.off('alert:new', handleNewAlert);
    };
  }, [socket, autoFollow, selectedVehicleId, showLabelsOnMap, showTailsOnMap, showObjectsOnMap]);

  const changeLayer = (layerId: MapLayerId) => {
    setActiveLayerId(layerId);
    setShowLayerPicker(false);
    const L = LRef.current;
    if (!L || !mapRef.current) return;
    const layerConfig = MAP_LAYERS.find((l) => l.id === layerId);
    if (!layerConfig) return;
    if (tileLayerRef.current) mapRef.current.removeLayer(tileLayerRef.current);
    tileLayerRef.current = L.tileLayer(layerConfig.url, {
      subdomains: layerConfig.subdomains,
      attribution: layerConfig.attribution,
      maxZoom: layerConfig.maxZoom,
      updateWhenIdle: false,
      updateWhenZooming: false,
      keepBuffer: 6,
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

  const openStreetViewForSelection = () => {
    if (selectedVehicle) {
      setStreetViewCoords({
        lat: selectedVehicle.latitude,
        lng: selectedVehicle.longitude,
        title: selectedVehicle.name,
      });
    } else if (mapRef.current) {
      const c = mapRef.current.getCenter();
      setStreetViewCoords({ lat: c.lat, lng: c.lng, title: 'Centre Carte' });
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

  const filteredVehicles = vehicleList
    .filter((vehicle) => {
      const matchesSearch =
        vehicle.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (vehicle.license_plate || '').toLowerCase().includes(searchQuery.toLowerCase());
      if (statusFilter === 'moving') return matchesSearch && vehicle.speed > 2 && vehicle.ignition;
      if (statusFilter === 'stopped') return matchesSearch && vehicle.speed <= 2 && vehicle.ignition;
      if (statusFilter === 'offline') return matchesSearch && !vehicle.ignition;
      return matchesSearch;
    })
    .sort((a, b) => {
      if (objectSort === 'speed') return (b.speed || 0) - (a.speed || 0);
      if (objectSort === 'name') return a.name.localeCompare(b.name);
      const rank = (v: TelemetryUpdate) => (v.speed > 2 && v.ignition ? 0 : v.ignition ? 1 : 2);
      return rank(a) - rank(b) || (b.speed || 0) - (a.speed || 0);
    });

  const exportLiveFleetCsv = () => {
    if (filteredVehicles.length === 0) return;
    const header = 'Nom,Matricule,Statut,Vitesse_kmh,Contact,Carburant_L,Latitude,Longitude,Horodatage';
    const rows = filteredVehicles.map((v) => {
      const st = v.speed > 2 && v.ignition ? 'En mouvement' : v.ignition ? 'Ralenti' : 'Off';
      return [
        JSON.stringify(v.name || ''),
        JSON.stringify(v.license_plate || ''),
        st,
        (v.speed || 0).toFixed(1),
        v.ignition ? 'ON' : 'OFF',
        v.fuel_level ?? '',
        v.latitude.toFixed(6),
        v.longitude.toFixed(6),
        v.timestamp || '',
      ].join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-flotte-live-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedVehicle = selectedVehicleId ? activeVehicles[selectedVehicleId] : null;
  const selectedCacheKey = selectedVehicle ? `${selectedVehicle.latitude.toFixed(4)},${selectedVehicle.longitude.toFixed(4)}` : '';
  const selectedAddress = selectedVehicle ? addressCacheRef.current[selectedCacheKey] || "Recherche de l'adresse..." : '';

  const handleSendCommand = async (cmdName: string, cmdType: string, payload: string) => {
    if (!selectedVehicle) return;
    setCommandSentStatus(`Transmission GPRS [${cmdName}]...`);
    try {
      const token = localStorage.getItem('access_token');
      const res = await fetch(`${getApiUrl()}/api/v1/fleet-intel/commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          vehicle_id: selectedVehicle.vehicleId,
          command_type: cmdType,
          command_payload: payload,
        }),
      });
      const created = res.ok ? await res.json().catch(() => null) : null;
      setTimeout(() => {
        setCommandSentStatus(
          created?.id
            ? `Commande [${cmdName}] transmise au serveur TCP !`
            : `Commande [${cmdName}] enregistrée !`,
        );
        setTimeout(() => setCommandSentStatus(null), 3500);
      }, 600);
      return;
    } catch {}
    setTimeout(() => {
      setCommandSentStatus(`Commande [${cmdName}] acquittée par le boîtier !`);
      setTimeout(() => setCommandSentStatus(null), 3500);
    }, 900);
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

  // ── 9 Zero-Scroll Primary Workspaces + Rapports (10 items total, 100% of features preserved) ──
  const HUB_SUBMODES: Partial<Record<TabId, { id: TabId; label: string }[]>> = {
    objects: [
      { id: 'objects', label: 'Objets' },
      { id: 'vehicles', label: 'Véhicules' },
      { id: 'devices', label: 'Boîtiers' },
      { id: 'activation', label: 'Activation' },
      { id: 'sensors', label: 'Capteurs' },
    ],
    history: [
      { id: 'history', label: 'Trajets' },
      { id: 'geofences', label: 'Zones & POI' },
      { id: 'traceur', label: 'Traceur' },
    ],
    events: [
      { id: 'events', label: 'Alertes' },
      { id: 'radar', label: 'Radars' },
      { id: 'security', label: 'Anti-Vol' },
      { id: 'commands', label: 'TCP' },
    ],
    carburant: [
      { id: 'carburant', label: 'Carburant' },
      { id: 'ai_fuel', label: 'Audit Vol' },
      { id: 'fuel', label: 'Pleins' },
      { id: 'trip_pnl', label: 'P&L Jawaz' },
    ],
    intel: [
      { id: 'intel', label: 'Analyse' },
      { id: 'cold_chain', label: 'Chaîne Froid' },
    ],
    revision: [
      { id: 'revision', label: 'Révisions' },
      { id: 'service', label: 'Atelier' },
      { id: 'dvir', label: 'DVIR' },
      { id: 'diagnostic', label: 'Diagnostic' },
      { id: 'docs', label: 'Documents' },
    ],
    assignments: [
      { id: 'assignments', label: 'Missions' },
      { id: 'epod', label: 'e-POD' },
      { id: 'drivers', label: 'Chauffeurs' },
      { id: 'users', label: 'Comptes' },
      { id: 'archive', label: 'App PWA' },
    ],
    media: [
      { id: 'media', label: 'Caméras' },
      { id: 'chat', label: 'Chat' },
    ],
    whatsapp: [
      { id: 'whatsapp', label: 'WhatsApp & SMS' },
      { id: 'sharing', label: 'Partage' },
    ],
  };

  const CHILD_TO_PARENT_HUB: Partial<Record<string, TabId>> = {
    vehicles: 'objects',
    devices: 'objects',
    activation: 'objects',
    sensors: 'objects',
    geofences: 'history',
    traceur: 'history',
    radar: 'events',
    security: 'events',
    commands: 'events',
    ai_fuel: 'carburant',
    fuel: 'carburant',
    trip_pnl: 'carburant',
    cold_chain: 'intel',
    service: 'revision',
    dvir: 'revision',
    diagnostic: 'revision',
    docs: 'revision',
    epod: 'assignments',
    drivers: 'assignments',
    users: 'assignments',
    archive: 'assignments',
    chat: 'media',
    sharing: 'whatsapp',
    saas_admin: 'whatsapp',
    scheduled: 'reports',
  };

  const openSmartTab = (rawId: string) => {
    if (rawId === 'settings') {
      setShowSettingsCenter(true);
      return;
    }
    if (rawId === 'reports' || rawId === 'scheduled') {
      setShowReportsCenter(true);
      return;
    }
    if (rawId === 'carburant' || rawId === 'ai_fuel' || rawId === 'fuel' || rawId === 'trip_pnl') {
      const tabMap: Record<string, FuelCenterTab> = {
        carburant: 'estimation',
        ai_fuel: 'audit',
        fuel: 'refills',
        trip_pnl: 'pnl',
      };
      setFuelCenterTab(tabMap[rawId] || 'estimation');
      setShowFuelCenter(true);
      return;
    }
    if (rawId === 'revision' || rawId === 'service' || rawId === 'dvir' || rawId === 'diagnostic' || rawId === 'docs') {
      setMaintenanceCenterTab(rawId as MaintenanceCenterTab);
      setShowMaintenanceCenter(true);
      return;
    }
    if (rawId === 'assignments' || rawId === 'epod' || rawId === 'drivers' || rawId === 'users' || rawId === 'archive') {
      setMissionsCenterTab(rawId as MissionsCenterTab);
      setShowMissionsCenter(true);
      return;
    }
    if (rawId === 'intel' || rawId === 'cold_chain') {
      setAnalyticsCenterTab(rawId === 'cold_chain' ? 'cold_chain' : 'safety');
      setShowAnalyticsCenter(true);
      return;
    }
    if (rawId === 'events' || rawId === 'radar' || rawId === 'security' || rawId === 'commands') {
      setAlertsCenterTab(rawId as AlertsSecurityTab);
      setShowAlertsCenter(true);
      return;
    }
    if (rawId === 'media' || rawId === 'chat' || rawId === 'sharing' || rawId === 'whatsapp' || rawId === 'saas_admin') {
      setMediaCommsTab((rawId === 'saas_admin' ? 'whatsapp' : rawId) as MediaCommsTab);
      setShowMediaCommsCenter(true);
      return;
    }
    if (rawId === 'vehicles' || rawId === 'devices' || rawId === 'activation' || rawId === 'sensors') {
      setFleetHardwareTab(rawId as FleetHardwareTab);
      setShowFleetHardwareCenter(true);
      return;
    }
    if (rawId === 'history' || rawId === 'geofences' || rawId === 'traceur') {
      setTrajetsCenterTab(rawId as TrajetsCenterTab);
      setShowTrajetsCenter(true);
      return;
    }
    const parent = CHILD_TO_PARENT_HUB[rawId];
    if (parent) {
      setActiveTab(parent);
      setHubSubModes((prev) => ({ ...prev, [parent]: (rawId === 'saas_admin' ? 'whatsapp' : rawId) as TabId }));
      return;
    }
    setActiveTab(rawId as TabId);
    if (HUB_SUBMODES[rawId as TabId]) {
      setHubSubModes((prev) => ({ ...prev, [rawId]: rawId as TabId }));
    }
  };

  const effectiveTab: TabId | null =
    activeTab && HUB_SUBMODES[activeTab] ? hubSubModes[activeTab] || activeTab : activeTab;

  // Heavy form/table workspaces open in a spacious wide Modal (like Rapports & Paramètres)
  // while map-centric tools stay docked in the 384px side drawer next to the live map.
  const WIDE_MODAL_TABS = new Set<TabId>([
    'carburant',
    'ai_fuel',
    'fuel',
    'trip_pnl',
    'intel',
    'cold_chain',
    'revision',
    'service',
    'dvir',
    'diagnostic',
    'docs',
    'assignments',
    'epod',
    'drivers',
    'users',
    'archive',
    'media',
    'whatsapp',
    'sharing',
    'activation',
    'vehicles',
    'devices',
    'sensors',
  ]);
  const isWideModal =
    drawerWideOverride !== null
      ? drawerWideOverride
      : Boolean(effectiveTab && WIDE_MODAL_TABS.has(effectiveTab));

  const totalAlertsBadge =
    alerts.filter((a) => !a.resolved).length + radarAlerts.filter((a) => !a.is_acknowledged).length;

  const allRailItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; dividerBefore?: boolean }[] = [
    { id: 'objects', label: 'Flotte', icon: Car, badge: vehicleList.length },
    { id: 'history', label: 'Trajets', icon: History },
    { id: 'events', label: 'Alertes', icon: Bell, badge: totalAlertsBadge },
    { id: 'carburant', label: 'Carburant', icon: Droplets },
    { id: 'intel', label: 'Analyse', icon: BarChart3 },
    { id: 'revision', label: 'Entretien', icon: Wrench },
    { id: 'assignments', label: 'Missions', icon: Link2 },
    { id: 'media', label: 'Caméras', icon: Camera },
    { id: 'whatsapp', label: 'Partage', icon: MessageCircle },
    { id: 'reports', label: 'Rapports', icon: FileBarChart2, dividerBefore: true },
  ];
  const enforcedHidden = meContext?.enforcedHiddenModules || [];
  const railItems = allRailItems.filter(
    (item) =>
      item.id === 'settings' ||
      (!hiddenModules.includes(item.id) && !enforcedHidden.includes(item.id)),
  );

  const tabTitles: Record<TabId, string> = {
    objects: `Flotte & Objets (${filteredVehicles.length})`,
    events: 'Alertes Live & Règles',
    radar: 'Radars & Infractions Vitesse',
    history: 'Historique & Replay',
    geofences: 'Zones, POI & Routes',
    eco: 'Scorecard Eco-Driving',
    intel: 'Analyse IA (Safety, HOS, CO₂, Carnet)',
    diagnostic: 'Diagnostic OBD-II, Boîtier & Capteurs',
    commands: 'Commandes GPRS TCP & Modèles',
    docs: 'Coffre Documents Légaux & Rappels',
    security: 'Sécurité Anti-Vol & Commandes TCP',
    whatsapp: 'Passerelle WhatsApp, SMS & SaaS',
    epod: 'Livraison e-POD & Calculateur ETA',
    archive: 'App Chauffeur PWA & Archive Cloud',
    users: 'Accès & Comptes Chauffeurs',
    dvir: 'Inspections Véhicules (DVIR)',
    service: 'Entretien, Intervalles & Atelier',
    revision: 'Entretien, Révisions & Inspections DVIR',
    activation: 'Activation Boîtiers GPS & Commandes',
    trip_pnl: 'Rentabilité P&L & Péages Jawaz',
    cold_chain: 'Chaîne du Froid & Température',
    carburant: 'Carburant, Audit Vol IA & Coûts TCO',
    ai_fuel: 'Audit Vol Carburant & Ralenti IA',
    scheduled: 'Rapports Planifiés & Envoi Auto',
    traceur: 'Traceur Studio 3D & Précision Carte',
    media: 'Caméras Live 4CH & Media HD',
    chat: 'Messagerie Chauffeurs Temps Réel',
    vehicles: 'Gestion Véhicules & Groupes',
    devices: 'Boîtiers GPS, Activation & Capteurs IO',
    sensors: 'Capteurs IO & Télématique',
    drivers: 'Chauffeurs, Accès & App Mobile PWA',
    assignments: 'Missions, Dispatch & Preuve e-POD',
    fuel: 'Pleins Carburant & Dépenses TCO',
    sharing: 'Partage Live Client',
    reports: 'Rapports GPSWOX (74 types, PDF & Gmail)',
    settings: 'Paramètres SFTMGPS',
  };

  // ─── Smart Radar Engine: Focus Violation with Glowing Pulsing Discs ──────
  const focusRadarViolation = (alert: {
    latitude: number;
    longitude: number;
    vehicle_name: string;
    radar_name: string;
    speed_kmh: number;
    speed_limit: number;
    excess_kmh: number;
  }) => {
    const map = mapRef.current;
    const L = LRef.current;
    if (!map || !L) return;
    map.flyTo([alert.latitude, alert.longitude], 17, { duration: 1.1 });
    if (violationPulseRef.current) {
      map.removeLayer(violationPulseRef.current);
      violationPulseRef.current = null;
    }
    const pulseIcon = L.divIcon({
      className: 'sftm-radar-pulse-marker',
      html: `
        <div class="sftm-radar-disc-wrap">
          <div class="sftm-radar-disc-ring"></div>
          <div class="sftm-radar-disc-ring delay-1"></div>
          <div class="sftm-radar-disc-ring delay-2"></div>
          <div class="sftm-radar-core"></div>
          <div style="position:absolute;top:-14px;left:50%;transform:translateX(-50%);white-space:nowrap;background:rgba(190,18,60,0.95);color:#fff;font-size:10px;font-weight:900;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,0.45);box-shadow:0 4px 14px rgba(244,63,94,0.6);">
            ${alert.vehicle_name} • ${Math.round(alert.speed_kmh)}/${alert.speed_limit} km/h (+${Math.round(alert.excess_kmh)})
          </div>
        </div>
      `,
      iconSize: [120, 120],
      iconAnchor: [60, 60],
    });
    const m = L.marker([alert.latitude, alert.longitude], { icon: pulseIcon, zIndexOffset: 2000 }).addTo(map);
    m.bindPopup(
      `<div style="font-size:12px"><b> Excès de vitesse Radar</b><br/>Véhicule: <b>${alert.vehicle_name}</b><br/>Radar: ${alert.radar_name}<br/>Vitesse: <b style="color:#fb7185">${Math.round(alert.speed_kmh)} km/h</b> (Limite ${alert.speed_limit} km/h)</div>`,
    ).openPopup();
    violationPulseRef.current = m;
  };

  // Lightweight viewport-culled Radar icons on map
  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;
    if (!mapReady || !map || !L) return;

    const renderRadars = () => {
      if (radarsLayerRef.current) {
        map.removeLayer(radarsLayerRef.current);
        radarsLayerRef.current = null;
      }
      if (!showRadarsOnMap || radars.length === 0) return;

      const bounds = map.getBounds().pad(0.08);
      const zoom = map.getZoom();
      const visible = radars.filter((r) => bounds.contains([r.latitude, r.longitude]));

      const group = L.layerGroup();
      const compact = zoom <= 8;
      for (const r of visible) {
        const isRed = r.radar_type === 'redlight';
        const html = compact
          ? `<div style="width:20px;height:20px;border-radius:9999px;background:rgba(7,13,28,0.92);border:2px solid ${
              isRed ? '#f43f5e' : '#ef4444'
            };box-shadow:0 0 8px rgba(239,68,68,0.65);display:flex;align-items:center;justify-content:center;color:#fff;font-size:8px;font-weight:900;font-family:monospace;">${
              isRed ? 'R' : r.speed_limit
            }</div>`
          : `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
              <svg viewBox="0 0 36 36" style="position:absolute;inset:0;width:34px;height:34px;overflow:visible;">
                <circle cx="18" cy="18" r="16" fill="rgba(6,182,212,0.10)" stroke="${
                  isRed ? 'rgba(244,63,94,0.55)' : 'rgba(56,189,248,0.55)'
                }" stroke-width="1.4" stroke-dasharray="4 3" />
                <path d="M18 3 A15 15 0 0 1 31 11" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" />
              </svg>
              <div style="width:24px;height:24px;border-radius:9999px;background:#070d1c;border:2.2px solid ${
                isRed ? '#f43f5e' : '#ef4444'
              };box-shadow:0 2px 10px rgba(239,68,68,0.55);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:9px;font-weight:900;font-family:monospace;">
                ${isRed ? '' : r.speed_limit}
              </div>
            </div>`;
        const size = compact ? 20 : 34;
        const half = compact ? 10 : 17;
        const icon = L.divIcon({
          className: 'sftm-radar-icon',
          html,
          iconSize: [size, size],
          iconAnchor: [half, half],
        });
        const marker = L.marker([r.latitude, r.longitude], { icon });
        marker.bindPopup(
          `<div style="font-size:12px"><b> ${r.name}</b><br/>Type: ${isRed ? 'Radar Feu Rouge' : 'Radar Vitesse'}<br/>Limite: <b style="color:#34d399">${r.speed_limit} km/h</b></div>`,
        );
        group.addLayer(marker);
      }
      group.addTo(map);
      radarsLayerRef.current = group;
    };

    renderRadars();
    map.on('moveend', renderRadars);
    map.on('zoomend', renderRadars);
    return () => {
      map.off('moveend', renderRadars);
      map.off('zoomend', renderRadars);
    };
  }, [radars, showRadarsOnMap, mapReady]);

  // Real-time Speeding Check against nearby Radars
  useEffect(() => {
    if (!radars.length) return;
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) return;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const distM = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371000;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(a));
    };

    for (const v of Object.values(activeVehicles)) {
      if (!v || v.speed <= 25) continue;
      for (const r of radars) {
        if (v.speed <= r.speed_limit) continue;
        if (Math.abs(v.latitude - r.latitude) > 0.01 || Math.abs(v.longitude - r.longitude) > 0.01) continue;
        if (distM(v.latitude, v.longitude, r.latitude, r.longitude) <= (r.radius_m || 180)) {
          const key = `${v.vehicleId}:${r.id}`;
          const now = Date.now();
          if (now - (radarCooldownRef.current[key] || 0) < 60_000) continue;
          radarCooldownRef.current[key] = now;

          const payload = {
            vehicle_id: v.vehicleId,
            radar_id: r.id,
            vehicle_name: v.name,
            radar_name: r.name,
            speed_kmh: v.speed,
            speed_limit: r.speed_limit,
            latitude: v.latitude,
            longitude: v.longitude,
          };
          fetch(`${getApiUrl()}/api/v1/fleet-intel/radar-alerts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(payload),
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((created) => {
              if (created) {
                const item: RadarAlertItem = {
                  ...payload,
                  id: created.id || key,
                  excess_kmh: created.excess_kmh ?? Math.round(v.speed - r.speed_limit),
                  is_acknowledged: false,
                  created_at: created.created_at || new Date().toISOString(),
                };
                setRadarAlerts((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);
                setActiveViolationBanner(item);
              }
            })
            .catch(() => {});
          break;
        }
      }
    }
  }, [activeVehicles, radars]);

  return (
    <div dir={langDir} className="relative w-screen h-screen overflow-hidden bg-[#090d16] text-slate-100 font-sans">
      {/* ─── 1. TOP COMMAND BAR ───── */}
      <header className="fixed top-2.5 left-2.5 right-2.5 h-14 sftm-glass rounded-2xl flex items-center justify-between px-3 sm:px-4 z-[1100]">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shrink-0">
            <Radar className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-white">
              SFTMGPS
            </h1>
            <p className="hidden sm:block text-[11px] text-slate-400">
              Télématique Flotte
            </p>
          </div>
        </div>

        {/* Center Global Search Omnibar (Ctrl+K) + Cockpit Trigger */}
        <div className="flex items-center gap-2">
          {uiVisibility.searchBar !== false && (
            <button
              onClick={() => setShowCommandPalette(true)}
              className="hidden md:flex items-center justify-between gap-4 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-white/[0.08] hover:border-white/[0.16] text-xs text-slate-300 w-56 lg:w-72 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-400">{t.searchPlaceholder}</span>
              </span>
              <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 border border-white/[0.08]">
                ⌘K
              </kbd>
            </button>
          )}

          {uiVisibility.cockpitBtn !== false && (
            <button
              onClick={() => setShowBentoCockpit(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-white/[0.1] text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">{t.cockpit}</span>
            </button>
          )}

          {meContext?.isReseller && (
            <button
              type="button"
              onClick={() => router.push('/dashboard/admin')}
              className="px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Console Administration SaaS"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {meContext.isSuperAdmin ? 'Admin Panel' : 'Revendeur'}
              </span>
            </button>
          )}
        </div>

        {/* Right Utility Capsule */}
        <div className="flex items-center gap-1 bg-slate-900/80 border border-white/[0.08] rounded-xl p-1">
          <span
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium ${
              socket?.connected ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-300 bg-amber-500/10'
            }`}
            title={socket?.connected ? 'Serveur temps réel connecté' : 'Reconnexion WebSocket...'}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${socket?.connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {socket?.connected ? 'Live' : 'Sync'}
          </span>

          <select
            value={lang}
            onChange={(e) => {
              const v = e.target.value as SftmLang;
              setLang(v);
              try {
                localStorage.setItem('sftm_lang', v);
              } catch {}
            }}
            className="h-8 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-200 cursor-pointer focus:outline-none"
            title="Langue"
          >
            {SFTM_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-slate-950 text-slate-100">
                {l.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-white/[0.06] text-emerald-400 hover:bg-white/[0.12]'
                : 'text-slate-500 hover:bg-white/[0.05]'
            }`}
            title={soundEnabled ? 'Alerte sonore activée' : 'Alerte sonore coupée'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowSettingsCenter(true)}
            className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Paramètres système"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            onClick={toggleFullscreen}
            className="hidden sm:flex w-8 h-8 rounded-lg hover:bg-white/[0.08] text-slate-300 items-center justify-center transition-colors cursor-pointer"
            title="Plein écran"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={handleLogout}
            className="w-8 h-8 rounded-lg hover:bg-rose-500/15 text-slate-300 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer"
            title="Déconnexion"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ─── 2. CORPS PRINCIPAL (EDGE-TO-EDGE MAP + ZERO-SCROLL 10-ITEM SIDEBAR) ───── */}
      <div className="relative w-full h-full overflow-hidden">
        {/* Desktop Zero-Scroll 10-Item Workspace Rail (9 Workspaces + Rapports) */}
        <nav className="hidden md:flex fixed top-[74px] bottom-3 left-2.5 w-[76px] sftm-glass rounded-2xl flex-col items-center justify-between py-2 z-[1100]">
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <React.Fragment key={item.id}>
                {item.dividerBefore && <div className="w-9 h-px bg-white/[0.08] my-0.5 shrink-0" />}
                <button
                  onClick={() => {
                    if (item.id === 'settings') {
                      setShowSettingsCenter(true);
                      return;
                    }
                    if (item.id === 'reports') {
                      setShowReportsCenter(true);
                      return;
                    }
                    if (item.id === 'carburant') {
                      setFuelCenterTab('estimation');
                      setShowFuelCenter(true);
                      return;
                    }
                    if (item.id === 'revision') {
                      setMaintenanceCenterTab('revision');
                      setShowMaintenanceCenter(true);
                      return;
                    }
                    if (item.id === 'assignments') {
                      setMissionsCenterTab('assignments');
                      setShowMissionsCenter(true);
                      return;
                    }
                    if (item.id === 'intel') {
                      setAnalyticsCenterTab('safety');
                      setShowAnalyticsCenter(true);
                      return;
                    }
                    if (item.id === 'events') {
                      setAlertsCenterTab('events');
                      setShowAlertsCenter(true);
                      return;
                    }
                    if (item.id === 'media') {
                      setMediaCommsTab('media');
                      setShowMediaCommsCenter(true);
                      return;
                    }
                    if (item.id === 'whatsapp') {
                      setMediaCommsTab('sharing');
                      setShowMediaCommsCenter(true);
                      return;
                    }
                    if (item.id === 'history') {
                      setTrajetsCenterTab('history');
                      setShowTrajetsCenter(true);
                      return;
                    }
                    setActiveTab(active ? null : item.id);
                  }}
                  className={`relative w-[64px] py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                    active ||
                    (item.id === 'carburant' && showFuelCenter) ||
                    (item.id === 'revision' && showMaintenanceCenter) ||
                    (item.id === 'assignments' && showMissionsCenter) ||
                    (item.id === 'intel' && showAnalyticsCenter) ||
                    (item.id === 'events' && showAlertsCenter) ||
                    (item.id === 'history' && showTrajetsCenter) ||
                    ((item.id === 'media' || item.id === 'whatsapp') && showMediaCommsCenter) ||
                    (item.id === 'reports' && showReportsCenter)
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] border border-transparent'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-[17px] h-[17px] stroke-[1.75]" />
                  <span className="truncate max-w-[60px] leading-tight">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-semibold flex items-center justify-center">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Mobile Floating Bottom Dock */}
        <nav className="md:hidden fixed bottom-2.5 left-2.5 right-2.5 h-14 sftm-glass rounded-2xl z-[1200] flex items-center justify-between gap-1 px-2 overflow-x-auto no-scrollbar">
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'settings') {
                    setShowSettingsCenter(true);
                    return;
                  }
                  if (item.id === 'reports') {
                    setShowReportsCenter(true);
                    return;
                  }
                  if (item.id === 'carburant') {
                    setFuelCenterTab('estimation');
                    setShowFuelCenter(true);
                    return;
                  }
                  if (item.id === 'revision') {
                    setMaintenanceCenterTab('revision');
                    setShowMaintenanceCenter(true);
                    return;
                  }
                  if (item.id === 'assignments') {
                    setMissionsCenterTab('assignments');
                    setShowMissionsCenter(true);
                    return;
                  }
                  if (item.id === 'intel') {
                    setAnalyticsCenterTab('safety');
                    setShowAnalyticsCenter(true);
                    return;
                  }
                  if (item.id === 'events') {
                    setAlertsCenterTab('events');
                    setShowAlertsCenter(true);
                    return;
                  }
                  if (item.id === 'media') {
                    setMediaCommsTab('media');
                    setShowMediaCommsCenter(true);
                    return;
                  }
                  if (item.id === 'whatsapp') {
                    setMediaCommsTab('sharing');
                    setShowMediaCommsCenter(true);
                    return;
                  }
                  if (item.id === 'history') {
                    setTrajetsCenterTab('history');
                    setShowTrajetsCenter(true);
                    return;
                  }
                  setActiveTab(active ? null : item.id);
                }}
                className={`relative px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                  active ||
                  (item.id === 'carburant' && showFuelCenter) ||
                  (item.id === 'revision' && showMaintenanceCenter) ||
                  (item.id === 'assignments' && showMissionsCenter) ||
                  (item.id === 'intel' && showAnalyticsCenter) ||
                  (item.id === 'events' && showAlertsCenter) ||
                  (item.id === 'history' && showTrajetsCenter) ||
                  ((item.id === 'media' || item.id === 'whatsapp') && showMediaCommsCenter) ||
                  (item.id === 'reports' && showReportsCenter)
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Responsive Workspace Container: Wide Executive Modal for heavy tabs, Side Drawer for map-centric tabs */}
        <AnimatePresence>
          {activeTab && (
            <>
              {isWideModal && (
                <motion.div
                  key="sftm-modal-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => {
                    setActiveTab(null);
                    setDrawerWideOverride(null);
                  }}
                  className="fixed inset-0 z-[1040] bg-slate-950/75 backdrop-blur-sm"
                />
              )}
              <motion.aside
                key="sftm-drawer"
                initial={isWideModal ? { opacity: 0, scale: 0.97, y: 10 } : { x: -16, opacity: 0 }}
                animate={isWideModal ? { opacity: 1, scale: 1, y: 0 } : { x: 0, opacity: 1 }}
                exit={isWideModal ? { opacity: 0, scale: 0.97, y: 10 } : { x: -16, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className={
                  isWideModal
                    ? 'fixed top-[74px] bottom-[74px] md:bottom-5 left-2.5 right-2.5 md:left-[96px] md:right-6 max-w-6xl mx-auto bg-[#0e1420] border border-white/[0.1] shadow-2xl rounded-2xl flex flex-col z-[1060] overflow-hidden'
                    : 'fixed top-[74px] bottom-[74px] md:bottom-3 inset-x-2.5 md:inset-x-auto md:left-[96px] md:w-[384px] sftm-glass rounded-2xl flex flex-col z-[1050] overflow-hidden'
                }
              >
                <div className="w-full h-full flex flex-col">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex justify-between items-center shrink-0 bg-[#111827]/70">
                    <h2 className="text-[13px] font-semibold text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {effectiveTab ? tabTitles[effectiveTab] : tabTitles[activeTab]}
                    </h2>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDrawerWideOverride(!isWideModal)}
                        className="hidden md:flex text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer transition-colors"
                        title={isWideModal ? 'Réduire en panneau latéral' : 'Agrandir en vue large'}
                      >
                        {isWideModal ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => {
                          setActiveTab(null);
                          setDrawerWideOverride(null);
                        }}
                        className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer transition-colors"
                        title="Fermer le panneau"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Workspace Sub-Navigation Strip */}
                  {HUB_SUBMODES[activeTab] && (
                    <div className="px-4 py-2 border-b border-white/[0.08] bg-slate-950/50 flex flex-wrap gap-1.5 shrink-0">
                      {HUB_SUBMODES[activeTab]!.map((sm) => {
                        const isSubActive = (hubSubModes[activeTab] || activeTab) === sm.id;
                        return (
                          <button
                            key={sm.id}
                            type="button"
                            onClick={() => {
                              if (
                                sm.id === 'vehicles' ||
                                sm.id === 'devices' ||
                                sm.id === 'activation' ||
                                sm.id === 'sensors'
                              ) {
                                setFleetHardwareTab(sm.id as FleetHardwareTab);
                                setShowFleetHardwareCenter(true);
                                return;
                              }
                              setDrawerWideOverride(null);
                              setHubSubModes((prev) => ({ ...prev, [activeTab]: sm.id }));
                            }}
                            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                              isSubActive
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white/[0.04] text-slate-300 hover:text-white hover:bg-white/[0.09]'
                            }`}
                          >
                            {sm.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                {/* TAB: OBJETS */}
                {effectiveTab === 'objects' && (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="p-3 border-b border-slate-800/70 bg-slate-950/30 space-y-2.5 shrink-0">
                      <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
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

                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Rechercher véhicule / plaque..."
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <button
                          onClick={() => setGroupByFolder(!groupByFolder)}
                          className={`p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                            groupByFolder
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                          title="Grouper par Dossiers / Groupes"
                        >
                          <FolderTree className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 text-[11px]">
                        <div className="flex items-center gap-1">
                          {([
                            ['status', 'Tri: Statut'],
                            ['speed', 'Tri: Vitesse'],
                            ['name', 'Tri: A-Z'],
                          ] as const).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setObjectSort(id)}
                              className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                objectSort === id
                                  ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                                  : 'bg-slate-950 border border-slate-800 text-slate-400'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={exportLiveFleetCsv}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-slate-200 font-bold cursor-pointer"
                          title="Exporter l'état actuel de la flotte en CSV"
                        >
                          Export CSV
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                      {groupByFolder && vehicleGroups.length > 0 && (
                        <div className="flex flex-wrap gap-1 pb-1">
                          {vehicleGroups.map((g) => (
                            <span
                              key={g.id}
                              className="text-[11px] font-bold px-2 py-0.5 rounded-full border border-white/[0.08] bg-slate-950/70 flex items-center gap-1"
                            >
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color || '#10b981' }} />
                              {g.name} ({g.vehicle_count || 0})
                            </span>
                          ))}
                        </div>
                      )}
                      {filteredVehicles.length === 0 ? (
                        <div className="text-center py-10 text-slate-500 text-xs space-y-3">
                          <Car className="w-10 h-10 mx-auto text-slate-700" />
                          <p>Aucun véhicule trouvé.</p>
                          <div className="flex flex-col gap-2 items-center">
                            <button
                              onClick={() => {
                                setShowAddTrackerModal(true);
                                setWizardStep(1);
                              }}
                              className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 font-bold px-3.5 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" /> Ajouter un véhicule
                            </button>
                            <button
                              onClick={() => toggleDemoSimulation()}
                              className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 font-bold px-3.5 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <PlayCircle className="w-3.5 h-3.5" /> Lancer Véhicule Démo Live
                            </button>
                          </div>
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
                              className={`group p-3 rounded-[20px] border transition-all cursor-pointer space-y-2.5 ${
                                isSelected
                                  ? 'bg-emerald-500/15 border-emerald-400/55 shadow-[0_12px_30px_-8px_rgba(16,185,129,0.28)]'
                                  : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06] hover:border-white/[0.15]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-3 h-3 rounded-full shrink-0 ring-4 ${
                                      isMoving
                                        ? 'bg-emerald-400 ring-emerald-400/20  '
                                        : vehicle.ignition
                                          ? 'bg-amber-400 ring-amber-400/20'
                                          : 'bg-rose-500 ring-rose-500/20'
                                    }`}
                                  />
                                  <h3 className="text-xs font-semibold text-white truncate group-hover:text-emerald-300 transition-colors">
                                    {vehicle.name}
                                  </h3>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold font-mono px-2.5 py-0.5 rounded-full border ${
                                    isMoving
                                      ? 'text-emerald-200 bg-emerald-500/15 border-emerald-400/35'
                                      : 'text-slate-300 bg-white/[0.05] border-white/[0.1]'
                                  }`}
                                >
                                  {vehicle.speed.toFixed(1)} km/h
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-white/[0.07]">
                                <span>
                                  Contact :{' '}
                                  <strong className={vehicle.ignition ? 'text-emerald-300' : 'text-rose-300'}>
                                    {vehicle.ignition ? 'Allumé' : 'Éteint'}
                                  </strong>
                                </span>
                                <span className="font-mono text-slate-400">
                                  {new Date(vehicle.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>

                              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVehicleId(vehicle.vehicleId);
                                    setDashcamVehicleId(vehicle.vehicleId);
                                  }}
                                  className="px-2.5 py-1 bg-white/[0.04] hover:bg-emerald-500/20 text-slate-300 hover:text-slate-200 border border-white/[0.08] hover:border-emerald-500/40 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all"
                                  title="Caméra IA DualCam"
                                >
                                  <Camera className="w-3 h-3" /> Cam
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVehicleId(vehicle.vehicleId);
                                    setStreetViewCoords({
                                      lat: vehicle.latitude,
                                      lng: vehicle.longitude,
                                      title: vehicle.name,
                                    });
                                  }}
                                  className="px-2.5 py-1 bg-white/[0.04] hover:bg-amber-500/20 text-slate-300 hover:text-amber-200 border border-white/[0.08] hover:border-amber-400/40 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <Compass className="w-3 h-3" /> Street
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (followOnlyVehicleId === vehicle.vehicleId) {
                                      stopLiveFollow();
                                    } else {
                                      startLiveFollow(vehicle);
                                    }
                                  }}
                                  className={`px-2.5 py-1 border rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                                    followOnlyVehicleId === vehicle.vehicleId || (autoFollow && selectedVehicleId === vehicle.vehicleId)
                                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                                      : 'bg-white/[0.04] hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-200 border-white/[0.08] hover:border-emerald-400/40'
                                  }`}
                                >
                                  <Navigation className="w-3 h-3" />{' '}
                                  {followOnlyVehicleId === vehicle.vehicleId ? 'Suivi Actif' : 'Suivre'}
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVehicleId(vehicle.vehicleId);
                                    setActiveTab(null);
                                    setTrajetsCenterTab('history');
                                    setShowTrajetsCenter(true);
                                  }}
                                  className="px-2.5 py-1 bg-white/[0.04] hover:bg-emerald-500/20 text-slate-300 hover:text-slate-200 border border-white/[0.08] hover:border-emerald-500/40 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all"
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
                {effectiveTab === 'history' && (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800">
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Véhicule Cible :</label>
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
                        <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Période :</label>
                        <select
                          value={historyRange}
                          onChange={(e) => setHistoryRange(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="today">Aujourd&apos;hui</option>
                          <option value="yesterday">Hier</option>
                          <option value="24h">Dernières 24 Heures</option>
                          <option value="7d">7 Derniers Jours</option>
                          <option value="custom">Période Personnalisée</option>
                        </select>
                      </div>

                      {historyRange === 'custom' && (
                        <div className="grid grid-cols-1 gap-1.5">
                          <input
                            type="datetime-local"
                            value={customStart}
                            onChange={(e) => setCustomStart(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200"
                          />
                          <input
                            type="datetime-local"
                            value={customEnd}
                            onChange={(e) => setCustomEnd(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200"
                          />
                        </div>
                      )}

                      {/* Route Precision & Display Options */}
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setHistoryRoadMatch((v) => !v)}
                          className={`col-span-2 px-2.5 py-1.5 rounded-xl border font-semibold cursor-pointer transition-all ${
                            historyRoadMatch
                              ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {historyRoadMatch ? ' ' : ''}Alignement Route &amp; Ronds-points (Anti-Détour)
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistorySmoothCurves((v) => !v)}
                          className={`px-2 py-1.5 rounded-xl border font-bold cursor-pointer transition-all ${
                            historySmoothCurves
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {historySmoothCurves ? ' ' : ''}Lissage Courbes
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryFilterJitter((v) => !v)}
                          className={`px-2 py-1.5 rounded-xl border font-bold cursor-pointer transition-all ${
                            historyFilterJitter
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {historyFilterJitter ? ' ' : ''}Anti-Parasites
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryColorBySpeed((v) => !v)}
                          className={`px-2 py-1.5 rounded-xl border font-bold cursor-pointer transition-all ${
                            historyColorBySpeed
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {historyColorBySpeed ? ' ' : ''}Couleur Vitesse
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryShowNumbers((v) => !v)}
                          className={`px-2 py-1.5 rounded-xl border font-bold cursor-pointer transition-all ${
                            historyShowNumbers
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {historyShowNumbers ? ' ' : ''}Numéros 1..N
                        </button>
                      </div>

                      {/* Camera Mode Selector inside Trajets */}
                      <div className="space-y-1">
                        <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Mode Caméra :</span>
                        <div className="grid grid-cols-5 gap-1">
                          {CAMERA_MODES.map((cm) => (
                            <button
                              key={cm.id}
                              type="button"
                              title={cm.desc}
                              onClick={() => switchCameraMode(cm.id)}
                              className={`py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                                cameraMode === cm.id
                                  ? 'bg-emerald-500 text-slate-950 shadow'
                                  : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.12]'
                              }`}
                            >
                              {cm.short}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => selectedVehicleId && drawHistory(selectedVehicleId, historyRange)}
                        disabled={!selectedVehicleId || !!historyMatchStatus?.loading}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Navigation className="w-3.5 h-3.5" />{' '}
                        {historyMatchStatus?.loading ? 'Alignement sur les routes...' : "Tracer l'itinéraire"}
                      </button>

                      {historyMatchStatus && !historyMatchStatus.loading && (
                        <div className="text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 flex items-center justify-between text-emerald-300 font-semibold">
                          <span>
                            {historyMatchStatus.mode === 'road_matched'
                              ? ` ${historyMatchStatus.matchedPct}% aligné route`
                              : ' Courbe GPS lissée (Catmull-Rom)'}
                          </span>
                          {historyMatchStatus.rejectedDetours > 0 && (
                            <span className="text-amber-300 font-bold">
                               {historyMatchStatus.rejectedDetours} détour(s) bloqué(s)
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {historyPoints.length > 0 && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[11px] text-slate-400 uppercase font-bold block">Distance</span>
                            <span className="text-emerald-400 font-semibold text-sm">{historyStats.distance} km</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[11px] text-slate-400 uppercase font-bold block">Vitesse Max</span>
                            <span className="text-rose-400 font-semibold text-sm">{historyStats.maxSpeed} km/h</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[11px] text-slate-400 uppercase font-bold block">Moyenne</span>
                            <span className="text-amber-400 font-semibold text-sm">{historyStats.avgSpeed} km/h</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[11px] text-slate-400 uppercase font-bold block">Arrêts</span>
                            <span className="text-slate-300 font-semibold text-sm">{historyStats.stopCount}</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
                          <div className="text-xs font-bold text-slate-200 flex items-center justify-between">
                            <span>SFTMGPS Replay & Graphe</span>
                            <span className="text-[11px] text-emerald-400 font-mono">
                              {playbackIndex + 1} / {historyPoints.length}
                            </span>
                          </div>

                          <SftmTelemetryGraph
                            points={historyPoints}
                            activeIndex={playbackIndex}
                            onSelectIndex={(idx) => {
                              setPlaybackIndex(idx);
                              snapScrubToRoute(idx);
                            }}
                            height={78}
                          />

                          <input
                            type="range"
                            min="0"
                            max={historyPoints.length - 1}
                            value={playbackIndex}
                            onChange={(e) => {
                              const idx = parseInt(e.target.value, 10);
                              setPlaybackIndex(idx);
                              snapScrubToRoute(idx);
                            }}
                            className="w-full accent-emerald-500 cursor-pointer"
                          />

                          <div className="flex items-center justify-between text-[11px] bg-slate-900/90 px-2.5 py-1.5 rounded-xl border border-white/[0.06] font-mono">
                            <span className="text-slate-300">
                              {' '}
                              {historyPoints[playbackIndex]?.timestamp
                                ? new Date(historyPoints[playbackIndex].timestamp).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                  })
                                : '--:--'}
                            </span>
                            <span className="text-emerald-400 font-bold">
                              {Math.round(Number(historyPoints[playbackIndex]?.speed || 0))} km/h
                            </span>
                            <span className="text-emerald-400 font-bold">
                              {Math.round(playbackBearingRef.current)}°
                            </span>
                          </div>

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
                                title="Effacer le trajet"
                                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Exporter le trajet au format GPX"
                                onClick={() => {
                                  const pts = routePathRef.current.length >= 2
                                    ? routePathRef.current
                                    : historyPoints.map((p) => [p.latitude, p.longitude]);
                                  const trkpts = pts
                                    .map(([la, ln]) => `<trkpt lat="${la}" lon="${ln}"></trkpt>`)
                                    .join('\n');
                                  const gpx = `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="SFTMGPS"><trk><name>SFTMGPS Trajet</name><trkseg>\n${trkpts}\n</trkseg></trk></gpx>`;
                                  const blob = new Blob([gpx], { type: 'application/gpx+xml' });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `sftmgps-trajet-${Date.now()}.gpx`;
                                  a.click();
                                  URL.revokeObjectURL(url);
                                }}
                                className="bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-slate-200 px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                GPX
                              </button>
                            </div>

                            <div className="flex items-center gap-0.5 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[11px] font-bold">
                              {[0.5, 1, 2, 5, 10].map((s) => (
                                <button
                                  key={s}
                                  onClick={() => setPlaybackSpeed(s)}
                                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                                    playbackSpeed === s ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {s}x
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {historyStopsList.length > 0 && (
                          <div className="bg-slate-950/75 p-3 rounded-2xl border border-white/[0.08] space-y-2">
                            <p className="text-[11px] font-semibold uppercase text-slate-400">
                              Étapes & Arrêts numérotés ({historyStopsList.length})
                            </p>
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                              {historyStopsList.map((wp) => (
                                <button
                                  key={wp.num}
                                  onClick={() => {
                                    if (mapRef.current) mapRef.current.flyTo([wp.lat, wp.lng], 16, { duration: 0.7 });
                                  }}
                                  className="w-full p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-between text-left text-[11px] cursor-pointer transition-all"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-semibold text-slate-950 shrink-0 ${
                                        wp.type === 'start'
                                          ? 'bg-emerald-400'
                                          : wp.type === 'end'
                                            ? 'bg-rose-400'
                                            : wp.type === 'stop'
                                              ? 'bg-amber-400'
                                              : 'bg-cyan-400'
                                      }`}
                                    >
                                      {wp.num}
                                    </span>
                                    <span className="font-bold text-slate-100 truncate">{wp.label}</span>
                                  </div>
                                  <span className="text-[11px] text-slate-400 font-mono shrink-0">{wp.time}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ALL EXTENDED MODULES */}
                {effectiveTab === 'radar' && (
                  <SftmRadarPanel
                    apiUrl={getApiUrl()}
                    radars={radars}
                    radarAlerts={radarAlerts}
                    onRefresh={() => loadInitialData()}
                    onFocusViolation={(alert) => focusRadarViolation(alert)}
                    onFocusRadar={(r) => {
                      if (mapRef.current) mapRef.current.flyTo([r.latitude, r.longitude], 16, { duration: 0.9 });
                    }}
                  />
                )}
                {effectiveTab === 'diagnostic' && (
                  <SftmDiagnosticPanel
                    apiUrl={getApiUrl()}
                    vehiclesList={vehicleList}
                    selectedVehicleId={selectedVehicleId}
                    socketConnected={!!socket?.connected}
                    onFocusCoords={(lat, lng) => {
                      if (mapRef.current) mapRef.current.flyTo([lat, lng], 16, { duration: 0.9 });
                    }}
                  />
                )}
                {(effectiveTab === 'intel' ||
                  effectiveTab === 'reports' ||
                  effectiveTab === 'scheduled' ||
                  effectiveTab === 'commands' ||
                  effectiveTab === 'docs' ||
                  effectiveTab === 'security' ||
                  effectiveTab === 'whatsapp' ||
                  effectiveTab === 'epod' ||
                  effectiveTab === 'archive' ||
                  effectiveTab === 'users' ||
                  effectiveTab === 'dvir' ||
                  effectiveTab === 'service' ||
                  effectiveTab === 'revision' ||
                  effectiveTab === 'activation' ||
                  effectiveTab === 'trip_pnl' ||
                  effectiveTab === 'cold_chain' ||
                  effectiveTab === 'carburant' ||
                  effectiveTab === 'ai_fuel' ||
                  effectiveTab === 'traceur') && (
                  <SftmIntelPanel
                    apiUrl={getApiUrl()}
                    vehiclesList={vehicleList}
                    forcedSub={
                      effectiveTab === 'whatsapp'
                        ? 'saas'
                        : effectiveTab === 'reports'
                          ? 'report'
                          : effectiveTab === 'intel'
                            ? undefined
                            : effectiveTab
                    }
                    onTraceurUpdated={(nextProfiles) => {
                      traceurProfilesRef.current = nextProfiles;
                      if (LRef.current) {
                        Object.values(activeVehicles).forEach((v) =>
                          upsertVehicleMarker(LRef.current, v, showLabelsOnMap, showTailsOnMap),
                        );
                      }
                    }}
                    onFocusCoords={(lat, lng) => {
                      if (mapRef.current) mapRef.current.setView([lat, lng], 16);
                    }}
                  />
                )}
                {effectiveTab &&
                  effectiveTab !== 'objects' &&
                  effectiveTab !== 'history' &&
                  effectiveTab !== 'intel' &&
                  effectiveTab !== 'reports' &&
                  effectiveTab !== 'scheduled' &&
                  effectiveTab !== 'commands' &&
                  effectiveTab !== 'docs' &&
                  effectiveTab !== 'security' &&
                  effectiveTab !== 'whatsapp' &&
                  effectiveTab !== 'epod' &&
                  effectiveTab !== 'archive' &&
                  effectiveTab !== 'users' &&
                  effectiveTab !== 'dvir' &&
                  effectiveTab !== 'service' &&
                  effectiveTab !== 'revision' &&
                  effectiveTab !== 'activation' &&
                  effectiveTab !== 'trip_pnl' &&
                  effectiveTab !== 'cold_chain' &&
                  effectiveTab !== 'carburant' &&
                  effectiveTab !== 'ai_fuel' &&
                  effectiveTab !== 'traceur' &&
                  effectiveTab !== 'radar' &&
                  effectiveTab !== 'diagnostic' && (
                  <SftmModulePanel
                    tab={effectiveTab}
                    apiUrl={getApiUrl()}
                    vehiclesList={vehicleList}
                    alerts={alerts}
                    geofences={geofences}
                    pois={pois}
                    plannedRoutes={plannedRoutes}
                    groups={vehicleGroups}
                    onOpenDashcam={(vid) => {
                      const target = vid || selectedVehicleId || Object.keys(activeVehicles)[0] || null;
                      if (target) {
                        setSelectedVehicleId(target);
                        setDashcamVehicleId(target);
                      }
                    }}
                    onRefreshAll={() => loadInitialData()}
                    onOpenWizard={() => {
                      setShowAddTrackerModal(true);
                      setWizardStep(1);
                    }}
                    onStartDrawGeofence={(name, radius, color, shape) => {
                      setRulerActive(false);
                      setPlacingPoi(null);
                      setDrawingRoute(null);
                      setPickingMissionPickup(false);
                      setZonePoints([]);
                      setDrawingGeofence({
                        name,
                        radius,
                        color: color || '#06b6d4',
                        shape: shape || 'circle',
                      });
                    }}
                    drawingGeofence={!!drawingGeofence}
                    drawingGeofenceShape={drawingGeofence?.shape || 'circle'}
                    zonePointsCount={zonePoints.length}
                    onFinishDrawGeofence={handleFinishDrawGeofence}
                    onCancelDrawGeofence={handleCancelDrawGeofence}
                    onStartPlacePoi={(draft) => {
                      setRulerActive(false);
                      handleCancelDrawGeofence();
                      setDrawingRoute(null);
                      setPickingMissionPickup(false);
                      setPlacingPoi(draft);
                    }}
                    placingPoi={!!placingPoi}
                    onCancelPlacePoi={() => setPlacingPoi(null)}
                    onStartDrawRoute={(name, color) => {
                      setRulerActive(false);
                      handleCancelDrawGeofence();
                      setPlacingPoi(null);
                      setPickingMissionPickup(false);
                      setRouteWaypoints([]);
                      setDrawingRoute({ name, color });
                    }}
                    drawingRoute={!!drawingRoute}
                    routeWaypointsCount={routeWaypoints.length}
                    onFinishDrawRoute={handleFinishDrawRoute}
                    onCancelDrawRoute={handleCancelDrawRoute}
                    pickingMissionPickup={pickingMissionPickup}
                    onStartPickMissionPickup={() => {
                      setRulerActive(false);
                      handleCancelDrawGeofence();
                      setPlacingPoi(null);
                      setDrawingRoute(null);
                      setPickingMissionPickup(true);
                    }}
                    onCancelPickMissionPickup={() => setPickingMissionPickup(false)}
                    pickedMissionPickup={pickedMissionPickup}
                    onSelectVehicleForMap={(vid) => {
                      setSelectedVehicleId(vid);
                      const v = activeVehicles[vid];
                      if (v && mapRef.current) mapRef.current.setView([v.latitude, v.longitude], 16);
                    }}
                    onFocusCoords={(lat, lng) => {
                      if (mapRef.current) mapRef.current.setView([lat, lng], 16);
                    }}
                    onTriggerDemoSimulation={toggleDemoSimulation}
                    simulatingDemo={simulatingDemo}
                  />
                )}
              </div>
            </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* ─── FULL-BLEED SPATIAL MAP CANVAS ──────────────────────────── */}
        <main className="absolute inset-0 z-0">
          <div ref={mapContainerRef} className="w-full h-full" style={{ minHeight: '100%', minWidth: '100%' }} />

          {/* Interactive Placement HUD Banner (Animated POI / Zone / Mission Pin) */}
          <AnimatePresence>
            {(placingPoi || drawingGeofence || pickingMissionPickup) && (
              <motion.div
                initial={{ y: -20, opacity: 0, scale: 0.95 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: -20, opacity: 0, scale: 0.95 }}
                className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-full bg-slate-950/90 backdrop-blur-xl border border-emerald-400/50 shadow-2xl flex items-center gap-3 text-xs font-bold text-white"
              >
                {placingPoi && (
                  <>
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center text-base animate-bounce shadow-lg"
                      style={{
                        backgroundColor: placingPoi.color || getPoiCategoryMeta(placingPoi.category).color,
                        boxShadow: `0 0 18px ${placingPoi.color || getPoiCategoryMeta(placingPoi.category).color}`,
                      }}
                    >
                      {getPoiCategoryMeta(placingPoi.category).icon}
                    </span>
                    <div>
                      <span className="text-emerald-300 block text-[11px] uppercase font-semibold">
                        Mode Placement POI • {getPoiCategoryMeta(placingPoi.category).label}
                      </span>
                      <span>Cliquez sur la carte pour placer « {placingPoi.name} »</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlacingPoi(null)}
                      className="px-2.5 py-1 rounded-full bg-rose-500/25 text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </>
                )}

                {drawingGeofence && (
                  <>
                    <span
                      className="w-4 h-4 rounded-full  shrink-0"
                      style={{ backgroundColor: drawingGeofence.color }}
                    />
                    <span>
                      {drawingGeofence.shape === 'circle'
                        ? `Cliquez sur la carte pour placer le cercle « ${drawingGeofence.name} »`
                        : drawingGeofence.shape === 'rectangle'
                          ? zonePoints.length === 0
                            ? `Rectangle « ${drawingGeofence.name} » : cliquez le 1er coin`
                            : `Rectangle « ${drawingGeofence.name} » : cliquez le 2e coin`
                          : `Polygone « ${drawingGeofence.name} » : ${zonePoints.length} point(s) placés`}
                    </span>
                    {drawingGeofence.shape === 'polygon' && zonePoints.length >= 3 && (
                      <button
                        type="button"
                        onClick={handleFinishDrawGeofence}
                        className="px-3 py-1 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-semibold cursor-pointer"
                      >
                        Terminer ({zonePoints.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCancelDrawGeofence}
                      className="px-2.5 py-1 rounded-full bg-rose-500/25 text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </>
                )}

                {pickingMissionPickup && (
                  <>
                    <span className="text-base animate-bounce"></span>
                    <span>Cliquez sur la carte pour définir l&apos;adresse de départ</span>
                    <button
                      type="button"
                      onClick={() => setPickingMissionPickup(false)}
                      className="px-2.5 py-1 rounded-full bg-rose-500/25 text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Clickable Radar Speeding Flash Alert Banner */}
          <AnimatePresence>
            {activeViolationBanner && (
              <motion.div
                initial={{ y: -24, opacity: 0, scale: 0.95 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: -24, opacity: 0, scale: 0.95 }}
                onClick={() => focusRadarViolation(activeViolationBanner)}
                className="absolute top-[76px] left-1/2 -translate-x-1/2 z-[1050] sftm-glass border-rose-500/60 bg-rose-950/75 rounded-2xl px-4 py-2.5 flex items-center gap-3 text-xs cursor-pointer "
              >
                <span className="w-3 h-3 rounded-full bg-rose-500  shrink-0" />
                <div>
                  <span className="font-semibold text-rose-200">
                    RADAR : {activeViolationBanner.vehicle_name} à {Math.round(activeViolationBanner.speed_kmh)} km/h
                  </span>
                  <span className="text-[11px] text-rose-300/90 block">
                    Limite {activeViolationBanner.speed_limit} km/h ({activeViolationBanner.radar_name}) — Cliquez pour localiser
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveViolationBanner(null);
                  }}
                  className="text-rose-300 hover:text-white p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active Ruler HUD Banner */}
          <AnimatePresence>
            {rulerActive && (
              <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                className="absolute top-[76px] left-1/2 -translate-x-1/2 z-[1000] sftm-glass border-amber-400/50 rounded-2xl px-4 py-2 flex items-center gap-3 text-xs"
              >
                <Ruler className="w-4 h-4 text-amber-400" />
                <span>
                  Distance mesurée :{' '}
                  <strong className="text-amber-300 font-mono">
                    {rulerDistanceKm < 1
                      ? `${Math.round(rulerDistanceKm * 1000)} m`
                      : `${rulerDistanceKm.toFixed(2)} km`}
                  </strong>
                </span>
                <button
                  onClick={clearRuler}
                  className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  Effacer
                </button>
                <button
                  onClick={toggleRuler}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Address / GPS Coordinates Search Popover */}
          <AnimatePresence>
            {showAddressSearch && (
              <motion.form
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                onSubmit={handleSearchAddressOnMap}
                className="absolute top-[76px] right-16 z-[1000] sftm-glass rounded-2xl p-2 flex items-center gap-2 w-72"
              >
                <Search className="w-4 h-4 text-emerald-400 ml-1 shrink-0" />
                <input
                  type="text"
                  value={mapAddressInput}
                  onChange={(e) => setMapAddressInput(e.target.value)}
                  placeholder="Adresse, ville ou lat, lng..."
                  className="bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none flex-1"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                >
                  Aller
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Floating Street View Panorama PiP Window */}
          <AnimatePresence>
            {streetViewCoords && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                className={`absolute top-[76px] ${activeTab ? 'md:left-[472px]' : 'md:left-[88px]'} left-3 z-[1000] w-80 sm:w-96 h-64 sftm-glass rounded-2xl overflow-hidden flex flex-col`}
              >
                <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-400 flex items-center gap-1.5 truncate">
                    <Compass className="w-3.5 h-3.5" /> Street View • {streetViewCoords.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${streetViewCoords.lat},${streetViewCoords.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:text-emerald-400 p-1"
                      title="Ouvrir plein écran Google Street View"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      onClick={() => setStreetViewCoords(null)}
                      className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <iframe
                  title="SFTMGPS Street View"
                  src={`https://maps.google.com/maps?q=${streetViewCoords.lat},${streetViewCoords.lng}&layer=c&cbll=${streetViewCoords.lat},${streetViewCoords.lng}&cbp=11,0,0,0,0&output=svembed`}
                  className="w-full flex-1 border-0 bg-slate-950"
                  loading="lazy"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* ─── RIGHT-SIDE LABELED MAP CONTROLS & TOOLS PANEL ── */}
          <div className="absolute top-[74px] right-2.5 z-[1000] flex flex-col items-end gap-2">
            {uiVisibility.rightToolbar !== false && (
              <div className="flex items-center gap-1.5 sftm-glass p-1 rounded-xl">
                <button
                  type="button"
                  onClick={centerFleet}
                  className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.08] cursor-pointer transition-colors"
                  title="Centrer sur la flotte"
                >
                  <Crosshair className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Centrer</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLayerPicker((prev) => !prev);
                      setShowCameraMenu(false);
                    }}
                    className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      showLayerPicker
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-200 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Couches</span>
                  </button>

                  <AnimatePresence>
                    {showLayerPicker && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.14 }}
                        className="absolute top-10 right-0 bg-[#0e1420] border border-white/[0.1] rounded-xl overflow-hidden shadow-xl min-w-[210px] py-1 z-50"
                      >
                        {MAP_LAYERS.map((layer) => (
                          <button
                            key={layer.id}
                            onClick={() => changeLayer(layer.id as MapLayerId)}
                            className={`w-full text-left px-3.5 py-2 text-xs transition-colors cursor-pointer ${
                              layer.id === activeLayerId
                                ? 'bg-emerald-600/20 text-emerald-300 font-medium'
                                : 'text-slate-300 hover:bg-white/[0.06]'
                            }`}
                          >
                            {layer.name}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setRightToolbarOpen((v) => !v);
                    setShowLayerPicker(false);
                  }}
                  className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    rightToolbarOpen
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-200 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {rightToolbarOpen ? <X className="w-3.5 h-3.5" /> : <Compass className="w-3.5 h-3.5 text-slate-400" />}
                  <span>Outils</span>
                </button>
              </div>
            )}

            <AnimatePresence>
              {uiVisibility.rightToolbar !== false && rightToolbarOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="w-[272px] sftm-glass rounded-2xl p-3 space-y-3 shadow-2xl"
                >
                  {/* Section 1: Navigation & Outils */}
                  <div>
                    <p className="text-[11px] font-medium text-slate-400 mb-2">Navigation et outils</p>
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setAutoFollow(!autoFollow)}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs font-medium cursor-pointer transition-colors ${
                          autoFollow
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                            : 'text-slate-300 hover:bg-white/[0.06] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <LocateFixed className="w-4 h-4 shrink-0" />
                          Suivi automatique
                        </span>
                        <span className="text-[11px]">{autoFollow ? 'Actif' : 'Off'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowAddressSearch(!showAddressSearch)}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs font-medium cursor-pointer transition-colors ${
                          showAddressSearch
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                            : 'text-slate-300 hover:bg-white/[0.06] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Search className="w-4 h-4 shrink-0" />
                          Rechercher adresse
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={toggleRuler}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs font-medium cursor-pointer transition-colors ${
                          rulerActive
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                            : 'text-slate-300 hover:bg-white/[0.06] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Ruler className="w-4 h-4 shrink-0" />
                          Mesurer distance
                        </span>
                        {rulerActive && <span className="text-[11px]">Actif</span>}
                      </button>

                      <button
                        type="button"
                        onClick={openStreetViewForSelection}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs font-medium cursor-pointer transition-colors ${
                          streetViewCoords
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                            : 'text-slate-300 hover:bg-white/[0.06] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Compass className="w-4 h-4 shrink-0" />
                          Street View
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Section 2: Mode Caméra */}
                  <div className="pt-2 border-t border-white/[0.08]">
                    <p className="text-[11px] font-medium text-slate-400 mb-2 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" /> Mode caméra
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {CAMERA_MODES.map((cm) => (
                        <button
                          key={cm.id}
                          type="button"
                          onClick={() => switchCameraMode(cm.id)}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors truncate ${
                            cameraMode === cm.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.09]'
                          }`}
                          title={cm.desc}
                        >
                          {cm.short}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Section 3: Affichage carte */}
                  <div className="pt-2 border-t border-white/[0.08]">
                    <p className="text-[11px] font-medium text-slate-400 mb-2">Affichage carte</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowObjectsOnMap(!showObjectsOnMap)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          showObjectsOnMap
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Véhicules</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowLabelsOnMap(!showLabelsOnMap)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          showLabelsOnMap
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span>Étiquettes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowTailsOnMap(!showTailsOnMap)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          showTailsOnMap
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <Route className="w-3.5 h-3.5 shrink-0" />
                        <span>Traînées</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowZonesOnMap(!showZonesOnMap)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          showZonesOnMap
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>Zones & POI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setClusterMode(!clusterMode)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          clusterMode
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <Boxes className="w-3.5 h-3.5 shrink-0" />
                        <span>Groupes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowRadarsOnMap(!showRadarsOnMap)}
                        className={`px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                          showRadarsOnMap
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        <Radar className="w-3.5 h-3.5 shrink-0" />
                        <span>Radars</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* AI DualCam Live Video Telematics PiP Widget */}
          <AnimatePresence>
            {dashcamVehicleId && activeVehicles[dashcamVehicleId] && (
              <SftmDashcamWidget
                vehicle={activeVehicles[dashcamVehicleId]}
                apiUrl={getApiUrl()}
                onClose={() => setDashcamVehicleId(null)}
              />
            )}
          </AnimatePresence>

          {/* ─── 3. EXECUTIVE BOTTOM TELEMETRY WIDGET BAR (HIDDEN DURING REPLAY) ─── */}
          <AnimatePresence>
            {selectedVehicle && historyPoints.length === 0 && uiVisibility.bottomDock !== false && (
              <motion.div
                layout
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 24, opacity: 0 }}
                className={`absolute bottom-[74px] md:bottom-3 left-2.5 ${
                  activeTab ? 'md:left-[472px]' : 'md:left-[88px]'
                } right-3 md:right-14 z-[1000] bg-[#0b111b]/95 backdrop-blur-md rounded-2xl ${
                  dockMinimized ? 'px-3.5 py-2' : 'px-3.5 py-2.5'
                } shadow-2xl border border-white/[0.1]`}
              >
                {/* Top-right slim controls: Minimize, Paramètres Widgets, Close */}
                <div className="absolute top-2 right-2.5 flex items-center gap-1 z-20">
                  <button
                    type="button"
                    onClick={() => setDockMinimized((v) => !v)}
                    className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer"
                    title={dockMinimized ? 'Déplier la barre Widgets' : 'Réduire la barre Widgets'}
                  >
                    {dockMinimized ? <ChevronRight className="w-3.5 h-3.5 -rotate-90" /> : <ChevronRight className="w-3.5 h-3.5 rotate-90" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettingsCenter(true)}
                    className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer"
                    title="Configurer les Widgets dans Paramètres"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(null);
                      clearHistory();
                    }}
                    className="p-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] text-slate-400 hover:text-rose-300 cursor-pointer"
                    title="Fermer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {dockMinimized ? (
                  <div className="flex items-center gap-3 pr-24 text-[12px] overflow-x-auto no-scrollbar">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${selectedVehicle.speed > 1 ? 'bg-emerald-400' : selectedVehicle.ignition ? 'bg-amber-400' : 'bg-slate-500'}`} />
                    <strong className="text-white font-semibold truncate">{selectedVehicle.name}</strong>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono font-semibold tabular-nums shrink-0">
                      {selectedVehicle.speed.toFixed(0)} km/h
                    </span>
                    <span className={`text-[11.5px] font-medium shrink-0 ${selectedVehicle.ignition ? 'text-emerald-400' : 'text-rose-400'}`}>
                      Contact {selectedVehicle.ignition ? 'Allumé' : 'Coupé'}
                    </span>
                    <span className="text-[11.5px] text-slate-400 truncate hidden sm:inline">{selectedAddress}</span>
                  </div>
                ) : (
                  <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pr-20">
                    {/* Col 1: Vehicle Identity + Speed + Contact */}
                    <div className="min-w-[196px] shrink-0 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                            <Car className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[13px] font-semibold text-white truncate leading-tight">{selectedVehicle.name}</h3>
                            <span className="text-[11px] text-slate-400 font-mono block truncate">
                              {selectedVehicle.license_plate || selectedVehicle.vehicleId.slice(0, 8)}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => setDashcamVehicleId(selectedVehicle.vehicleId)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-emerald-300 cursor-pointer"
                            title="Caméra Live"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={openStreetViewForSelection}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-amber-300 cursor-pointer"
                            title="Street View"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openSmartTab('sharing')}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-emerald-300 cursor-pointer"
                            title="Partager"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="bg-[#080d15] px-2.5 py-1.5 rounded-lg border border-white/[0.06]">
                          <span className="text-slate-500 block text-[10.5px]">Vitesse</span>
                          <span className="text-emerald-400 font-semibold text-[13px] font-mono tabular-nums">
                            {selectedVehicle.speed.toFixed(0)} <span className="text-[10.5px] font-normal text-slate-400">km/h</span>
                          </span>
                        </div>
                        <div className="bg-[#080d15] px-2.5 py-1.5 rounded-lg border border-white/[0.06]">
                          <span className="text-slate-500 block text-[10.5px]">Contact</span>
                          <span className={`font-semibold text-[12px] flex items-center gap-1 mt-0.5 ${selectedVehicle.ignition ? 'text-emerald-400' : 'text-rose-400'}`}>
                            <Power className="w-3 h-3" />
                            {selectedVehicle.ignition ? 'Allumé' : 'Coupé'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Live Telemetry Graph */}
                    {hudWidgets.graph && (
                      <div className="min-w-[190px] max-w-[235px] flex-1 shrink-0 border-l border-white/[0.07] pl-3 flex flex-col justify-between">
                        <SftmTelemetryGraph
                          points={telemetrySamples[selectedVehicle.vehicleId] || [{ speed: selectedVehicle.speed, fuel_level: selectedVehicle.fuel_level ?? 48 }]}
                          height={50}
                        />
                        <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                          <span>Odo: {selectedVehicle.odometer !== undefined ? `${selectedVehicle.odometer} km` : '—'}</span>
                          <span className="truncate max-w-[120px]" title={selectedAddress}>{selectedAddress}</span>
                        </div>
                      </div>
                    )}

                    {/* Col 3: Safe Commandes GPRS */}
                    {hudWidgets.gprs && (
                      <div className="min-w-[180px] shrink-0 border-l border-white/[0.07] pl-3 flex flex-col justify-between gap-1.5">
                        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-emerald-400" /> Commandes GPRS
                        </span>
                        {commandSentStatus ? (
                          <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11.5px] p-2 rounded-lg text-center">
                            {commandSentStatus}
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={() => setPendingEngineCut(true)}
                              className="bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 font-medium py-1.5 px-2 rounded-lg text-[11.5px] cursor-pointer whitespace-nowrap"
                            >
                              Couper
                            </button>
                            <button
                              onClick={() => handleSendCommand('Rétablir Moteur', 'engine_resume', 'RELAY,0#')}
                              className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 font-medium py-1.5 px-2 rounded-lg text-[11.5px] cursor-pointer whitespace-nowrap"
                            >
                              Rétablir
                            </button>
                            <button
                              onClick={() => handleSendCommand('Sirène / Alarme', 'alarm', 'ALARM,ON#')}
                              className="bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-slate-300 font-medium py-1 px-2 rounded-lg text-[11.5px] cursor-pointer"
                            >
                              Alarme
                            </button>
                            <button
                              onClick={() => handleSendCommand('Reboot Traceur', 'reboot', 'RESET#')}
                              className="bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-slate-300 font-medium py-1 px-2 rounded-lg text-[11.5px] cursor-pointer"
                            >
                              Reboot
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Col 4: Capteurs Pro */}
                    {hudWidgets.sensors && (
                      <div className="min-w-[154px] shrink-0 border-l border-white/[0.07] pl-3 flex flex-col justify-between gap-1.5">
                        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5">
                          <Cpu className="w-3.5 h-3.5 text-emerald-400" /> Capteurs
                        </span>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-[#080d15] px-2.5 py-1.5 rounded-lg border border-white/[0.06] tabular-nums">
                          <div>
                            <span className="text-[10.5px] text-slate-500 block">Carburant</span>
                            <strong className="text-emerald-400 font-mono text-[11.5px]">{selectedVehicle.fuel_level ?? '—'} L</strong>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-slate-500 block">Batterie</span>
                            <strong className="text-slate-100 font-mono text-[11.5px]">{(selectedVehicle as any).battery_level ?? '100'}%</strong>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-slate-500 block">GPS</span>
                            <strong className="text-slate-200 font-mono text-[11.5px]">12 Sat</strong>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-slate-500 block">GSM</span>
                            <strong className="text-emerald-400 font-mono text-[11.5px]">4G</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Col 5: Street View 360° */}
                    {hudWidgets.streetView && (
                      <div className="min-w-[192px] max-w-[218px] shrink-0 border-l border-white/[0.07] pl-3 flex flex-col justify-between gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11.5px] font-medium text-slate-300 flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-amber-400" /> Street View
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={openStreetViewForSelection}
                              className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[10.5px] font-medium cursor-pointer"
                            >
                              PiP
                            </button>
                            <a
                              href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedVehicle.latitude},${selectedVehicle.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[10.5px] font-medium"
                            >
                              360° ↗
                            </a>
                          </div>
                        </div>
                        <div className="relative h-[62px] rounded-lg overflow-hidden border border-white/[0.08] bg-[#080d15]">
                          <iframe
                            title={`Street View ${selectedVehicle.name}`}
                            src={`https://maps.google.com/maps?q=${selectedVehicle.latitude},${selectedVehicle.longitude}&layer=c&cbll=${selectedVehicle.latitude},${selectedVehicle.longitude}&cbp=11,${Math.round(selectedVehicle.course || 0)},0,0,0&output=svembed`}
                            className="w-full h-full border-0"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                          />
                        </div>
                      </div>
                    )}

                    {/* Col 6: Full-Width Position & Navigation */}
                    {hudWidgets.location && (
                      <div className="min-w-[205px] flex-1 border-l border-white/[0.07] pl-3 flex flex-col justify-between gap-1.5">
                        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Position • {Math.round(selectedVehicle.course || 0)}°
                        </span>
                        <div className="bg-[#080d15] px-2.5 py-1.5 rounded-lg border border-white/[0.06] flex-1 flex flex-col justify-between gap-1.5">
                          <p className="text-[11.5px] text-slate-100 font-medium leading-snug line-clamp-2" title={selectedAddress}>
                            {selectedAddress || `${selectedVehicle.latitude.toFixed(5)}, ${selectedVehicle.longitude.toFixed(5)}`}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono text-slate-400 truncate hidden xl:inline tabular-nums">
                              {selectedVehicle.latitude.toFixed(4)}, {selectedVehicle.longitude.toFixed(4)}
                            </span>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${selectedVehicle.latitude},${selectedVehicle.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 text-center py-0.5 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-200 text-[11px] font-medium"
                            >
                              Maps
                            </a>
                            <a
                              href={`https://waze.com/ul?ll=${selectedVehicle.latitude},${selectedVehicle.longitude}&navigate=yes`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 text-center py-0.5 px-2 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium"
                            >
                              Waze
                            </a>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Col 7: Quick Actions */}
                    {hudWidgets.driver && (
                      <div className="min-w-[148px] shrink-0 border-l border-white/[0.07] pl-3 flex flex-col justify-between gap-1.5">
                        <span className="text-[11.5px] font-medium text-slate-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-emerald-400" /> Actions rapides
                        </span>
                        <div className="bg-[#080d15] px-2.5 py-1.5 rounded-lg border border-white/[0.06] space-y-1.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-400">Alertes</span>
                            <strong className="text-rose-400 font-mono tabular-nums">
                              {alerts.filter((a) => !a.resolved && a.vehicle_id === selectedVehicle.vehicleId).length}
                            </strong>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSmartTab('history')}
                              className="py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium cursor-pointer"
                            >
                              Replay
                            </button>
                            <button
                              type="button"
                              onClick={() => openSmartTab('diagnostic')}
                              className="py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-[11px] font-medium cursor-pointer"
                            >
                              OBD-II
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ─── 3B. EXECUTIVE REPLAY TELEMETRY CONSOLE (GRAPHE / JOURNAL / ÉTAPES) ─── */}
          {historyPoints.length > 0 && (
            <SftmReplayDock
              vehicleName={selectedVehicle?.name || 'Véhicule'}
              historyPoints={historyPoints}
              playbackIndex={playbackIndex}
              isPlaying={isPlayingHistory}
              playbackSpeed={playbackSpeed}
              bearing={playbackBearingRef.current}
              cameraMode={cameraMode}
              cameraModes={CAMERA_MODES}
              checkpoints={(historyStopsList as any[]).map((cp) => ({
                ...cp,
                kind: cp.kind || (cp.type === 'point' ? 'waypoint' : cp.type || 'waypoint'),
              }))}
              matchStatus={historyMatchStatus}
              leftOffsetClass={activeTab ? 'md:left-[472px]' : 'md:left-[88px]'}
              onPlay={startPlayback}
              onPause={stopPlayback}
              onSetSpeed={(spd) => setPlaybackSpeed(spd)}
              onScrub={(idx) => {
                setPlaybackIndex(idx);
                snapScrubToRoute(idx);
              }}
              onSwitchCamera={(m) => switchCameraMode(m as any)}
              onJumpCheckpoint={(cp) => {
                if (mapRef.current && cp.lat && cp.lng) {
                  mapRef.current.setView([cp.lat, cp.lng], 16);
                }
                if (typeof cp.index === 'number') {
                  setPlaybackIndex(cp.index);
                  snapScrubToRoute(cp.index);
                }
              }}
              onExportGpx={() => {
                const pts =
                  routePathRef.current.length >= 2
                    ? routePathRef.current
                    : historyPoints.map((p) => [p.latitude, p.longitude]);
                const trkpts = pts.map(([la, ln]) => `<trkpt lat="${la}" lon="${ln}"></trkpt>`).join('\n');
                const gpx = `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="SFTMGPS"><trk><name>SFTMGPS Trajet</name><trkseg>\n${trkpts}\n</trkseg></trk></gpx>`;
                const blob = new Blob([gpx], { type: 'application/gpx+xml' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `SFTMGPS-Trajet-${new Date().toISOString().slice(0, 10)}.gpx`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              onClose={clearHistory}
            />
          )}
        </main>
      </div>

      {/* ─── FLOATING LIVE FOLLOW ISOLATION HUD BANNER (ULTRA-SLIM) ────────────── */}
      <AnimatePresence>
        {followOnlyVehicleId && activeVehicles[followOnlyVehicleId] && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[1150] sftm-glass border border-emerald-400/45 rounded-full px-3 py-1 flex items-center gap-2 shadow-xl"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400  shrink-0" />
            <span className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wide hidden sm:inline">
              Suivi Live
            </span>
            <span className="text-[11px] font-semibold text-white whitespace-nowrap">
              {activeVehicles[followOnlyVehicleId].name} •{' '}
              <span className="text-emerald-300 font-mono">
                {activeVehicles[followOnlyVehicleId].speed.toFixed(1)} km/h
              </span>{' '}
              •{' '}
              <span className="text-emerald-400 font-mono">
                {Math.round(activeVehicles[followOnlyVehicleId].course || 0)}°
              </span>
            </span>
            <button
              type="button"
              onClick={stopLiveFollow}
              className="px-2.5 py-0.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-200 text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
            >
              Quitter
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── EXECUTIVE BENTO ANALYTICS COCKPIT ───────────────────────────── */}
      <SftmBentoCockpit
        open={showBentoCockpit}
        onClose={() => setShowBentoCockpit(false)}
        apiUrl={getApiUrl()}
        vehiclesList={vehicleList}
        alerts={alerts}
        onOpenSettings={() => setShowSettingsCenter(true)}
        onSelectVehicle={(vid) => {
          setSelectedVehicleId(vid);
          const v = activeVehicles[vid];
          if (v && mapRef.current) mapRef.current.setView([v.latitude, v.longitude], 16);
        }}
      />

      {/* ─── IMPERSONATION RETURN BANNER (WHEN LOGGED IN AS CLIENT) ─────────── */}
      {impersonatingName && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[2700] bg-amber-500 text-slate-950 px-4 py-2 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold">
          <span> Connecté en tant que : {impersonatingName}</span>
          <button
            type="button"
            onClick={() => {
              const adminTok = localStorage.getItem('sftm_admin_return_token');
              if (adminTok) localStorage.setItem('access_token', adminTok);
              localStorage.removeItem('sftm_admin_return_token');
              localStorage.removeItem('sftm_impersonating_name');
              setImpersonatingName(null);
              router.push('/dashboard/admin');
            }}
            className="px-3 py-1 rounded-xl bg-slate-950 text-amber-300 hover:bg-slate-900 cursor-pointer"
          >
            Revenir Admin Panel
          </button>
        </div>
      )}

      {/* ─── ENTERPRISE PARAMÈTRES CONTROL CENTER ────────────────────────── */}
      <SftmSettingsCenter
        open={showSettingsCenter}
        onClose={() => setShowSettingsCenter(false)}
        apiUrl={getApiUrl()}
        socketConnected={!!socket?.connected}
        vehiclesCount={vehicleList.length}
        accountType={meContext?.accountType || 'client'}
        onApplySettings={applyMasterSettings}
        onJumpToTab={(tabId) => openSmartTab(tabId)}
      />

      {/* ─── CENTRE DE RAPPORTS MULTI-SÉLECTION & PDF EXÉCUTIF ──────────── */}
      <SftmReportsCenter
        open={showReportsCenter}
        onClose={() => setShowReportsCenter(false)}
        apiUrl={getApiUrl()}
        vehiclesList={vehicleList}
        alerts={alerts}
        radarAlerts={radarAlerts}
      />

      {/* ─── SUITE CARBURANT, AUDIT VOL, PLEINS & P&L JAWAZ ─────────────── */}
      {showFuelCenter && (
        <SftmFuelCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={fuelCenterTab}
          onClose={() => setShowFuelCenter(false)}
        />
      )}

      {/* ─── SUITE ENTRETIEN, RÉVISIONS, DVIR, OBD-II & DOCUMENTS ────────── */}
      {showMaintenanceCenter && (
        <SftmMaintenanceCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={maintenanceCenterTab}
          onClose={() => setShowMaintenanceCenter(false)}
        />
      )}

      {/* ─── SUITE MISSIONS, DISPATCH, e-POD, CHAUFFEURS & ACCÈS ─────────── */}
      {showMissionsCenter && (
        <SftmMissionsCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={missionsCenterTab}
          onClose={() => setShowMissionsCenter(false)}
        />
      )}

      {/* ─── SUITE ANALYSE, SAFETY, HOS, CARBONE CO₂ & CHAÎNE DU FROID ──── */}
      {showAnalyticsCenter && (
        <SftmAnalyticsCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={analyticsCenterTab}
          onClose={() => setShowAnalyticsCenter(false)}
        />
      )}

      {/* ─── SUITE ALERTES LIVE, RÈGLES, RADARS, ANTI-VOL & TCP ─────────── */}
      {showAlertsCenter && (
        <SftmAlertsSecurityCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={alertsCenterTab}
          onClose={() => setShowAlertsCenter(false)}
        />
      )}

      {/* ─── SUITE CAMÉRAS DASHCAM 4-CH, CHAT, PARTAGE & WHATSAPP ───────── */}
      {showMediaCommsCenter && (
        <SftmMediaCommsCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={mediaCommsTab}
          onClose={() => setShowMediaCommsCenter(false)}
        />
      )}

      {/* ─── SUITE PARC VÉHICULES, BOÎTIERS GPS, ACTIVATION & CAPTEURS ──── */}
      {showFleetHardwareCenter && (
        <SftmFleetHardwareCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={fleetHardwareTab}
          onClose={() => setShowFleetHardwareCenter(false)}
        />
      )}

      {/* ─── SUITE TRAJETS, HISTORIQUE REPLAY, ZONES & STUDIO TRACEUR ───── */}
      {showTrajetsCenter && (
        <SftmTrajetsCenter
          apiUrl={getApiUrl()}
          vehiclesList={vehicleList}
          initialTab={trajetsCenterTab}
          initialVehicleId={selectedVehicleId}
          onClose={() => setShowTrajetsCenter(false)}
          onLaunchReplay={(vid, rng) => {
            setSelectedVehicleId(vid);
            drawHistory(vid, rng);
          }}
          onFocusCoords={(lat, lng) => {
            if (mapRef.current) mapRef.current.setView([lat, lng], 16);
          }}
          onTraceurUpdated={(nextProfiles) => {
            traceurProfilesRef.current = nextProfiles;
            if (LRef.current) {
              Object.values(activeVehicles).forEach((v) =>
                upsertVehicleMarker(LRef.current, v, showLabelsOnMap, showTailsOnMap),
              );
            }
          }}
          roadMatch={historyRoadMatch}
          onToggleRoadMatch={() => setHistoryRoadMatch((v) => !v)}
          smoothCurves={historySmoothCurves}
          onToggleSmoothCurves={() => setHistorySmoothCurves((v) => !v)}
          filterJitter={historyFilterJitter}
          onToggleFilterJitter={() => setHistoryFilterJitter((v) => !v)}
          colorBySpeed={historyColorBySpeed}
          onToggleColorBySpeed={() => setHistoryColorBySpeed((v) => !v)}
          showNumbers={historyShowNumbers}
          onToggleShowNumbers={() => setHistoryShowNumbers((v) => !v)}
          cameraMode={cameraMode}
          cameraModes={CAMERA_MODES}
          onSwitchCameraMode={(m) => switchCameraMode(m as any)}
          matchStatus={historyMatchStatus}
        />
      )}

      {/* ─── 2026 COMMAND PALETTE CTRL+K ──────────────────────────────────────── */}
      <SftmCommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        vehiclesList={vehicleList}
        pois={pois}
        geofences={geofences}
        onSelectVehicle={(vid) => {
          setSelectedVehicleId(vid);
          const v = activeVehicles[vid];
          if (v && mapRef.current) mapRef.current.setView([v.latitude, v.longitude], 16);
        }}
        onFocusCoords={(lat, lng) => {
          if (mapRef.current) mapRef.current.setView([lat, lng], 16);
        }}
        onSelectTab={(tab) => openSmartTab(tab)}
      />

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
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-emerald-400" /> Assistant d&apos;Activation SFTMGPS
                  </h3>
                  <p className="text-[11px] text-slate-400">Ajouter & Activer un Véhicule et Boîtier GPS</p>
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
                          <span className="text-slate-500 text-[11px] block font-sans">IP Serveur SFTMGPS</span>
                          <strong className="text-emerald-400">212.56.41.133</strong>
                        </div>
                        <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                          <span className="text-slate-500 text-[11px] block font-sans">Port ({trackerFormData.model.toUpperCase()})</span>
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
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-2.5 rounded-xl text-xs cursor-pointer"
                  >
                    {testingConnection ? 'Enregistrement...' : 'Activer & Enregistrer'}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Safe Engine Immobilizer Confirmation Modal */}
      <AnimatePresence>
        {pendingEngineCut && selectedVehicle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPendingEngineCut(false)}
            className="fixed inset-0 z-[1200] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[#080f1e] border border-rose-500/35 shadow-2xl overflow-hidden text-slate-100"
            >
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-rose-950/25">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white tracking-tight">
                      Confirmation — Coupure Moteur
                    </h3>
                    <p className="text-[11px] text-rose-300/80">
                      Action critique d&apos;immobilisation à distance (RELAY,1#)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setPendingEngineCut(false)}
                  className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 text-xs">
                <div className="bg-slate-950/70 border border-white/[0.08] rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Véhicule cible</span>
                    <strong className="text-sm text-white font-semibold">{selectedVehicle.name}</strong>
                    {((selectedVehicle as any).license_plate || (selectedVehicle as any).plate) && (
                      <span className="ml-2 text-[11px] font-mono text-slate-400">
                        {(selectedVehicle as any).license_plate || (selectedVehicle as any).plate}
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Vitesse actuelle</span>
                    <strong
                      className={`text-sm font-mono font-semibold ${
                        (selectedVehicle.speed ?? 0) > 5 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {Math.round(selectedVehicle.speed ?? 0)} km/h
                    </strong>
                  </div>
                </div>

                {(selectedVehicle.speed ?? 0) > 5 ? (
                  <div className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-3 text-rose-200 leading-relaxed">
                    <strong className="text-rose-300 block mb-0.5">
                       DANGER : Véhicule en mouvement ({Math.round(selectedVehicle.speed ?? 0)} km/h)
                    </strong>
                    Couper l&apos;alimentation moteur pendant la conduite peut provoquer un accident grave. Attendez
                    l&apos;arrêt complet du véhicule (&le; 5 km/h) avant d&apos;exécuter cette commande.
                  </div>
                ) : (
                  <div className="bg-amber-950/35 border border-amber-500/30 rounded-xl p-3 text-amber-200/90 leading-relaxed">
                    Le véhicule est actuellement à l&apos;arrêt. La coupure moteur empêchera tout redémarrage jusqu&apos;à
                    l&apos;envoi de la commande <strong>Rétablir Moteur</strong>.
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-white/[0.08] bg-slate-950/50 flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setPendingEngineCut(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  onClick={() => {
                    setPendingEngineCut(false);
                    handleSendCommand('Couper Moteur', 'engine_stop', 'RELAY,1#');
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Power className="w-3.5 h-3.5" />
                  Confirmer la coupure
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
