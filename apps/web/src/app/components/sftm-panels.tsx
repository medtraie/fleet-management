'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSocket } from '@/providers/root-providers';
import {
  Plus,
  Trash2,
  CheckCircle2,
  Download,
  Truck,
  Cpu,
  Users,
  Link2,
  Fuel,
  Wrench,
  FileBarChart2,
  Settings,
  ShieldAlert,
  Bell,
  MapPin,
  Loader2,
  Server,
  Award,
  Share2,
  Copy,
  ExternalLink,
  ClipboardList,
  Wallet,
  Activity,
  Terminal,
  Route,
  ToggleLeft,
  ToggleRight,
  Printer,
  PlayCircle,
  MessageSquare,
  Camera,
  FolderTree,
  KeyRound,
  Send,
} from 'lucide-react';

interface PanelProps {
  tab: string;
  apiUrl: string;
  vehiclesList: any[];
  alerts: any[];
  geofences: any[];
  pois: any[];
  plannedRoutes: any[];
  groups?: any[];
  onOpenDashcam?: (vehicleId?: string) => void;
  onRefreshAll: () => void;
  onOpenWizard: () => void;
  onStartDrawGeofence: (
    name: string,
    radius: number,
    color?: string,
    shape?: 'circle' | 'rectangle' | 'polygon',
  ) => void;
  drawingGeofence: boolean;
  drawingGeofenceShape?: 'circle' | 'rectangle' | 'polygon';
  zonePointsCount?: number;
  onFinishDrawGeofence?: () => void;
  onCancelDrawGeofence: () => void;
  onStartPlacePoi: (poiDraft: { name: string; category: string; color: string; description: string }) => void;
  placingPoi: boolean;
  onCancelPlacePoi: () => void;
  onStartDrawRoute: (name: string, color: string) => void;
  drawingRoute: boolean;
  routeWaypointsCount: number;
  onFinishDrawRoute: () => void;
  onCancelDrawRoute: () => void;
  pickingMissionPickup?: boolean;
  onStartPickMissionPickup?: () => void;
  onCancelPickMissionPickup?: () => void;
  pickedMissionPickup?: { address: string; lat: number; lng: number; ts: number } | null;
  onSelectVehicleForMap: (vehicleId: string) => void;
  onFocusCoords: (lat: number, lng: number) => void;
  onTriggerDemoSimulation: (vehicleId?: string) => void;
  simulatingDemo: boolean;
}

export function SftmModulePanel({
  tab,
  apiUrl,
  vehiclesList,
  alerts,
  geofences,
  pois,
  plannedRoutes,
  groups = [],
  onOpenDashcam,
  onRefreshAll,
  onOpenWizard,
  onStartDrawGeofence,
  drawingGeofence,
  drawingGeofenceShape = 'circle',
  zonePointsCount = 0,
  onFinishDrawGeofence,
  onCancelDrawGeofence,
  onStartPlacePoi,
  placingPoi,
  onCancelPlacePoi,
  onStartDrawRoute,
  drawingRoute,
  routeWaypointsCount,
  onFinishDrawRoute,
  onCancelDrawRoute,
  pickingMissionPickup = false,
  onStartPickMissionPickup,
  onCancelPickMissionPickup,
  pickedMissionPickup,
  onSelectVehicleForMap,
  onFocusCoords,
  onTriggerDemoSimulation,
  simulatingDemo,
}: PanelProps) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Sub-tabs for grouped GPSWOX Pro panels
  const [eventsSub, setEventsSub] = useState<'live' | 'rules'>('live');
  const [alertFilter, setAlertFilter] = useState<'unresolved' | 'all' | 'critical'>('unresolved');
  const [alertSearch, setAlertSearch] = useState('');
  const [vehSearch, setVehSearch] = useState('');
  const [zonesSub, setZonesSub] = useState<'geofences' | 'pois' | 'routes'>('geofences');
  const [tasksSub, setTasksSub] = useState<'tasks' | 'assignments'>('tasks');
  const [financeSub, setFinanceSub] = useState<'fuel' | 'maintenance' | 'expenses'>('fuel');
  const [sensorsSub, setSensorsSub] = useState<'sensors' | 'commands'>('sensors');
  const [chatSub, setChatSub] = useState<'chat' | 'media'>('chat');

  // Forms
  const [vForm, setVForm] = useState({ name: '', license_plate: '', type: 'car', fuel_capacity: '60', group_id: '' });
  const [dForm, setDForm] = useState({ license_number: '', phone: '', status: 'available', full_name: '', rfid_tag: '' });
  const [grpForm, setGrpForm] = useState({ name: '', color: '#10b981' });
  const [chatForm, setChatForm] = useState({ vehicle_id: '', message: '' });
  const [chatList, setChatList] = useState<any[]>([]);
  const [mediaList, setMediaList] = useState<any[]>([]);
  const [mediaVehicleId, setMediaVehicleId] = useState('');
  const [mediaChannelFilter, setMediaChannelFilter] = useState<'all' | 'road_cam' | 'cabin_ai'>('all');
  const [mediaSearch, setMediaSearch] = useState('');
  const [aForm, setAForm] = useState({ vehicle_id: '', driver_id: '' });
  const [fForm, setFForm] = useState({ vehicle_id: '', amount_liters: '', cost: '', odometer: '' });
  const [mForm, setMForm] = useState({ vehicle_id: '', description: '', scheduled_at: '', cost: '' });
  const [gForm, setGForm] = useState({
    name: '',
    radius: '500',
    color: '#06b6d4',
    shape: 'circle' as 'circle' | 'rectangle' | 'polygon',
  });
  const [poiForm, setPoiForm] = useState({ name: '', category: 'client', color: '#10b981', description: '' });
  const [routeForm, setRouteForm] = useState({ name: '', color: '#06b6d4' });
  const [ruleForm, setRuleForm] = useState({
    name: '',
    type: 'overspeed',
    threshold: '110',
    severity: 'critical',
    notify_sound: true,
    notify_email: false,
    notify_sms: false,
  });
  const [taskForm, setTaskForm] = useState({
    vehicle_id: '',
    title: '',
    priority: 'high',
    pickup_address: '',
    delivery_address: '',
    delivery_lat: '',
    delivery_lng: '',
    due_at: '',
    notes: '',
  });
  const [taskFilter, setTaskFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [expForm, setExpForm] = useState({
    vehicle_id: '',
    category: 'toll',
    amount: '',
    description: '',
  });
  const [sensorForm, setSensorForm] = useState({
    vehicle_id: '',
    name: '',
    sensor_type: 'fuel',
    io_param: 'adc1',
    unit: 'L',
    last_value: '45.0',
  });
  const [cmdForm, setCmdForm] = useState({
    vehicle_id: '',
    channel: 'GPRS',
    command_type: 'engine_stop',
    payload: 'RELAY,1#',
  });
  const [shareForm, setShareForm] = useState({
    vehicle_id: '',
    label: 'Suivi Livraison Client',
    duration_minutes: '180',
  });

  const [alertRules, setAlertRules] = useState<any[]>([]);
  const [tasksList, setTasksList] = useState<any[]>([]);
  const [expensesList, setExpensesList] = useState<any[]>([]);
  const [sensorsList, setSensorsList] = useState<any[]>([]);
  const [commandsList, setCommandsList] = useState<any[]>([]);
  const [shareLinks, setShareLinks] = useState<any[]>([]);
  const [ecoScores, setEcoScores] = useState<any[]>([]);
  const [tenantSettings, setTenantSettings] = useState<any>(null);
  const [driversCache, setDriversCache] = useState<any[]>([]);
  const [reportType, setReportType] = useState<'vehicles' | 'alerts' | 'fuel' | 'maintenance' | 'expenses' | 'eco'>('vehicles');

  const socket = useSocket();
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!socket) return;
    const onChatNew = (msg: any) => {
      if (!msg?.id) return;
      setChatList((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };
    socket.on('chat:new', onChatNew);
    const onTaskUpdate = (t: any) => {
      if (!t?.id) return;
      setTasksList((prev) => {
        const idx = prev.findIndex((x) => x.id === t.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...t };
          return copy;
        }
        return [t, ...prev];
      });
    };
    socket.on('task:update', onTaskUpdate);
    return () => {
      socket.off('chat:new', onChatNew);
      socket.off('task:update', onTaskUpdate);
    };
  }, [socket]);

  // Fast fallback polling when Chat tab is open & socket is disconnected/reconnecting
  useEffect(() => {
    if (tab !== 'chat') return;
    const timer = setInterval(async () => {
      if (socket?.connected) return;
      try {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: authHeaders() });
        if (r.ok) {
          const rows = await r.json();
          if (Array.isArray(rows)) setChatList(rows);
        }
      } catch {}
    }, 2500);
    return () => clearInterval(timer);
  }, [tab, socket, apiUrl]);

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatList, tab]);

  useEffect(() => {
    if (pickedMissionPickup?.address) {
      setTaskForm((prev) => ({ ...prev, pickup_address: pickedMissionPickup.address }));
      setShowForm(true);
      showToast('Point de départ sélectionné sur la carte !');
    }
  }, [pickedMissionPickup]);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('access_token') : ''}`,
  });

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  useEffect(() => {
    setShowForm(false);
    setFeedback(null);
    loadTabData();
  }, [tab, eventsSub, tasksSub, financeSub, sensorsSub, chatSub]);

  const loadTabData = async () => {
    setLoading(true);
    try {
      const h = authHeaders();
      if (tab === 'events' && eventsSub === 'rules') {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules`, { headers: h });
        if (r.ok) setAlertRules(await r.json());
      } else if (tab === 'vehicles') {
        const r = await fetch(`${apiUrl}/api/v1/vehicles`, { headers: h });
        if (r.ok) setItems(await r.json());
      } else if (tab === 'devices') {
        const r = await fetch(`${apiUrl}/api/v1/gps-devices`, { headers: h });
        if (r.ok) setItems(await r.json());
      } else if (tab === 'drivers') {
        const r = await fetch(`${apiUrl}/api/v1/drivers`, { headers: h });
        if (r.ok) setItems(await r.json());
      } else if (tab === 'assignments') {
        if (tasksSub === 'tasks') {
          const r = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: h });
          if (r.ok) setTasksList(await r.json());
        } else {
          const [ar, dr] = await Promise.all([
            fetch(`${apiUrl}/api/v1/assignments`, { headers: h }),
            fetch(`${apiUrl}/api/v1/drivers`, { headers: h }),
          ]);
          if (ar.ok) setItems(await ar.json());
          if (dr.ok) setDriversCache(await dr.json());
        }
      } else if (tab === 'fuel') {
        if (financeSub === 'fuel') {
          const r = await fetch(`${apiUrl}/api/v1/fuel`, { headers: h });
          if (r.ok) setItems(await r.json());
        } else if (financeSub === 'maintenance') {
          const r = await fetch(`${apiUrl}/api/v1/maintenance`, { headers: h });
          if (r.ok) setItems(await r.json());
        } else {
          const r = await fetch(`${apiUrl}/api/v1/fleet-tools/expenses`, { headers: h });
          if (r.ok) setExpensesList(await r.json());
        }
      } else if (tab === 'sensors') {
        if (sensorsSub === 'sensors') {
          const r = await fetch(`${apiUrl}/api/v1/fleet-tools/sensors`, { headers: h });
          if (r.ok) setSensorsList(await r.json());
        } else {
          const r = await fetch(`${apiUrl}/api/v1/fleet-tools/commands`, { headers: h });
          if (r.ok) setCommandsList(await r.json());
        }
      } else if (tab === 'eco') {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/eco-driving`, { headers: h });
        if (r.ok) setEcoScores(await r.json());
      } else if (tab === 'sharing') {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/share-links`, { headers: h });
        if (r.ok) setShareLinks(await r.json());
      } else if (tab === 'chat') {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: h });
        if (r.ok) setChatList(await r.json());
      } else if (tab === 'media') {
        const r = await fetch(`${apiUrl}/api/v1/fleet-tools/media`, { headers: h });
        if (r.ok) setMediaList(await r.json());
      } else if (tab === 'settings') {
        const r = await fetch(`${apiUrl}/api/v1/tenants/settings`, { headers: h });
        if (r.ok) setTenantSettings(await r.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (endpoint: string, id: string) => {
    const res = await fetch(`${apiUrl}${endpoint}/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (res.ok) {
      showToast('Élément supprimé.');
      loadTabData();
      onRefreshAll();
    }
  };

  const handleResolveAlert = async (id: string) => {
    const res = await fetch(`${apiUrl}/api/v1/alerts/${id}/resolve`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ notes: 'Résolu depuis SFTMGPS Console' }),
    });
    if (res.ok) {
      showToast('Alerte résolue.');
      onRefreshAll();
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        ...ruleForm,
        threshold: ruleForm.threshold ? parseFloat(ruleForm.threshold) : null,
      }),
    });
    if (res.ok) {
      setRuleForm({ ...ruleForm, name: '' });
      setShowForm(false);
      showToast("Règle d'alerte activée !");
      loadTabData();
    }
  };

  const handleToggleRule = async (id: string) => {
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules/${id}/toggle`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (res.ok) loadTabData();
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/vehicles`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: vForm.name,
        license_plate: vForm.license_plate,
        type: vForm.type,
        status: 'active',
        fuel_capacity: parseFloat(vForm.fuel_capacity) || 60,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      if (vForm.group_id && created?.id) {
        await fetch(`${apiUrl}/api/v1/fleet-tools/groups/assign`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({ vehicle_id: created.id, group_id: vForm.group_id }),
        });
      }
      setVForm({ name: '', license_plate: '', type: 'car', fuel_capacity: '60', group_id: '' });
      setShowForm(false);
      showToast('Véhicule ajouté.');
      loadTabData();
      onRefreshAll();
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpForm.name.trim()) return;
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/groups`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(grpForm),
    });
    if (res.ok) {
      setGrpForm({ name: '', color: '#10b981' });
      showToast('Groupe créé !');
      onRefreshAll();
    }
  };

  const handleAssignVehicleGroup = async (vehicleId: string, groupId: string) => {
    await fetch(`${apiUrl}/api/v1/fleet-tools/groups/assign`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ vehicle_id: vehicleId, group_id: groupId || null }),
    });
    loadTabData();
    onRefreshAll();
  };

  const handleSendChat = async (textOverride?: string) => {
    const msg = textOverride ?? chatForm.message;
    if (!msg.trim()) return;
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: chatForm.vehicle_id || null,
        sender_role: 'dispatcher',
        message: msg,
      }),
    });
    if (res.ok) {
      setChatForm({ ...chatForm, message: '' });
      loadTabData();
    }
  };

  const handleCreateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/drivers`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        license_number: dForm.license_number,
        phone: dForm.phone,
        status: dForm.status,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      if (created?.id && (dForm.full_name || dForm.rfid_tag)) {
        await fetch(`${apiUrl}/api/v1/fleet-tools/drivers/${created.id}/rfid`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({ full_name: dForm.full_name, rfid_tag: dForm.rfid_tag }),
        });
      }
      setDForm({ license_number: '', phone: '', status: 'available', full_name: '', rfid_tag: '' });
      setShowForm(false);
      showToast('Chauffeur & Badge RFID enregistrés.');
      loadTabData();
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(taskForm),
    });
    if (res.ok) {
      setTaskForm({
        vehicle_id: '',
        title: '',
        priority: 'high',
        pickup_address: '',
        delivery_address: '',
        delivery_lat: '',
        delivery_lng: '',
        due_at: '',
        notes: '',
      });
      setShowForm(false);
      showToast('Mission planifiée et envoyée au chauffeur !');
      loadTabData();
    }
  };

  const handleTaskStatus = async (id: string, status: string) => {
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks/${id}/status`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadTabData();
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aForm.vehicle_id || !aForm.driver_id) return;
    const res = await fetch(`${apiUrl}/api/v1/assignments`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(aForm),
    });
    if (res.ok) {
      setAForm({ vehicle_id: '', driver_id: '' });
      setShowForm(false);
      showToast('Affectation active.');
      loadTabData();
    }
  };

  const handleCreateFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fuel`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: fForm.vehicle_id,
        amount_liters: parseFloat(fForm.amount_liters),
        cost: fForm.cost ? parseFloat(fForm.cost) : undefined,
        odometer: fForm.odometer ? parseFloat(fForm.odometer) : undefined,
        timestamp: new Date().toISOString(),
      }),
    });
    if (res.ok) {
      setFForm({ vehicle_id: '', amount_liters: '', cost: '', odometer: '' });
      setShowForm(false);
      showToast('Plein enregistré.');
      loadTabData();
    }
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/maintenance`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: mForm.vehicle_id,
        description: mForm.description,
        scheduled_at: mForm.scheduled_at ? new Date(mForm.scheduled_at).toISOString() : new Date().toISOString(),
        cost: mForm.cost ? parseFloat(mForm.cost) : undefined,
        status: 'scheduled',
      }),
    });
    if (res.ok) {
      setMForm({ vehicle_id: '', description: '', scheduled_at: '', cost: '' });
      setShowForm(false);
      showToast('Maintenance planifiée.');
      loadTabData();
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/expenses`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        ...expForm,
        amount: parseFloat(expForm.amount),
      }),
    });
    if (res.ok) {
      setExpForm({ vehicle_id: '', category: 'toll', amount: '', description: '' });
      setShowForm(false);
      showToast('Dépense enregistrée.');
      loadTabData();
    }
  };

  const handleCreateSensor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/sensors`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(sensorForm),
    });
    if (res.ok) {
      setSensorForm({ ...sensorForm, name: '' });
      setShowForm(false);
      showToast('Capteur télématique configuré.');
      loadTabData();
    }
  };

  const handleSendHardwareCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/commands`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(cmdForm),
    });
    if (res.ok) {
      setShowForm(false);
      showToast(`Commande ${cmdForm.channel} envoyée et acquittée !`);
      loadTabData();
    }
  };

  const handleCreateShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-tools/share-links`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: shareForm.vehicle_id,
        label: shareForm.label,
        duration_minutes: parseInt(shareForm.duration_minutes, 10) || 0,
      }),
    });
    if (res.ok) {
      setShowForm(false);
      showToast('Lien de partage Live généré !');
      loadTabData();
    }
  };

  const fetchReportRows = async () => {
    const h = authHeaders();
    if (reportType === 'vehicles') return vehiclesList;
    if (reportType === 'alerts') return alerts;
    if (reportType === 'expenses') {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/expenses`, { headers: h });
      return r.ok ? await r.json() : [];
    }
    if (reportType === 'eco') {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/eco-driving`, { headers: h });
      return r.ok ? await r.json() : [];
    }
    const r = await fetch(`${apiUrl}/api/v1/${reportType}`, { headers: h });
    return r.ok ? await r.json() : [];
  };

  const handleExportReport = async (format: 'csv' | 'json') => {
    const rows = await fetchReportRows();
    if (!rows || rows.length === 0) return showToast('Aucune donnée à exporter.');

    let blob: Blob;
    if (format === 'json') {
      blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    } else {
      const keys = Object.keys(rows[0]);
      const csv = [keys.join(','), ...rows.map((r: any) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
      blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-${reportType}-${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Rapport ${format.toUpperCase()} téléchargé !`);
  };

  const totalExpensesAmount = expensesList.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const totalFuelCost = items.reduce((acc, f) => acc + (Number(f.cost) || 0), 0);

  const handleResolveAllAlerts = async () => {
    const res = await fetch(`${apiUrl}/api/v1/alerts/resolve-all`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      showToast(`${data.resolvedCount ?? ''} alerte(s) marquée(s) comme résolues !`);
      onRefreshAll();
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    const res = await fetch(`${apiUrl}/api/v1/alerts/${alertId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast('Alerte supprimée.');
      onRefreshAll();
    }
  };

  const handleDeleteAllAlerts = async () => {
    if (!confirm('Supprimer toutes les alertes affichées de la base de données ?')) return;
    const res = await fetch(`${apiUrl}/api/v1/alerts`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast('Toutes les alertes ont été supprimées.');
      onRefreshAll();
    }
  };

  const filteredLiveAlerts = alerts.filter((a: any) => {
    if (alertFilter === 'unresolved' && a.resolved) return false;
    if (alertFilter === 'critical' && a.severity !== 'critical' && !String(a.message || '').toLowerCase().includes('critique')) {
      return false;
    }
    if (alertSearch.trim()) {
      const q = alertSearch.trim().toLowerCase();
      const hay = `${a.message || ''} ${a.vehicles?.name || ''} ${a.type || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {feedback && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* ─── 1. EVENTS & CUSTOM ALERT RULES ──────────────────────────────── */}
      {tab === 'events' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-slate-800 grid grid-cols-2 gap-1 bg-slate-950/40 text-[11px] font-bold">
            <button
              onClick={() => setEventsSub('live')}
              className={`py-1.5 rounded-lg cursor-pointer ${eventsSub === 'live' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Flux Live ({alerts.length})
            </button>
            <button
              onClick={() => setEventsSub('rules')}
              className={`py-1.5 rounded-lg cursor-pointer ${eventsSub === 'rules' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Règles d&apos;Alertes
            </button>
          </div>

          {eventsSub === 'live' ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {/* Smart Filter, Search, Resolve-All & CSV Strip */}
              <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-2xl border border-white/[0.06]">
                <input
                  value={alertSearch}
                  onChange={(e) => setAlertSearch(e.target.value)}
                  placeholder="Filtrer par véhicule, message, radar..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500"
                />
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <div className="flex gap-1">
                    {([
                      ['unresolved', `Actives (${alerts.filter((a: any) => !a.resolved).length})`],
                      ['all', `Toutes (${alerts.length})`],
                      ['critical', 'Critiques'],
                    ] as const).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setAlertFilter(id)}
                        className={`px-2 py-1 rounded-lg cursor-pointer ${
                          alertFilter === id ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={handleResolveAllAlerts}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-pointer"
                      title="Marquer toutes les alertes comme résolues"
                    >
                       Tout résolu
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAllAlerts}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
                      title="Supprimer toutes les alertes"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {filteredLiveAlerts.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs space-y-2">
                  <Bell className="w-8 h-8 mx-auto text-slate-600" />
                  <p>Aucune alerte correspondant au filtre.</p>
                </div>
              ) : (
                filteredLiveAlerts.map((alert: any) => (
                  <div key={alert.id} className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-2xl space-y-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-emerald-400 uppercase">
                            {alert.vehicles?.name || 'Véhicule'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 font-medium mt-0.5">
                          {String(alert.message || '').replace(/(\d+\.\d{1,2})\d+/g, '$1')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!alert.resolved ? (
                        <button
                          onClick={() => handleResolveAlert(alert.id)}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold cursor-pointer"
                        >
                           Marquer comme résolu
                        </button>
                      ) : (
                        <span className="flex-1 py-1.5 text-center rounded-lg bg-slate-900 border border-white/[0.06] text-slate-400 text-[11px] font-bold">
                          Résolue
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(alert.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Supprimer cette alerte"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Supprimer
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nouvelle Règle d&apos;Événement
              </button>

              {showForm && (
                <form onSubmit={handleCreateRule} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <input
                    required
                    placeholder="Nom (ex: Survitesse Autoroute)"
                    value={ruleForm.name}
                    onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={ruleForm.type}
                      onChange={(e) => setRuleForm({ ...ruleForm, type: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="overspeed">Survitesse (km/h)</option>
                      <option value="geofence_exit">Sortie Geofence</option>
                      <option value="geofence_enter">Entrée Geofence</option>
                      <option value="idling">Ralenti Excessif (min)</option>
                      <option value="fuel_drop">Chute Carburant (L)</option>
                      <option value="sos">Bouton SOS</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Seuil (ex: 120)"
                      value={ruleForm.threshold}
                      onChange={(e) => setRuleForm({ ...ruleForm, threshold: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={ruleForm.notify_sound}
                        onChange={(e) => setRuleForm({ ...ruleForm, notify_sound: e.target.checked })}
                      />
                      Son
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={ruleForm.notify_email}
                        onChange={(e) => setRuleForm({ ...ruleForm, notify_email: e.target.checked })}
                      />
                      Email
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={ruleForm.notify_sms}
                        onChange={(e) => setRuleForm({ ...ruleForm, notify_sms: e.target.checked })}
                      />
                      SMS
                    </label>
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Activer la règle
                  </button>
                </form>
              )}

              {alertRules.map((r) => (
                <div key={r.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-100">{r.name}</p>
                    <p className="text-[11px] text-emerald-400 uppercase">
                      {r.type} {r.threshold ? `• Seuil: ${r.threshold}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => handleToggleRule(r.id)} className="text-emerald-400 cursor-pointer">
                      {r.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5 text-slate-600" />}
                    </button>
                    <button
                      onClick={() => handleDelete('/api/v1/fleet-tools/alert-rules', r.id)}
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── 2. GEOFENCES + POI + PLANNED ROUTES ─────────────────────────── */}
      {tab === 'geofences' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-slate-800 grid grid-cols-3 gap-1 bg-slate-950/40 text-[11px] font-bold">
            <button
              onClick={() => setZonesSub('geofences')}
              className={`py-1.5 rounded-lg cursor-pointer ${zonesSub === 'geofences' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Zones ({geofences.length})
            </button>
            <button
              onClick={() => setZonesSub('pois')}
              className={`py-1.5 rounded-lg cursor-pointer ${zonesSub === 'pois' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              POI ({pois.length})
            </button>
            <button
              onClick={() => setZonesSub('routes')}
              className={`py-1.5 rounded-lg cursor-pointer ${zonesSub === 'routes' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Routes ({plannedRoutes.length})
            </button>
          </div>

          {zonesSub === 'geofences' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5 text-xs">
                <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> Nouvelle Zone Geofence
                </p>
                <input
                  type="text"
                  placeholder="Nom (ex: Dépôt Casablanca)"
                  value={gForm.name}
                  onChange={(e) => setGForm({ ...gForm, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100"
                />

                {/* Shape Selector: Circle / Rectangle / Polygon */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'circle' as const, lbl: ' Cercle' },
                    { id: 'rectangle' as const, lbl: '▭ Rectangle' },
                    { id: 'polygon' as const, lbl: '⬟ Polygone' },
                  ].map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => setGForm({ ...gForm, shape: sh.id })}
                      className={`py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        gForm.shape === sh.id
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-slate-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {sh.lbl}
                    </button>
                  ))}
                </div>

                {/* Zone Color Swatches + Picker */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 font-bold">Couleur :</span>
                  <div className="flex items-center gap-1.5">
                    {['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setGForm({ ...gForm, color: col })}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                          gForm.color === col ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                    <input
                      type="color"
                      value={gForm.color}
                      onChange={(e) => setGForm({ ...gForm, color: e.target.value })}
                      className="w-7 h-6 bg-slate-900 border border-slate-800 rounded-lg p-0.5 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {gForm.shape === 'circle' && (
                    <input
                      type="number"
                      placeholder="Rayon (m)"
                      value={gForm.radius}
                      onChange={(e) => setGForm({ ...gForm, radius: e.target.value })}
                      className="w-28 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100"
                    />
                  )}
                  {!drawingGeofence ? (
                    <button
                      onClick={() => {
                        if (!gForm.name.trim()) return showToast('Saisissez un nom.');
                        onStartDrawGeofence(
                          gForm.name,
                          parseFloat(gForm.radius) || 500,
                          gForm.color,
                          gForm.shape,
                        );
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-cyan-500 text-white font-bold py-2 rounded-xl text-xs cursor-pointer"
                    >
                      {gForm.shape === 'circle'
                        ? 'Placer sur carte'
                        : gForm.shape === 'rectangle'
                          ? 'Tracer Rectangle (2 clics)'
                          : 'Tracer Polygone'}
                    </button>
                  ) : (
                    <div className="flex-1 flex gap-1.5">
                      {drawingGeofenceShape === 'polygon' && zonePointsCount >= 3 && onFinishDrawGeofence && (
                        <button
                          onClick={onFinishDrawGeofence}
                          className="flex-1 bg-emerald-600 text-white font-bold py-2 rounded-xl text-xs cursor-pointer"
                        >
                          Enregistrer ({zonePointsCount})
                        </button>
                      )}
                      <button
                        onClick={onCancelDrawGeofence}
                        className="flex-1 bg-rose-600 text-white font-bold py-2 rounded-xl text-xs cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
                {drawingGeofence && (
                  <p className="text-[11px] text-amber-300 ">
                    {drawingGeofenceShape === 'circle'
                      ? 'Cliquez sur la carte pour placer le centre du cercle !'
                      : drawingGeofenceShape === 'rectangle'
                        ? `Cliquez 2 coins opposés sur la carte (${zonePointsCount}/2)`
                        : `Cliquez les sommets sur la carte (${zonePointsCount} pts) puis Enregistrer`}
                  </p>
                )}
              </div>

              {geofences.map((g) => (
                <div
                  key={g.id}
                  onClick={() => {
                    if (g.geom?.type === 'Point' && Array.isArray(g.geom.coordinates)) {
                      onFocusCoords(g.geom.coordinates[1], g.geom.coordinates[0]);
                    } else if (g.geom?.type === 'Polygon' && Array.isArray(g.geom.coordinates?.[0]?.[0])) {
                      onFocusCoords(g.geom.coordinates[0][0][1], g.geom.coordinates[0][0][0]);
                    }
                  }}
                  className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between cursor-pointer hover:border-emerald-500/40"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: g.color || '#06b6d4' }}
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-100">{g.name}</p>
                      <p className="text-[11px] text-emerald-400 uppercase">
                        {g.shape === 'rectangle' ? 'Rectangle' : g.type === 'circle' ? 'Cercle' : 'Polygone'}{' '}
                        {g.radius_meters ? `• ${g.radius_meters} m` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete('/api/v1/geofences', g.id);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {zonesSub === 'pois' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2 text-xs">
                <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" /> Ajouter Point d&apos;Intérêt (POI)
                </p>
                <input
                  placeholder="Nom du POI (ex: Client Marjane)"
                  value={poiForm.name}
                  onChange={(e) => setPoiForm({ ...poiForm, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={poiForm.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      const catColors: Record<string, string> = {
                        client: '#10b981',
                        depot: '#06b6d4',
                        station: '#f59e0b',
                        parking: '#8b5cf6',
                        danger: '#ef4444',
                      };
                      setPoiForm({ ...poiForm, category: cat, color: catColors[cat] || poiForm.color });
                    }}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="client"> Client</option>
                    <option value="depot"> Dépôt / Entrepôt</option>
                    <option value="station"> Station Service</option>
                    <option value="parking">🅿 Parking</option>
                    <option value="danger"> Zone Danger</option>
                  </select>
                  <input
                    type="color"
                    value={poiForm.color}
                    onChange={(e) => setPoiForm({ ...poiForm, color: e.target.value })}
                    className="w-full h-9 bg-slate-900 border border-slate-800 rounded-xl p-1 cursor-pointer"
                  />
                </div>
                {!placingPoi ? (
                  <button
                    onClick={() => {
                      if (!poiForm.name.trim()) return showToast('Nom du POI requis.');
                      onStartPlacePoi(poiForm);
                    }}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    Cliquer sur la carte pour placer
                  </button>
                ) : (
                  <button
                    onClick={onCancelPlacePoi}
                    className="w-full py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer "
                  >
                    Annuler placement POI (Cliquez sur carte)
                  </button>
                )}
              </div>

              {pois.map((p) => {
                const iconMap: Record<string, string> = {
                  client: '',
                  depot: '',
                  station: '',
                  parking: '🅿',
                  danger: '',
                };
                return (
                  <div
                    key={p.id}
                    onClick={() => onFocusCoords(p.latitude, p.longitude)}
                    className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between cursor-pointer hover:border-emerald-500/40"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 border border-white/20"
                        style={{ backgroundColor: `${p.color || '#10b981'}33` }}
                      >
                        {iconMap[p.category] || ''}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-100">{p.name}</p>
                        <p className="text-[11px] text-slate-400 uppercase">{p.category}</p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete('/api/v1/fleet-tools/pois', p.id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {zonesSub === 'routes' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2 text-xs">
                <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                  <Route className="w-4 h-4" /> Tracer un Itinéraire Planifié
                </p>
                <input
                  placeholder="Nom (ex: Axe Casa - Rabat)"
                  value={routeForm.name}
                  onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 font-bold">Couleur tracé :</span>
                  <div className="flex items-center gap-1.5">
                    {['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setRouteForm({ ...routeForm, color: col })}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                          routeForm.color === col ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                    <input
                      type="color"
                      value={routeForm.color}
                      onChange={(e) => setRouteForm({ ...routeForm, color: e.target.value })}
                      className="w-7 h-6 bg-slate-900 border border-slate-800 rounded-lg p-0.5 cursor-pointer"
                    />
                  </div>
                </div>
                {!drawingRoute ? (
                  <button
                    onClick={() => {
                      if (!routeForm.name.trim()) return showToast("Nom d'itinéraire requis.");
                      onStartDrawRoute(routeForm.name, routeForm.color);
                    }}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
                  >
                    Tracer les points sur la carte
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-amber-300">
                      Points placés : <strong>{routeWaypointsCount}</strong> (cliquez sur la carte)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={onFinishDrawRoute}
                        disabled={routeWaypointsCount < 2}
                        className="py-2 rounded-xl bg-emerald-600 disabled:opacity-40 text-white font-bold cursor-pointer"
                      >
                        Enregistrer
                      </button>
                      <button
                        onClick={onCancelDrawRoute}
                        className="py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {plannedRoutes.map((rt) => (
                <div
                  key={rt.id}
                  onClick={() => {
                    if (Array.isArray(rt.waypoints) && rt.waypoints[0]) {
                      onFocusCoords(rt.waypoints[0][0], rt.waypoints[0][1]);
                    }
                  }}
                  className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between cursor-pointer hover:border-emerald-500/40"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-100">{rt.name}</p>
                    <p className="text-[11px] text-emerald-400">{rt.distance_km} km • {rt.waypoints?.length || 0} pts</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete('/api/v1/fleet-tools/routes', rt.id);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── 3. ECO-DRIVING SCORECARD (WIALON / SAMSARA PRO) ─────────────── */}
      {tab === 'eco' && (
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs">
            <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Analyse Eco-Driving & Sécurité (7j)
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Score calculé automatiquement selon survitesses, ralenti moteur et alertes.
            </p>
          </div>

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : ecoScores.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-xs">Aucun véhicule à évaluer.</div>
          ) : (
            ecoScores.map((item) => (
              <div
                key={item.vehicleId}
                onClick={() => onSelectVehicleForMap(item.vehicleId)}
                className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2 cursor-pointer hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-100">{item.name}</p>
                    <p className="text-[11px] text-slate-500">{item.licensePlate}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-emerald-400">{item.score}/100</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${
                        item.score >= 80
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : item.score >= 60
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}
                    >
                      {item.grade}
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.score >= 80 ? 'bg-emerald-500' : item.score >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${item.score}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 text-[11px] text-slate-400 pt-1">
                  <span>Survitesses: <strong className="text-slate-200">{item.overspeedEvents}</strong></span>
                  <span>Max: <strong className="text-slate-200">{item.maxSpeed} km/h</strong></span>
                  <span>Alertes: <strong className="text-slate-200">{item.alertsCount}</strong></span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── 4. VEHICLES & OBJECT GROUPS ─────────────────────────────────── */}
      {tab === 'vehicles' && (
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          {/* Quick Group Creator */}
          <form onSubmit={handleCreateGroup} className="p-2.5 bg-slate-950/70 border border-white/[0.06] rounded-2xl space-y-2 text-xs">
            <span className="text-[11px] font-bold text-emerald-400 uppercase flex items-center gap-1.5">
              <FolderTree className="w-3.5 h-3.5" /> Groupes d&apos;Objets ({groups.length})
            </span>
            <div className="flex gap-1.5">
              <input
                placeholder="Nouveau groupe (ex: VIP / Nord)"
                value={grpForm.name}
                onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100"
              />
              <input
                type="color"
                value={grpForm.color}
                onChange={(e) => setGrpForm({ ...grpForm, color: e.target.value })}
                className="w-9 h-8 bg-slate-900 border border-slate-800 rounded-xl p-0.5 cursor-pointer"
              />
              <button type="submit" className="px-3 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                +
              </button>
            </div>
          </form>

          <div className="flex gap-1.5">
            <input
              value={vehSearch}
              onChange={(e) => setVehSearch(e.target.value)}
              placeholder="Rechercher véhicule ou matricule..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
            />
            <button
              onClick={() => setShowForm(!showForm)}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" /> Ajouter
            </button>
          </div>

          {showForm && (
            <form onSubmit={handleCreateVehicle} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <input
                required
                placeholder="Nom du véhicule"
                value={vForm.name}
                onChange={(e) => setVForm({ ...vForm, name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <input
                required
                placeholder="Plaque d'immatriculation"
                value={vForm.license_plate}
                onChange={(e) => setVForm({ ...vForm, license_plate: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={vForm.type}
                  onChange={(e) => setVForm({ ...vForm, type: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                >
                  <option value="car">Voiture</option>
                  <option value="truck">Camion</option>
                  <option value="van">Utilitaire</option>
                  <option value="motorcycle">Moto</option>
                </select>
                <select
                  value={vForm.group_id}
                  onChange={(e) => setVForm({ ...vForm, group_id: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                >
                  <option value="">-- Sans Groupe --</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items
              .filter(
                (v) =>
                  !vehSearch.trim() ||
                  `${v.name || ''} ${v.license_plate || ''} ${v.type || ''}`
                    .toLowerCase()
                    .includes(vehSearch.trim().toLowerCase()),
              )
              .map((v) => (
              <div
                key={v.id}
                onClick={() => onSelectVehicleForMap(v.id)}
                className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2 hover:border-emerald-500/40 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-100 truncate">{v.name}</p>
                      <p className="text-[11px] text-slate-400">{v.license_plate} • {v.type}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {onOpenDashcam && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDashcam(v.id);
                        }}
                        title="Ouvrir Caméra Live JT1078/RTSP"
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        const r = await fetch(`${apiUrl}/api/v1/fleet-intel/vehicle-qr/${v.id}`, {
                          headers: authHeaders(),
                        });
                        if (!r.ok) return showToast('Impossible de générer le QR.');
                        const qr = await r.json();
                        const driverLink = `${window.location.origin}/driver?qr=${encodeURIComponent(qr.qr_token)}`;
                        const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(driverLink)}`;
                        const w = window.open('', '_blank', 'width=420,height=540');
                        if (w) {
                          w.document.write(`
                            <html><head><title>QR Check-in - ${v.name}</title>
                            <style>body{font-family:Arial,sans-serif;text-align:center;padding:24px;color:#0f172a}img{border:8px solid #10b981;border-radius:16px;margin:12px 0}.code{font-family:monospace;font-size:16px;font-weight:bold;background:#f1f5f9;padding:6px 12px;border-radius:8px;display:inline-block}</style>
                            </head><body>
                            <h2>SFTMGPS — QR Check-in Chauffeur</h2>
                            <p><strong>${v.name}</strong> (${v.license_plate || ''})</p>
                            <img src="${qrImg}" width="220" height="220" />
                            <div><span class="code">${qr.qr_token}</span></div>
                            <p style="font-size:12px;color:#475569;margin-top:12px">Scannez ce QR dans la cabine pour prendre le véhicule en charge.</p>
                            <script>setTimeout(()=>window.print(),400);</script>
                            </body></html>
                          `);
                          w.document.close();
                        }
                      }}
                      title="Imprimer QR Check-in Cabine"
                      className="px-1.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-[11px] font-semibold cursor-pointer"
                    >
                      QR
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onTriggerDemoSimulation(v.id);
                      }}
                      title="Simuler déplacement GPS en direct"
                      className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete('/api/v1/vehicles', v.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {groups.length > 0 && (
                  <select
                    value={v.group_id || ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => handleAssignVehicleGroup(v.id, e.target.value)}
                    className="w-full bg-slate-900/80 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-300"
                  >
                    <option value="">Groupe : Non classé</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>Groupe : {g.name}</option>
                    ))}
                  </select>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── 5. GPS DEVICES + LIVE SIMULATOR ─────────────────────────────── */}
      {tab === 'devices' && (() => {
        const onlineCount = items.filter((d) => String(d.status || '').toLowerCase() === 'active' || String(d.status || '').toLowerCase() === 'online').length;
        const offlineCount = Math.max(0, items.length - onlineCount);
        return (
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="p-2 rounded-xl bg-slate-950/80 border border-white/[0.08]">
              <span className="text-[11px] uppercase text-slate-400 font-bold block">Total</span>
              <strong className="text-sm font-semibold text-white font-mono">{items.length}</strong>
            </div>
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
              <span className="text-[11px] uppercase text-emerald-300 font-bold block">Actifs</span>
              <strong className="text-sm font-semibold text-emerald-400 font-mono">{onlineCount}</strong>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/80 border border-white/[0.08]">
              <span className="text-[11px] uppercase text-slate-400 font-bold block">Inactifs</span>
              <strong className="text-sm font-semibold text-amber-300 font-mono">{offlineCount}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onOpenWizard}
              className="py-2 px-2.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nouveau Boîtier
            </button>
            <button
              onClick={() => onTriggerDemoSimulation()}
              className={`py-2 px-2.5 rounded-xl border font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer ${
                simulatingDemo
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-emerald-400'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {simulatingDemo ? 'Arrêter Démo' : 'Démo Live'}
            </button>
          </div>

          {/* Contabo Server + 1-click copy ports */}
          <div className="p-3 rounded-2xl bg-[#111827] border border-white/[0.1] text-[11px] space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" /> Serveur Contabo SFTMGPS
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText('212.56.41.133');
                  setFeedback('IP 212.56.41.133 copiée !');
                }}
                className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-semibold cursor-pointer"
              >
                 212.56.41.133
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[11px] font-mono">
              {[
                { lbl: 'TK103 / Coban', port: '5001' },
                { lbl: 'GT06 / Concox', port: '5002' },
                { lbl: 'Queclink / GV', port: '5004' },
                { lbl: 'Teltonika FMB', port: '5027' },
              ].map((p) => (
                <button
                  key={p.port}
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`212.56.41.133:${p.port}`);
                    setFeedback(`${p.lbl} (212.56.41.133:${p.port}) copié !`);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/[0.06] flex items-center justify-between text-slate-300 cursor-pointer"
                >
                  <span className="truncate">{p.lbl}</span>
                  <strong className="text-emerald-400">:{p.port}</strong>
                </button>
              ))}
            </div>
          </div>

          {items.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-4">Aucun boîtier enregistré. Cliquez sur « Nouveau Boîtier ».</p>
          ) : (
            items.map((d) => {
              const isAct = String(d.status || '').toLowerCase() === 'active' || String(d.status || '').toLowerCase() === 'online';
              return (
                <div key={d.id} className="p-3 bg-slate-950/75 border border-white/[0.08] hover:border-emerald-500/35 rounded-2xl space-y-1.5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isAct ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold font-mono text-slate-100 truncate">{d.imei}</p>
                        <p className="text-[11px] text-slate-400 uppercase flex items-center gap-1.5">
                          <span>{d.model || 'GPS'}</span>
                          <span>•</span>
                          <span className={isAct ? 'text-emerald-400 font-bold' : 'text-amber-300'}>{d.status || 'actif'}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(d.imei);
                          setFeedback(`IMEI ${d.imei} copié !`);
                        }}
                        className="px-1.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                        title="Copier IMEI"
                      >
                        
                      </button>
                      <button
                        onClick={() => handleDelete('/api/v1/gps-devices', d.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Supprimer ce boîtier"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {d.sim_number && (
                    <p className="text-[11px] text-emerald-400 font-mono pl-6">SIM : {d.sim_number}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
        );
      })()}

      {/* ─── 6. SENSORS IO / CAN TELEMETRY ───────────────────────────────── */}
      {tab === 'sensors' && (
        <div className="flex-1 flex flex-col min-h-0">
          {sensorsSub === 'sensors' ? (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Ajouter Capteur Télématique
              </button>

              {showForm && (
                <form onSubmit={handleCreateSensor} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    required
                    value={sensorForm.vehicle_id}
                    onChange={(e) => setSensorForm({ ...sensorForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Nom (ex: Sonde Frigo / Réservoir)"
                    value={sensorForm.name}
                    onChange={(e) => setSensorForm({ ...sensorForm, name: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      placeholder="Param (adc1)"
                      value={sensorForm.io_param}
                      onChange={(e) => setSensorForm({ ...sensorForm, io_param: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100 font-mono"
                    />
                    <input
                      placeholder="Valeur"
                      value={sensorForm.last_value}
                      onChange={(e) => setSensorForm({ ...sensorForm, last_value: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    />
                    <input
                      placeholder="Unité (°C/L)"
                      value={sensorForm.unit}
                      onChange={(e) => setSensorForm({ ...sensorForm, unit: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Enregistrer Capteur
                  </button>
                </form>
              )}

              {sensorsList.map((s) => (
                <div key={s.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    <div>
                      <p className="text-xs font-bold text-slate-100">{s.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {s.vehicle_name || 'Véhicule'} • {s.io_param} = <strong className="text-emerald-400">{s.last_value || '--'} {s.unit}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete('/api/v1/fleet-tools/sensors', s.id)}
                    className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Terminal className="w-4 h-4" /> Envoyer Commande GPRS / SMS
              </button>

              {showForm && (
                <form onSubmit={handleSendHardwareCommand} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    required
                    value={cmdForm.vehicle_id}
                    onChange={(e) => setCmdForm({ ...cmdForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={cmdForm.channel}
                      onChange={(e) => setCmdForm({ ...cmdForm, channel: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="GPRS">Canal GPRS (TCP)</option>
                      <option value="SMS">Canal SMS</option>
                    </select>
                    <select
                      value={cmdForm.command_type}
                      onChange={(e) => {
                        const t = e.target.value;
                        const mapPayload: Record<string, string> = {
                          engine_stop: 'RELAY,1#',
                          engine_resume: 'RELAY,0#',
                          locate_now: 'WHERE#',
                          set_interval: 'TIMER,10,10#',
                          reboot: 'RESET#',
                        };
                        setCmdForm({ ...cmdForm, command_type: t, payload: mapPayload[t] || '' });
                      }}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="engine_stop">Couper Moteur</option>
                      <option value="engine_resume">Rétablir Moteur</option>
                      <option value="locate_now">Position Immédiate</option>
                      <option value="set_interval">Intervalle 10s</option>
                      <option value="reboot">Reboot Traceur</option>
                      <option value="custom">Personnalisée</option>
                    </select>
                  </div>
                  <input
                    required
                    placeholder="Trame brute (ex: RELAY,1#)"
                    value={cmdForm.payload}
                    onChange={(e) => setCmdForm({ ...cmdForm, payload: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono"
                  />
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Transmettre au boîtier
                  </button>
                </form>
              )}

              {commandsList.map((c) => (
                <div key={c.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold text-emerald-400">{c.vehicle_name || 'Véhicule'} • {c.channel}</span>
                    <span className="text-emerald-400 uppercase font-bold">{c.status}</span>
                  </div>
                  <p className="text-xs font-mono text-slate-200">{c.payload}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── 7. DRIVERS ──────────────────────────────────────────────────── */}
      {tab === 'drivers' && (
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Ajouter Chauffeur
          </button>

          {showForm && (
            <form onSubmit={handleCreateDriver} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <input
                placeholder="Nom complet du chauffeur"
                value={dForm.full_name}
                onChange={(e) => setDForm({ ...dForm, full_name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <input
                required
                placeholder="Numéro de permis"
                value={dForm.license_number}
                onChange={(e) => setDForm({ ...dForm, license_number: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Téléphone"
                  value={dForm.phone}
                  onChange={(e) => setDForm({ ...dForm, phone: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <input
                  placeholder="RFID / iButton Hex"
                  value={dForm.rfid_tag}
                  onChange={(e) => setDForm({ ...dForm, rfid_tag: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer Chauffeur & RFID
              </button>
            </form>
          )}

          {items.map((dr) => (
            <div key={dr.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-emerald-400" />
                <div>
                  <p className="text-xs font-bold text-slate-100">
                    {dr.full_name ? `${dr.full_name} • ` : ''}Permis: {dr.license_number}
                  </p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>{dr.phone || 'Sans tél'}</span>
                    {dr.rfid_tag && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono inline-flex items-center gap-1">
                        <KeyRound className="w-2.5 h-2.5" /> {dr.rfid_tag}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleDelete('/api/v1/drivers', dr.id)}
                className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ─── 8. TASKS (DISPATCH) & ASSIGNMENTS ───────────────────────────── */}
      {tab === 'assignments' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-slate-800 grid grid-cols-2 gap-1 bg-slate-950/40 text-[11px] font-bold">
            <button
              onClick={() => setTasksSub('tasks')}
              className={`py-1.5 rounded-lg cursor-pointer ${tasksSub === 'tasks' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Missions & Tâches
            </button>
            <button
              onClick={() => setTasksSub('assignments')}
              className={`py-1.5 rounded-lg cursor-pointer ${tasksSub === 'assignments' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Chauffeurs Affectés
            </button>
          </div>

          {tasksSub === 'tasks' ? (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              {/* KPI Strip */}
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-400/25">
                  <span className="text-amber-300 font-semibold block text-sm">
                    {tasksList.filter((t) => ['pending', 'accepted'].includes(t.status)).length}
                  </span>
                  <span className="text-slate-400">En attente</span>
                </div>
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                  <span className="text-emerald-400 font-semibold block text-sm">
                    {tasksList.filter((t) => ['in_progress', 'en_route', 'arrived'].includes(t.status)).length}
                  </span>
                  <span className="text-slate-400">En cours</span>
                </div>
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                  <span className="text-emerald-300 font-semibold block text-sm">
                    {tasksList.filter((t) => t.status === 'completed').length}
                  </span>
                  <span className="text-slate-400">Livrées</span>
                </div>
              </div>

              <div className="flex gap-1.5">
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4" /> Nouvelle Mission
                </button>
                <div className="flex rounded-xl bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-bold">
                  {[
                    { id: 'all' as const, lbl: 'Toutes' },
                    { id: 'active' as const, lbl: 'Actives' },
                    { id: 'completed' as const, lbl: 'Livrées' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTaskFilter(f.id)}
                      className={`px-2 py-1 rounded-lg cursor-pointer ${
                        taskFilter === f.id ? 'bg-emerald-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      {f.lbl}
                    </button>
                  ))}
                </div>
              </div>

              {showForm && (
                <form onSubmit={handleCreateTask} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <input
                    required
                    placeholder="Titre (ex: Livraison Port Tanger Med)"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={taskForm.vehicle_id}
                      onChange={(e) => setTaskForm({ ...taskForm, vehicle_id: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="">-- Véhicule --</option>
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                      ))}
                    </select>
                    <select
                      value={taskForm.priority}
                      onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="normal">Normale</option>
                      <option value="high">Haute</option>
                      <option value="urgent">Urgente</option>
                    </select>
                  </div>
                  {pois.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const p = pois.find((x) => x.id === e.target.value);
                        if (p) {
                          setTaskForm({
                            ...taskForm,
                            delivery_address: p.name + (p.description ? ` (${p.description})` : ''),
                            delivery_lat: String(p.latitude ?? ''),
                            delivery_lng: String(p.longitude ?? ''),
                          });
                        }
                      }}
                      className="w-full bg-slate-900 border border-emerald-500/30 rounded-xl px-2.5 py-2 text-slate-200"
                    >
                      <option value=""> Remplir destination depuis un POI...</option>
                      {pois.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({Number(p.latitude).toFixed(3)}, {Number(p.longitude).toFixed(3)})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    placeholder="Adresse de départ"
                    value={taskForm.pickup_address}
                    onChange={(e) => setTaskForm({ ...taskForm, pickup_address: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const selV = vehiclesList.find((v) => v.vehicleId === taskForm.vehicle_id);
                        if (typeof navigator !== 'undefined' && navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(
                            async (pos) => {
                              const { latitude, longitude } = pos.coords;
                              let addr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
                              try {
                                const r = await fetch(
                                  `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
                                );
                                if (r.ok) {
                                  const d = await r.json().catch(() => null);
                                  if (d?.display_name) addr = d.display_name;
                                }
                              } catch {}
                              setTaskForm((prev) => ({ ...prev, pickup_address: addr }));
                              showToast('Position actuelle définie !');
                            },
                            () => {
                              if (selV?.latitude && selV?.longitude) {
                                setTaskForm((prev) => ({
                                  ...prev,
                                  pickup_address: `${Number(selV.latitude).toFixed(5)}, ${Number(selV.longitude).toFixed(5)} (${selV.name})`,
                                }));
                                showToast(`Position du véhicule ${selV.name} utilisée !`);
                              } else {
                                showToast('GPS navigateur bloqué — utilisez Pin sur carte.');
                              }
                            },
                            { enableHighAccuracy: true, timeout: 6000 },
                          );
                        }
                      }}
                      className="py-1.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold cursor-pointer"
                    >
                       Votre position actuelle
                    </button>
                    {!pickingMissionPickup ? (
                      <button
                        type="button"
                        onClick={() => onStartPickMissionPickup?.()}
                        className="py-1.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-400 text-[11px] font-bold cursor-pointer"
                      >
                         Pin sur carte
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCancelPickMissionPickup?.()}
                        className="py-1.5 px-2 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer "
                      >
                         Annuler Pin
                      </button>
                    )}
                  </div>
                  <input
                    placeholder="Adresse de livraison"
                    value={taskForm.delivery_address}
                    onChange={(e) => setTaskForm({ ...taskForm, delivery_address: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Lat livraison (ex: 33.57)"
                      value={taskForm.delivery_lat}
                      onChange={(e) => setTaskForm({ ...taskForm, delivery_lat: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100 font-mono text-[11px]"
                    />
                    <input
                      placeholder="Lng livraison (ex: -7.59)"
                      value={taskForm.delivery_lng}
                      onChange={(e) => setTaskForm({ ...taskForm, delivery_lng: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100 font-mono text-[11px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="datetime-local"
                      value={taskForm.due_at}
                      onChange={(e) => setTaskForm({ ...taskForm, due_at: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-1.5 text-slate-200 text-[11px]"
                    />
                    <input
                      placeholder="Client / Tél / Notes"
                      value={taskForm.notes}
                      onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Dispatcher la mission (Temps Réel)
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {tasksList
                .filter((t) =>
                  taskFilter === 'all'
                    ? true
                    : taskFilter === 'completed'
                      ? t.status === 'completed'
                      : t.status !== 'completed',
                )
                .map((t) => {
                  const veh = vehiclesList.find((v) => v.vehicleId === t.vehicle_id);
                  let etaBadge: string | null = null;
                  if (veh?.latitude && veh?.longitude && t.delivery_lat && t.delivery_lng && t.status !== 'completed') {
                    const R = 6371;
                    const dLat = ((t.delivery_lat - veh.latitude) * Math.PI) / 180;
                    const dLon = ((t.delivery_lng - veh.longitude) * Math.PI) / 180;
                    const a =
                      Math.sin(dLat / 2) ** 2 +
                      Math.cos((veh.latitude * Math.PI) / 180) *
                        Math.cos((t.delivery_lat * Math.PI) / 180) *
                        Math.sin(dLon / 2) ** 2;
                    const distKm = Math.round(R * 2 * Math.asin(Math.sqrt(a)) * 1.18 * 10) / 10;
                    const etaMin = Math.max(1, Math.round((distKm / Math.max(35, veh.speed || 45)) * 60));
                    etaBadge = ` ~${etaMin} min • ${distKm} km`;
                  }
                  return (
                    <div key={t.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-100">{t.title}</p>
                          <p className="text-[11px] text-emerald-400">
                            {t.vehicle_name || 'Non assigné'} • Priorité {t.priority}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {t.delivery_lat && t.delivery_lng && (
                            <button
                              type="button"
                              onClick={() => onFocusCoords(Number(t.delivery_lat), Number(t.delivery_lng))}
                              title="Voir destination sur la carte"
                              className="p-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
                            >
                              <MapPin className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete('/api/v1/fleet-tools/tasks', t.id)}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {t.delivery_address && (
                        <p className="text-[11px] text-slate-300"> {t.delivery_address}</p>
                      )}
                      {t.notes && <p className="text-[11px] text-slate-400"> {t.notes}</p>}
                      {etaBadge && (
                        <div className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                          {etaBadge}
                        </div>
                      )}
                      <div className="grid grid-cols-5 gap-1 pt-1">
                        {[
                          { id: 'pending', lbl: 'Attente' },
                          { id: 'accepted', lbl: 'Acceptée' },
                          { id: 'en_route', lbl: 'En route' },
                          { id: 'arrived', lbl: 'Arrivé' },
                          { id: 'completed', lbl: 'Livrée' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            onClick={() => handleTaskStatus(t.id, st.id)}
                            className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              t.status === st.id
                                ? st.id === 'completed'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-600 text-white'
                                : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {st.lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Affecter Chauffeur
              </button>
              {showForm && (
                <form onSubmit={handleCreateAssignment} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    required
                    value={aForm.vehicle_id}
                    onChange={(e) => setAForm({ ...aForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <select
                    required
                    value={aForm.driver_id}
                    onChange={(e) => setAForm({ ...aForm, driver_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Chauffeur --</option>
                    {driversCache.map((d) => (
                      <option key={d.id} value={d.id}>{d.license_number}</option>
                    ))}
                  </select>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Affecter
                  </button>
                </form>
              )}
              {items.map((a) => (
                <div key={a.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-100">
                      {a.vehicles?.name || 'Véhicule'} → {a.drivers?.license_number || 'Chauffeur'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── 9. FUEL REFILLS & TCO EXPENSES (UNIFIED WITH CARBURANT HUB) ─── */}
      {tab === 'fuel' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3 pt-2.5 pb-1 grid grid-cols-2 gap-2 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-400/25">
              <span className="text-slate-400 block">Total Pleins</span>
              <strong className="text-amber-300 text-xs font-semibold">{totalFuelCost.toFixed(0)} MAD</strong>
            </div>
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
              <span className="text-slate-400 block">Autres Frais TCO</span>
              <strong className="text-emerald-400 text-xs font-semibold">{totalExpensesAmount.toFixed(0)} MAD</strong>
            </div>
          </div>
          <div className="p-2.5 border-b border-slate-800 grid grid-cols-2 gap-1 bg-slate-950/40 text-[11px] font-bold">
            <button
              onClick={() => setFinanceSub('fuel')}
              className={`py-1.5 rounded-lg cursor-pointer ${financeSub === 'fuel' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Pleins Carburant
            </button>
            <button
              onClick={() => setFinanceSub('expenses')}
              className={`py-1.5 rounded-lg cursor-pointer ${financeSub === 'expenses' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Dépenses &amp; Frais TCO
            </button>
          </div>

          {financeSub === 'fuel' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Enregistrer Plein Carburant
              </button>
              {showForm && (
                <form onSubmit={handleCreateFuel} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    required
                    value={fForm.vehicle_id}
                    onChange={(e) => setFForm({ ...fForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="number"
                      step="0.1"
                      placeholder="Litres"
                      value={fForm.amount_liters}
                      onChange={(e) => setFForm({ ...fForm, amount_liters: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                    />
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Coût (MAD)"
                      value={fForm.cost}
                      onChange={(e) => setFForm({ ...fForm, cost: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Enregistrer
                  </button>
                </form>
              )}
              {items.map((f) => (
                <div key={f.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Fuel className="w-4 h-4 text-amber-400" />
                    <div>
                      <p className="text-xs font-bold text-slate-100">{f.vehicles?.name || 'Véhicule'} • {f.amount_liters} L</p>
                      <p className="text-[11px] text-slate-400">{f.cost || 0} MAD</p>
                    </div>
                  </div>
                  <button onClick={() => handleDelete('/api/v1/fuel', f.id)} className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {financeSub === 'maintenance' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-4 h-4" /> Planifier Entretien
              </button>
              {showForm && (
                <form onSubmit={handleCreateMaintenance} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    required
                    value={mForm.vehicle_id}
                    onChange={(e) => setMForm({ ...mForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Description (ex: Vidange + Freins)"
                    value={mForm.description}
                    onChange={(e) => setMForm({ ...mForm, description: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={mForm.scheduled_at}
                      onChange={(e) => setMForm({ ...mForm, scheduled_at: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    />
                    <input
                      type="number"
                      placeholder="Coût (MAD)"
                      value={mForm.cost}
                      onChange={(e) => setMForm({ ...mForm, cost: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Enregistrer
                  </button>
                </form>
              )}
              {items.map((m) => (
                <div key={m.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-100">{m.description}</p>
                    <p className="text-[11px] text-slate-400">{m.vehicles?.name || 'Véhicule'} • {m.cost || 0} MAD</p>
                  </div>
                  <button onClick={() => handleDelete('/api/v1/maintenance', m.id)} className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {financeSub === 'expenses' && (
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5"><Wallet className="w-4 h-4 text-emerald-400" /> Total Dépenses</span>
                <strong className="text-sm text-emerald-400 font-semibold">{totalExpensesAmount.toFixed(2)} MAD</strong>
              </div>
              <button
                onClick={() => setShowForm(!showForm)}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Ajouter Dépense (Péage, Assurance...)
              </button>
              {showForm && (
                <form onSubmit={handleCreateExpense} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
                  <select
                    value={expForm.vehicle_id}
                    onChange={(e) => setExpForm({ ...expForm, vehicle_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="">-- Véhicule (Optionnel) --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={expForm.category}
                      onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                    >
                      <option value="toll">Péage Autoroute</option>
                      <option value="insurance">Assurance</option>
                      <option value="tires">Pneumatiques</option>
                      <option value="tax">Taxe / Vignette</option>
                      <option value="repair">Réparation</option>
                      <option value="fine">Amende</option>
                    </select>
                    <input
                      required
                      type="number"
                      step="0.01"
                      placeholder="Montant MAD"
                      value={expForm.amount}
                      onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                    />
                  </div>
                  <input
                    placeholder="Note / Référence facture"
                    value={expForm.description}
                    onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                    Enregistrer
                  </button>
                </form>
              )}
              {expensesList.map((ex) => (
                <div key={ex.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-100 uppercase">{ex.category} • {ex.amount} MAD</p>
                    <p className="text-[11px] text-slate-400">{ex.vehicle_name || 'Flotte'} {ex.description ? `• ${ex.description}` : ''}</p>
                  </div>
                  <button
                    onClick={() => handleDelete('/api/v1/fleet-tools/expenses', ex.id)}
                    className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── 10. LIVE SHARING LINKS (GPSWOX SHARING) ─────────────────────── */}
      {tab === 'sharing' && (
        <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" /> Générer Lien de Suivi Public
          </button>

          {showForm && (
            <form onSubmit={handleCreateShareLink} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <select
                required
                value={shareForm.vehicle_id}
                onChange={(e) => setShareForm({ ...shareForm, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="">-- Véhicule à partager --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                ))}
              </select>
              <input
                placeholder="Titre (ex: Suivi Client #402)"
                value={shareForm.label}
                onChange={(e) => setShareForm({ ...shareForm, label: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <select
                value={shareForm.duration_minutes}
                onChange={(e) => setShareForm({ ...shareForm, duration_minutes: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="60">Valide 1 Heure</option>
                <option value="180">Valide 3 Heures</option>
                <option value="1440">Valide 24 Heures</option>
                <option value="0">Permanent (jusqu&apos;à révocation)</option>
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Créer le lien
              </button>
            </form>
          )}

          {shareLinks.map((s) => {
            const fullUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/share/${s.token}`;
            return (
              <div key={s.id} className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-bold text-slate-100">{s.label}</p>
                    <p className="text-[11px] text-emerald-400">{s.vehicle_name}</p>
                  </div>
                  <button
                    onClick={() => handleDelete('/api/v1/fleet-tools/share-links', s.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(fullUrl);
                      showToast('Lien copié dans le presse-papiers !');
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copier
                  </button>
                  <a
                    href={fullUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> Ouvrir
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── 11. REPORTS (MULTI-FORMAT EXPORT) ───────────────────────────── */}
      {tab === 'reports' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3 text-xs">
            <h4 className="font-bold text-slate-100 flex items-center gap-2">
              <FileBarChart2 className="w-4 h-4 text-emerald-400" /> Centre de Rapports SFTMGPS
            </h4>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
            >
              <option value="vehicles">Inventaire Flotte & Véhicules</option>
              <option value="eco">Scorecard Eco-Driving & Sécurité</option>
              <option value="alerts">Journal des Alertes & Événements</option>
              <option value="fuel">Consommation Carburant</option>
              <option value="maintenance">Historique Maintenance</option>
              <option value="expenses">Dépenses & Coût Total (TCO)</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleExportReport('csv')}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV / Excel
              </button>
              <button
                onClick={() => handleExportReport('json')}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimer / Sauvegarder PDF
            </button>
          </div>
        </div>
      )}

      {/* ─── 12. SETTINGS (SETUP GPSWOX / CONTABO PERSISTENCE) ───────────── */}
      {tab === 'settings' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : tenantSettings ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch(`${apiUrl}/api/v1/tenants/settings`, {
                  method: 'PUT',
                  headers: authHeaders(),
                  body: JSON.stringify(tenantSettings.settings || {}),
                });
                if (res.ok) {
                  setTenantSettings(await res.json());
                  showToast('Paramètres sauvegardés sur Contabo !');
                }
              }}
              className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3"
            >
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Settings className="w-4 h-4" /> Configuration SFTMGPS
              </div>
              <div>
                <span className="text-slate-500 text-[11px] uppercase">Société</span>
                <p className="text-sm font-bold text-slate-100">{tenantSettings.name}</p>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] uppercase">Sous-domaine & Serveur</span>
                <p className="font-mono text-emerald-400">{tenantSettings.subdomain} • Contabo PostgreSQL</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Unité vitesse</label>
                  <select
                    value={tenantSettings.settings?.speed_unit || 'kmh'}
                    onChange={(e) =>
                      setTenantSettings({
                        ...tenantSettings,
                        settings: { ...(tenantSettings.settings || {}), speed_unit: e.target.value },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="kmh">km/h (Métrique)</option>
                    <option value="mph">mph (Impérial)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Limite vitesse (km/h)</label>
                  <input
                    type="number"
                    value={tenantSettings.settings?.default_speed_limit || '120'}
                    onChange={(e) =>
                      setTenantSettings({
                        ...tenantSettings,
                        settings: { ...(tenantSettings.settings || {}), default_speed_limit: e.target.value },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Webhook Alertes (Telegram / Discord / HTTP)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={tenantSettings.settings?.webhook_url || ''}
                  onChange={(e) =>
                    setTenantSettings({
                      ...tenantSettings,
                      settings: { ...(tenantSettings.settings || {}), webhook_url: e.target.value },
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
              >
                Enregistrer les paramètres
              </button>
            </form>
          ) : null}
        </div>
      )}

      {/* ─── 13. DRIVER LIVE CHAT ────────────────────────────────────────── */}
      {tab === 'chat' && (
        <div className="flex-1 flex flex-col min-h-0 p-3 space-y-2.5 text-xs">
          <select
            value={chatForm.vehicle_id}
            onChange={(e) => setChatForm({ ...chatForm, vehicle_id: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-slate-100"
          >
            <option value="">Canal Global (Toute la flotte)</option>
            {vehiclesList.map((v) => (
              <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1">
            {['Ralentissez SVP', 'Confirmez livraison', 'Pause autorisée', 'Appel Dispatch'].map((preset) => (
              <button
                key={preset}
                onClick={() => handleSendChat(preset)}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-emerald-500/20 border border-white/[0.06] text-[11px] text-slate-300 hover:text-emerald-300 cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 py-1">
            {chatList.length === 0 ? (
              <p className="text-center text-slate-500 py-8">Aucun message échangé.</p>
            ) : (
              chatList.map((m) => {
                const isDriver = m.sender_role === 'driver';
                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-2xl border space-y-0.5 max-w-[90%] ${
                      isDriver
                        ? 'mr-auto bg-emerald-500/12 border-emerald-500/30'
                        : 'ml-auto bg-emerald-500/12 border-emerald-500/30'
                    }`}
                  >
                    <div className="flex justify-between gap-2 text-[11px] font-bold">
                      <span className={isDriver ? 'text-emerald-400' : 'text-emerald-300'}>
                        {isDriver ? ` ${m.vehicle_name || 'Chauffeur'}` : ` Dispatch • ${m.vehicle_name || 'Flotte'}`}
                      </span>
                      <span className="text-slate-400">
                        {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-100">{m.message}</p>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="flex gap-1.5 pt-1"
          >
            <input
              value={chatForm.message}
              onChange={(e) => setChatForm({ ...chatForm, message: e.target.value })}
              placeholder="Écrire au chauffeur..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
            />
            <button type="submit" className="px-3 rounded-xl bg-emerald-600 text-white cursor-pointer">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* ─── 14. CAMÉRA LIVE JT1078/RTSP & MEDIA HD ARCHIVE ──────────────── */}
      {tab === 'media' && (() => {
        const targetVehId = mediaVehicleId || vehiclesList[0]?.vehicleId || '';
        const targetVeh = vehiclesList.find((v) => v.vehicleId === targetVehId);
        const filteredMedia = mediaList.filter((snap) => {
          const matchCh = mediaChannelFilter === 'all' ? true : snap.camera_channel === mediaChannelFilter;
          const q = mediaSearch.trim().toLowerCase();
          const matchQ =
            !q ||
            String(snap.vehicle_name || '').toLowerCase().includes(q) ||
            String(snap.notes || '').toLowerCase().includes(q);
          return matchCh && matchQ;
        });

        return (
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {/* Live Stream Launcher Card */}
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase text-emerald-400 flex items-center gap-1.5">
                  <Camera className="w-4 h-4" /> Studio Vidéo Live (JT1078 / RTSP)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-semibold">
                  4 Canaux • Quad
                </span>
              </div>

              <select
                value={targetVehId}
                onChange={(e) => setMediaVehicleId(e.target.value)}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-2 text-slate-100"
              >
                {vehiclesList.length === 0 && <option value="">Aucun véhicule</option>}
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>
                    {v.name} ({Math.round(v.speed || 0)} km/h)
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-1.5">
                {onOpenDashcam && (
                  <button
                    type="button"
                    onClick={() => onOpenDashcam(targetVehId)}
                    className="py-2 rounded-xl bg-emerald-600 text-slate-950 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" /> Lecteur Live
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!targetVehId) return;
                    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/media`, {
                      method: 'POST',
                      headers: authHeaders(),
                      body: JSON.stringify({
                        vehicle_id: targetVehId,
                        camera_channel: mediaChannelFilter === 'cabin_ai' ? 'cabin_ai' : 'road_cam',
                        event_type: 'hd_snapshot',
                        speed: targetVeh?.speed || 0,
                        latitude: targetVeh?.latitude || 33.5731,
                        longitude: targetVeh?.longitude || -7.5898,
                        notes: `Capture HD (${targetVeh?.name || 'Cam'}) • ${Math.round(targetVeh?.speed || 0)} km/h`,
                      }),
                    });
                    if (r.ok) {
                      showToast('Capture HD enregistrée !');
                      loadTabData();
                    }
                  }}
                  className="py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-emerald-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Capture HD
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="space-y-1.5">
              <input
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
                placeholder=" Filtrer captures par véhicule ou note..."
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
                {[
                  { id: 'all' as const, lbl: `Toutes (${mediaList.length})` },
                  { id: 'road_cam' as const, lbl: ' Route HD' },
                  { id: 'cabin_ai' as const, lbl: ' Cabine IA' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMediaChannelFilter(f.id)}
                    className={`py-1 rounded-lg cursor-pointer ${
                      mediaChannelFilter === f.id ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    {f.lbl}
                  </button>
                ))}
              </div>
            </div>

            {filteredMedia.length === 0 ? (
              <p className="text-center text-slate-500 py-8">Aucune capture Dashcam archivée.</p>
            ) : (
              filteredMedia.map((snap) => (
                <div
                  key={snap.id}
                  onClick={() => snap.latitude && snap.longitude && onFocusCoords(snap.latitude, snap.longitude)}
                  className="p-3 rounded-2xl bg-slate-950/75 border border-white/[0.08] space-y-1.5 cursor-pointer hover:border-emerald-500/40"
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-emerald-400">{snap.vehicle_name || 'Véhicule'}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[11px] font-bold text-slate-300">
                        {snap.camera_channel === 'cabin_ai' ? 'Cabine IA' : 'Route HD'}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete('/api/v1/fleet-tools/media', snap.id);
                      }}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200">{snap.notes}</p>
                  <div className="flex justify-between items-center text-[11px] text-slate-400 font-mono">
                    <span>{new Date(snap.created_at).toLocaleString('fr-FR')}</span>
                    {snap.latitude && (
                      <span className="text-emerald-300">
                         {Number(snap.latitude).toFixed(3)}, {Number(snap.longitude).toFixed(3)}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })()}
    </div>
  );
}
