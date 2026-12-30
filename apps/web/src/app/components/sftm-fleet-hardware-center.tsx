'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Truck,
  Cpu,
  Radio,
  Gauge,
  RefreshCw,
  X,
  Plus,
  Trash2,
  Copy,
  Search,
} from 'lucide-react';

export type FleetHardwareTab = 'vehicles' | 'devices' | 'activation' | 'sensors';

interface SftmFleetHardwareCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: FleetHardwareTab;
  onClose: () => void;
}

const MOROCCO_APNS = [
  { id: 'iam', label: 'Maroc Telecom (IAM)', apn: 'www.iamgprs1.ma' },
  { id: 'orange', label: 'Orange Maroc', apn: 'internet1.meditel.ma' },
  { id: 'inwi', label: 'Inwi', apn: 'www.inwi.ma' },
];

const SMS_BRANDS = [
  {
    id: 'teltonika',
    label: 'Teltonika (FMB920 / FMB120 / FMC130)',
    port: 6001,
    build: (ip: string, port: number, apn: string) =>
      `  setparam 2001:${apn};2004:${ip};2005:${port};2006:0`,
  },
  {
    id: 'coban',
    label: 'Coban / TK103 / GPS303',
    port: 5001,
    build: (ip: string, port: number, apn: string) =>
      `begin123456\napn123456 ${apn}\nadminip123456 ${ip} ${port}\ngprs123456\nfix020s***n123456`,
  },
  {
    id: 'concox',
    label: 'Concox / GT06 / Jimi / WanWay',
    port: 6002,
    build: (ip: string, port: number, apn: string) =>
      `APN,${apn}#\nSERVER,0,${ip},${port},0#\nTIMER,20#`,
  },
  {
    id: 'sinotrack',
    label: 'SinoTrack ST-901 / ST-906',
    port: 6003,
    build: (ip: string, port: number, apn: string) =>
      `8030000 ${apn}\n8040000 ${ip} ${port}\n8050000 20`,
  },
];

const SENSOR_TYPES = [
  { id: 'fuel', label: 'Sonde carburant (CAN / Analog)' },
  { id: 'temperature', label: 'Sonde température (BLE / 1-Wire)' },
  { id: 'ignition', label: 'Contact moteur (ACC)' },
  { id: 'door', label: 'Ouverture porte cargo' },
  { id: 'pto', label: 'Prise de force (PTO)' },
  { id: 'battery', label: 'Tension batterie' },
];

export function SftmFleetHardwareCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'vehicles',
  onClose,
}: SftmFleetHardwareCenterProps) {
  const [activeTab, setActiveTab] = useState<FleetHardwareTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Vehicles
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [vehForm, setVehForm] = useState({
    name: '',
    license_plate: '',
    brand: '',
    model: '',
    year: '2024',
  });

  // 2. GPS Devices
  const [devices, setDevices] = useState<any[]>([]);
  const [devForm, setDevForm] = useState({
    imei: '',
    protocol: 'teltonika',
    vehicle_id: '',
    sim_number: '',
  });

  // 3. Activation & 268 Protocols
  const [serverIp, setServerIp] = useState('212.56.41.133');
  const [protocols, setProtocols] = useState<any[]>([]);
  const [protoSearch, setProtoSearch] = useState('');
  const [smsBrand, setSmsBrand] = useState(SMS_BRANDS[0].id);
  const [smsApn, setSmsApn] = useState(MOROCCO_APNS[0].apn);

  // 4. Sensors
  const [sensors, setSensors] = useState<any[]>([]);
  const [sensorForm, setSensorForm] = useState({
    vehicle_id: '',
    name: '',
    type: 'fuel',
    io_key: 'fuel_level',
    unit: 'L',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3400);
  };

  const authHeaders = useCallback(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  }, []);

  const vehicleName = useCallback(
    (id?: string | null) => {
      if (!id) return 'Non assigné';
      const v = vehicles.find((x) => x.id === id) || vehiclesList.find((x) => x.vehicleId === id);
      return v ? v.name : id.slice(0, 8);
    },
    [vehicles, vehiclesList],
  );

  useEffect(() => {
    if (vehiclesList.length > 0) {
      const firstId = vehiclesList[0].vehicleId;
      setDevForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setSensorForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadVehicles = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/vehicles`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setVehicles(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadDevices = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/gps-devices`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setDevices(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadProtocols = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/telemetry/protocol-ports`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      if (d?.serverIp) setServerIp(d.serverIp);
      setProtocols(Array.isArray(d?.protocols) ? d.protocols : []);
    }
  }, [apiUrl, authHeaders]);

  const loadSensors = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/sensors`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setSensors(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadVehicles(), loadDevices(), loadProtocols(), loadSensors()]);
    } finally {
      setLoading(false);
    }
  }, [loadVehicles, loadDevices, loadProtocols, loadSensors]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const createVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehForm.name.trim()) return showToast('Nom du véhicule requis.');
    const r = await fetch(`${apiUrl}/api/v1/vehicles`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: vehForm.name.trim(),
        license_plate: vehForm.license_plate.trim() || undefined,
        brand: vehForm.brand.trim() || undefined,
        model: vehForm.model.trim() || undefined,
        year: Number(vehForm.year) || undefined,
      }),
    });
    if (r.ok) {
      showToast('Véhicule ajouté au parc.');
      setVehForm({ name: '', license_plate: '', brand: '', model: '', year: '2024' });
      await loadVehicles();
    } else {
      showToast('Erreur lors de l’ajout du véhicule.');
    }
  };

  const deleteVehicle = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/vehicles/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      showToast('Véhicule supprimé.');
      await loadVehicles();
    }
  };

  const createDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devForm.imei.trim()) return showToast('IMEI du boîtier requis.');
    const r = await fetch(`${apiUrl}/api/v1/gps-devices`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        imei: devForm.imei.trim(),
        protocol: devForm.protocol,
        vehicle_id: devForm.vehicle_id || null,
        sim_number: devForm.sim_number.trim() || null,
      }),
    });
    if (r.ok) {
      showToast('Boîtier GPS enregistré et lié.');
      setDevForm((f) => ({ ...f, imei: '', sim_number: '' }));
      await loadDevices();
    } else {
      const err = await r.json().catch(() => ({}));
      showToast(err?.message || 'Erreur lors de l’ajout du boîtier.');
    }
  };

  const deleteDevice = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/gps-devices/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      showToast('Boîtier supprimé.');
      await loadDevices();
    }
  };

  const createSensor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sensorForm.vehicle_id || !sensorForm.name.trim()) return showToast('Véhicule et nom de capteur requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/sensors`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: sensorForm.vehicle_id,
        name: sensorForm.name.trim(),
        type: sensorForm.type,
        io_key: sensorForm.io_key.trim() || sensorForm.type,
        unit: sensorForm.unit.trim() || '',
      }),
    });
    if (r.ok) {
      showToast('Capteur configuré.');
      setSensorForm((f) => ({ ...f, name: '' }));
      await loadSensors();
    } else {
      showToast('Erreur lors de la création du capteur.');
    }
  };

  const deleteSensor = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/sensors/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      showToast('Capteur supprimé.');
      await loadSensors();
    }
  };

  const activeSmsTemplate = SMS_BRANDS.find((b) => b.id === smsBrand) || SMS_BRANDS[0];
  const smsText = activeSmsTemplate.build(serverIp, activeSmsTemplate.port, smsApn);
  const filteredProtocols = protocols
    .filter((p) => !protoSearch.trim() || `${p.protocol} ${p.displayName} ${p.port}`.toLowerCase().includes(protoSearch.toLowerCase()))
    .slice(0, 80);

  const navItems: { id: FleetHardwareTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'vehicles', label: 'Véhicules', desc: 'Fiches parc & immatriculations', icon: Truck, badge: vehicles.length || undefined },
    { id: 'devices', label: 'Boîtiers GPS', desc: 'IMEI, cartes SIM & protocoles', icon: Cpu, badge: devices.length || undefined },
    { id: 'activation', label: 'Activation & Ports', desc: 'SMS Maroc + 268 protocoles', icon: Radio, badge: protocols.length || undefined },
    { id: 'sensors', label: 'Capteurs I/O', desc: 'Sondes carburant, °C, portes', icon: Gauge, badge: sensors.length || undefined },
  ];

  return (
    <div className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-[1380px] h-[90vh] bg-[#0b111b] border border-white/[0.08] rounded-2xl shadow-2xl flex overflow-hidden text-slate-100">
        {/* ─── LEFT RAIL ────────────────────────────────────────────────── */}
        <aside className="w-[232px] shrink-0 bg-[#080d15] border-r border-white/[0.07] flex flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Parc & Matériel</h2>
                  <p className="text-[11px] text-slate-400">Véhicules, boîtiers & SMS</p>
                </div>
              </div>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-emerald-500/12 text-white border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-medium truncate">{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-slate-200 text-[10px] font-semibold tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2 text-[12px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Serveur GPS</span>
              <span className="font-mono text-[11px] text-emerald-400">{serverIp}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Protocoles actifs</span>
              <span className="font-semibold text-white tabular-nums">{protocols.length + 23}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Boîtiers liés</span>
              <span className="font-semibold text-slate-100 tabular-nums">{devices.length}</span>
            </div>
          </div>
        </aside>

        {/* ─── MAIN WORKSPACE ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 px-6 border-b border-white/[0.07] flex items-center justify-between bg-[#0b111b]">
            <h1 className="text-[15px] font-semibold text-white">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
            <div className="flex items-center gap-2">
              {toast && (
                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[12px] font-medium">
                  {toast}
                </span>
              )}
              <button
                onClick={refreshAll}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[12px] font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Actualiser
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] cursor-pointer"
                title="Fermer (Échap)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* ── TAB 1: VÉHICULES ──────────────────────────────────────── */}
            {activeTab === 'vehicles' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Flotte enregistrée ({vehicles.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Nom</th>
                          <th className="px-4 py-2.5 font-medium">Matricule</th>
                          <th className="px-4 py-2.5 font-medium">Marque / Modèle</th>
                          <th className="px-4 py-2.5 font-medium">Statut</th>
                          <th className="px-4 py-2.5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {vehicles.map((v) => (
                          <tr key={v.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3 font-medium text-white">{v.name}</td>
                            <td className="px-4 py-3 font-mono text-slate-300">{v.license_plate || '—'}</td>
                            <td className="px-4 py-3 text-slate-300">
                              {[v.brand, v.model, v.year].filter(Boolean).join(' ') || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                                {v.status || 'active'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => deleteVehicle(v.id)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form onSubmit={createVehicle} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Ajouter un véhicule</h3>
                  <Field label="Nom / Code interne">
                    <input value={vehForm.name} onChange={(e) => setVehForm({ ...vehForm, name: e.target.value })} placeholder="Ex: Camion Frigo 04" className="sftm-input" />
                  </Field>
                  <Field label="Immatriculation">
                    <input value={vehForm.license_plate} onChange={(e) => setVehForm({ ...vehForm, license_plate: e.target.value })} placeholder="12345-A-6" className="sftm-input" />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Marque">
                      <input value={vehForm.brand} onChange={(e) => setVehForm({ ...vehForm, brand: e.target.value })} placeholder="Isuzu / Renault" className="sftm-input" />
                    </Field>
                    <Field label="Modèle">
                      <input value={vehForm.model} onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })} placeholder="NPR / Master" className="sftm-input" />
                    </Field>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Enregistrer le véhicule
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 2: BOÎTIERS GPS ───────────────────────────────────── */}
            {activeTab === 'devices' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Boîtiers GPS actifs ({devices.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">IMEI</th>
                          <th className="px-4 py-2.5 font-medium">Protocole</th>
                          <th className="px-4 py-2.5 font-medium">Véhicule lié</th>
                          <th className="px-4 py-2.5 font-medium">Carte SIM</th>
                          <th className="px-4 py-2.5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {devices.map((d) => (
                          <tr key={d.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3 font-mono font-medium text-white">{d.imei}</td>
                            <td className="px-4 py-3 text-emerald-300">{d.protocol || 'teltonika'}</td>
                            <td className="px-4 py-3 text-slate-200">{vehicleName(d.vehicle_id)}</td>
                            <td className="px-4 py-3 text-slate-400 font-mono">{d.sim_number || '—'}</td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => deleteDevice(d.id)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form onSubmit={createDevice} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Associer un boîtier GPS</h3>
                  <Field label="Numéro IMEI (15 chiffres)">
                    <input value={devForm.imei} onChange={(e) => setDevForm({ ...devForm, imei: e.target.value })} placeholder="35209308..." className="sftm-input font-mono" />
                  </Field>
                  <Field label="Protocole matériel">
                    <input value={devForm.protocol} onChange={(e) => setDevForm({ ...devForm, protocol: e.target.value })} placeholder="teltonika, tk103, gt06, h02..." className="sftm-input" />
                  </Field>
                  <Field label="Véhicule">
                    <select value={devForm.vehicle_id} onChange={(e) => setDevForm({ ...devForm, vehicle_id: e.target.value })} className="sftm-input">
                      <option value="" className="bg-[#0f1724]">Non assigné</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id} className="bg-[#0f1724]">{v.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Numéro SIM M2M (optionnel)">
                    <input value={devForm.sim_number} onChange={(e) => setDevForm({ ...devForm, sim_number: e.target.value })} placeholder="+212 6..." className="sftm-input" />
                  </Field>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Activer le boîtier
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 3: ACTIVATION SMS & 268 PROTOCOLES ────────────────── */}
            {activeTab === 'activation' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-white">
                      Annuaire des 268 protocoles dédiés (IP : {serverIp})
                    </h3>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={protoSearch}
                        onChange={(e) => setProtoSearch(e.target.value)}
                        placeholder="Rechercher Teltonika, Ruptela, 7050..."
                        className="pl-8 pr-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[12px] text-white outline-none"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-[58vh]">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-[#0f1724] text-slate-400 text-[11.5px] border-b border-white/[0.06] sticky top-0">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Protocole / Constructeur</th>
                          <th className="px-4 py-2.5 font-medium text-right">Port TCP/UDP</th>
                          <th className="px-4 py-2.5 font-medium text-right">Copier</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {filteredProtocols.map((p) => (
                          <tr key={p.protocol} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-2.5">
                              <span className="font-medium text-white">{p.displayName || p.protocol}</span>
                              <span className="ml-2 text-[11px] font-mono text-slate-500">{p.protocol}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-emerald-300 tabular-nums">
                              {p.port}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                onClick={() => {
                                  navigator.clipboard?.writeText(`${serverIp}:${p.port}`);
                                  showToast(`Copié : ${serverIp}:${p.port}`);
                                }}
                                className="px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                IP:Port
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-5 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Générateur de commandes SMS (Maroc)</h3>
                  <Field label="Marque du boîtier">
                    <select value={smsBrand} onChange={(e) => setSmsBrand(e.target.value)} className="sftm-input">
                      {SMS_BRANDS.map((b) => (
                        <option key={b.id} value={b.id} className="bg-[#0f1724]">{b.label} (Port {b.port})</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Opérateur SIM (APN)">
                    <select value={smsApn} onChange={(e) => setSmsApn(e.target.value)} className="sftm-input">
                      {MOROCCO_APNS.map((a) => (
                        <option key={a.id} value={a.apn} className="bg-[#0f1724]">{a.label} — {a.apn}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Commandes SMS prêtes à envoyer">
                    <pre className="p-3 rounded-lg bg-[#080d15] border border-white/[0.08] font-mono text-[12px] text-emerald-300 whitespace-pre-wrap select-all">
                      {smsText}
                    </pre>
                  </Field>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(smsText);
                      showToast('Commandes SMS copiées.');
                    }}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    Copier les commandes SMS
                  </button>
                </div>
              </div>
            )}

            {/* ── TAB 4: CAPTEURS I/O ───────────────────────────────────── */}
            {activeTab === 'sensors' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Capteurs & entrées télémétriques ({sensors.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Capteur</th>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Clé I/O</th>
                          <th className="px-4 py-2.5 font-medium">Unité</th>
                          <th className="px-4 py-2.5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {sensors.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                              Aucun capteur personnalisé configuré. Ajoutez une sonde carburant ou température à droite.
                            </td>
                          </tr>
                        ) : (
                          sensors.map((s) => (
                            <tr key={s.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-medium text-white">{s.name}</td>
                              <td className="px-4 py-3 text-slate-300">{vehicleName(s.vehicle_id)}</td>
                              <td className="px-4 py-3 font-mono text-emerald-300">{s.io_key || s.type}</td>
                              <td className="px-4 py-3 text-slate-400">{s.unit || '—'}</td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => deleteSensor(s.id)}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form onSubmit={createSensor} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Configurer un capteur</h3>
                  <Field label="Véhicule">
                    <select value={sensorForm.vehicle_id} onChange={(e) => setSensorForm({ ...sensorForm, vehicle_id: e.target.value })} className="sftm-input">
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">{v.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Nom du capteur">
                    <input value={sensorForm.name} onChange={(e) => setSensorForm({ ...sensorForm, name: e.target.value })} placeholder="Ex: Sonde Frigo Arrière" className="sftm-input" />
                  </Field>
                  <Field label="Type de mesure">
                    <select value={sensorForm.type} onChange={(e) => setSensorForm({ ...sensorForm, type: e.target.value })} className="sftm-input">
                      {SENSOR_TYPES.map((t) => (
                        <option key={t.id} value={t.id} className="bg-[#0f1724]">{t.label}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Attribut I/O">
                      <input value={sensorForm.io_key} onChange={(e) => setSensorForm({ ...sensorForm, io_key: e.target.value })} placeholder="temp1 / io_89" className="sftm-input font-mono" />
                    </Field>
                    <Field label="Unité">
                      <input value={sensorForm.unit} onChange={(e) => setSensorForm({ ...sensorForm, unit: e.target.value })} placeholder="°C, L, V" className="sftm-input" />
                    </Field>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter le capteur
                  </button>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>

      <style jsx>{`
        .sftm-input {
          width: 100%;
          background: rgba(255, 255, 255, 0.035);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 0.5rem;
          padding: 0.5rem 0.7rem;
          font-size: 12.5px;
          color: #f1f5f9;
          outline: none;
        }
        .sftm-input:focus {
          border-color: rgba(16, 185, 129, 0.55);
        }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11.5px] text-slate-400 font-medium">{label}</span>
      {children}
    </label>
  );
}
