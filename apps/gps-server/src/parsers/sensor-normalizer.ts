/**
 * Hardware Multi-Sensor Normalizer for SFTMGPS (22 GPS Protocols).
 * Standardizes CANBUS/J1939, OBD-II, Cold-Chain 1-Wire/BLE Temp, Fuel LLS/Ultrasonic,
 * Driver RFID/iButton, Digital Inputs (Door/PTO/AC), and Anti-Tamper Alarms into a unified attributes object.
 */
export interface NormalizedHardwareSensors {
  protocol: string;
  fuel_liters?: number;
  fuel_pct?: number;
  fuel_adc_mv?: number;
  temp1_c?: number;
  temp2_c?: number;
  humidity_pct?: number;
  obd_rpm?: number;
  obd_coolant_c?: number;
  obd_engine_load_pct?: number;
  obd_dtc_codes?: string[];
  odometer_km?: number;
  battery_pct?: number;
  ext_voltage_v?: number;
  gsm_signal?: number;
  satellites?: number;
  driver_rfid?: string;
  door_open?: boolean;
  pto_active?: boolean;
  ac_on?: boolean;
  jamming_detected?: boolean;
  power_cut?: boolean;
  towing_alarm?: boolean;
  sos_alarm?: boolean;
  harsh_braking?: boolean;
  harsh_accel?: boolean;
  adas_event?: string;
  [key: string]: any;
}

export function normalizeSensors(
  protocol: string,
  raw: Record<string, any> = {},
): NormalizedHardwareSensors {
  const out: NormalizedHardwareSensors = { protocol, ...raw };

  // Normalize numeric sensor aliases across Traccar / Wialon / CANBUS devices
  const num = (v: any): number | undefined => {
    const n = Number(v);
    return v !== undefined && v !== null && v !== '' && Number.isFinite(n) ? n : undefined;
  };

  if (out.fuel_liters === undefined) {
    out.fuel_liters = num(raw.fuel ?? raw.lls1 ?? raw.can_fuel_l ?? raw.fuel_level);
  }
  if (out.fuel_pct === undefined) {
    out.fuel_pct = num(raw.fuel_percent ?? raw.can_fuel_pct);
  }
  if (out.temp1_c === undefined) {
    out.temp1_c = num(raw.temp1 ?? raw.temp ?? raw.temperature ?? raw.ble_temp1);
  }
  if (out.temp2_c === undefined) {
    out.temp2_c = num(raw.temp2 ?? raw.ble_temp2);
  }
  if (out.humidity_pct === undefined) {
    out.humidity_pct = num(raw.humidity ?? raw.ble_hum1);
  }
  if (out.obd_rpm === undefined) {
    out.obd_rpm = num(raw.rpm ?? raw.engine_rpm ?? raw.can_rpm);
  }
  if (out.obd_coolant_c === undefined) {
    out.obd_coolant_c = num(raw.coolant ?? raw.coolant_temp ?? raw.engine_temp);
  }
  if (out.ext_voltage_v === undefined) {
    const mv = num(raw.ext_mv ?? raw.pwr_mv);
    out.ext_voltage_v = mv !== undefined ? Number((mv / 1000).toFixed(2)) : num(raw.ext_v ?? raw.pwr_volt);
  }
  if (out.battery_pct === undefined) {
    out.battery_pct = num(raw.bat_pct ?? raw.battery ?? raw.bat);
  }
  if (out.driver_rfid === undefined && (raw.ibutton || raw.rfid || raw.driver_id)) {
    out.driver_rfid = String(raw.ibutton || raw.rfid || raw.driver_id);
  }

  // Strip undefined keys for compact Redis/JSONB storage
  for (const k of Object.keys(out)) {
    if (out[k] === undefined) delete out[k];
  }
  return out;
}
