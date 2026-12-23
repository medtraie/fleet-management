export type TraceurIconType =
  | 'sedan'
  | 'suv'
  | 'hatchback'
  | 'cabriolet'
  | 'van'
  | 'pickup'
  | 'box_truck'
  | 'semi_truck';

export interface TraceurProfile {
  iconType: TraceurIconType;
  color: string;
  size: number;
  colorByStatus: boolean;
  showPulse: boolean;
  rotateHeading: boolean;
  smoothMove: boolean;
  deadbandMeters?: number;
  curvePrecision?: 'direct' | 'balanced' | 'ultra';
}

export const DEFAULT_TRACEUR_PROFILE: TraceurProfile = {
  iconType: 'sedan',
  color: '#f8fafc',
  size: 28,
  colorByStatus: false,
  showPulse: true,
  rotateHeading: true,
  smoothMove: true,
  deadbandMeters: 8,
  curvePrecision: 'balanced',
};

export const TRACEUR_ICON_CATALOG: { id: TraceurIconType; label: string; category: string }[] = [
  { id: 'sedan', label: 'Berline', category: 'Voiture' },
  { id: 'suv', label: 'SUV / 4x4', category: 'Voiture' },
  { id: 'hatchback', label: 'Citadine', category: 'Voiture' },
  { id: 'cabriolet', label: 'Cabriolet', category: 'Sport' },
  { id: 'van', label: 'Fourgon / Van', category: 'Utilitaire' },
  { id: 'pickup', label: 'Pick-up', category: 'Utilitaire' },
  { id: 'box_truck', label: 'Camion Porteur', category: 'Poids Lourd' },
  { id: 'semi_truck', label: 'Semi-Remorque', category: 'Poids Lourd' },
];

export const TRACEUR_COLORS: { name: string; hex: string }[] = [
  { name: 'Blanc Nacré', hex: '#f8fafc' },
  { name: 'Rouge Rubis', hex: '#b91c1c' },
  { name: 'Bleu Cobalt', hex: '#2563eb' },
  { name: 'Bleu Ciel', hex: '#38bdf8' },
  { name: 'Jaune Or', hex: '#eab308' },
  { name: 'Vert Olive', hex: '#65a30d' },
  { name: 'Turquoise', hex: '#14b8a6' },
  { name: 'Beige Champagne', hex: '#d6cfc2' },
  { name: 'Orange Cuivre', hex: '#ea580c' },
  { name: 'Noir Carbone', hex: '#1e293b' },
];

function shadeHex(hex: string, pct: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(2.55 * pct)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(2.55 * pct)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(2.55 * pct)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Generates crisp, lightweight top-down 3D-shaded SVG vehicle icons
 * matching the attached vehicle sheets (pointing North / 0 deg).
 */
export function renderTopDownVehicleSvg(
  iconType: TraceurIconType,
  bodyColor = '#f8fafc',
  pxSize = 40,
  ignition = true,
): string {
  const base = bodyColor || '#f8fafc';
  const dark = shadeHex(base, -22);
  const light = shadeHex(base, 14);
  const gid = `g${Math.random().toString(36).slice(2, 7)}`;
  const headlights = ignition
    ? `<ellipse cx="22" cy="8" rx="3" ry="1.8" fill="#fef08a" opacity="0.95"/><ellipse cx="42" cy="8" rx="3" ry="1.8" fill="#fef08a" opacity="0.95"/>`
    : '';

  if (iconType === 'semi_truck') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.45)}" viewBox="0 0 64 96" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <!-- Wheels -->
      <rect x="11" y="14" width="4" height="9" rx="1.5" fill="#0f172a"/><rect x="49" y="14" width="4" height="9" rx="1.5" fill="#0f172a"/>
      <rect x="11" y="56" width="4" height="10" rx="1.5" fill="#0f172a"/><rect x="49" y="56" width="4" height="10" rx="1.5" fill="#0f172a"/>
      <rect x="11" y="70" width="4" height="10" rx="1.5" fill="#0f172a"/><rect x="49" y="70" width="4" height="10" rx="1.5" fill="#0f172a"/>
      <!-- Mirrors -->
      <rect x="8" y="11" width="6" height="2.5" rx="1" fill="${dark}"/><rect x="50" y="11" width="6" height="2.5" rx="1" fill="${dark}"/>
      <!-- Cab -->
      <rect x="15" y="5" width="34" height="25" rx="7" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M18 11 Q32 7 46 11 L44 19 Q32 17 20 19 Z" fill="#1e293b"/>
      <rect x="27" y="21" width="10" height="5" rx="1.5" fill="#0f172a" opacity="0.65"/>
      ${headlights}
      <!-- Long White Trailer -->
      <rect x="14" y="31" width="36" height="60" rx="3" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>
      <line x1="22" y1="33" x2="22" y2="89" stroke="#e2e8f0" stroke-width="1"/>
      <line x1="32" y1="33" x2="32" y2="89" stroke="#e2e8f0" stroke-width="1"/>
      <line x1="42" y1="33" x2="42" y2="89" stroke="#e2e8f0" stroke-width="1"/>
      <rect x="16" y="89" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="42" y="89" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'box_truck') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.25)}" viewBox="0 0 64 80" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="9" y="13" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="50" y="13" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="15" y="6" width="34" height="24" rx="7" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M18 12 Q32 8 46 12 L44 19 Q32 17 20 19 Z" fill="#1e293b"/>
      ${headlights}
      <rect x="14" y="31" width="36" height="44" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="18" y="35" width="28" height="36" rx="2" fill="#e2e8f0" opacity="0.45"/>
      <rect x="16" y="73" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="42" y="73" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'pickup') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.2)}" viewBox="0 0 64 76" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="10" y="21" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="49" y="21" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="15" y="6" width="34" height="64" rx="9" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M19 20 Q32 15 45 20 L43 29 Q32 27 21 29 Z" fill="#1e293b"/>
      <rect x="20" y="30" width="24" height="14" rx="3" fill="url(#${gid})" stroke="${dark}" stroke-width="0.6"/>
      <rect x="19" y="46" width="26" height="20" rx="2" fill="#1e293b"/>
      <line x1="24" y1="47" x2="24" y2="65" stroke="#334155" stroke-width="1.5"/>
      <line x1="29" y1="47" x2="29" y2="65" stroke="#334155" stroke-width="1.5"/>
      <line x1="35" y1="47" x2="35" y2="65" stroke="#334155" stroke-width="1.5"/>
      <line x1="40" y1="47" x2="40" y2="65" stroke="#334155" stroke-width="1.5"/>
      ${headlights}
      <rect x="17" y="68" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="41" y="68" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'van') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.2)}" viewBox="0 0 64 76" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="10" y="18" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="49" y="18" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="15" y="6" width="34" height="64" rx="10" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M18 16 Q32 11 46 16 L44 25 Q32 23 20 25 Z" fill="#1e293b"/>
      <rect x="24" y="30" width="16" height="10" rx="2" fill="#0f172a" opacity="0.8"/>
      <rect x="20" y="61" width="24" height="5" rx="2" fill="#1e293b"/>
      ${headlights}
      <rect x="17" y="68" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="41" y="68" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'cabriolet') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.12)}" viewBox="0 0 64 72" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="11" y="21" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="48" y="21" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="16" y="6" width="32" height="60" rx="13" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M19 20 Q32 14 45 20 L43 27 Q32 25 21 27 Z" fill="#1e293b"/>
      <!-- Open Cabin & Seats -->
      <rect x="20" y="28" width="24" height="22" rx="5" fill="#334155"/>
      <rect x="22" y="32" width="8" height="12" rx="2.5" fill="#cbd5e1"/><rect x="34" y="32" width="8" height="12" rx="2.5" fill="#cbd5e1"/>
      ${headlights}
      <rect x="18" y="64" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="40" y="64" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'suv') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.15)}" viewBox="0 0 64 74" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="10" y="21" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="49" y="21" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="15" y="6" width="34" height="62" rx="11" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M19 20 Q32 15 45 20 L43 29 Q32 27 21 29 Z" fill="#1e293b"/>
      <rect x="21" y="31" width="22" height="23" rx="3" fill="url(#${gid})" stroke="${dark}" stroke-width="0.7"/>
      <line x1="20" y1="30" x2="20" y2="57" stroke="${dark}" stroke-width="1.5"/>
      <line x1="44" y1="30" x2="44" y2="57" stroke="${dark}" stroke-width="1.5"/>
      <path d="M21 56 Q32 58 43 56 L44 62 Q32 64 20 62 Z" fill="#1e293b"/>
      ${headlights}
      <rect x="17" y="66" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="41" y="66" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  if (iconType === 'hatchback') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.08)}" viewBox="0 0 64 68" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
      <rect x="11" y="20" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="48" y="20" width="5" height="2.5" rx="1" fill="${dark}"/>
      <rect x="16" y="6" width="32" height="56" rx="13" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
      <path d="M20 19 Q32 14 44 19 L42 28 Q32 26 22 28 Z" fill="#1e293b"/>
      <rect x="22" y="29" width="20" height="19" rx="4" fill="url(#${gid})" stroke="${dark}" stroke-width="0.6"/>
      <path d="M22 49 Q32 51 42 49 L43 55 Q32 57 21 55 Z" fill="#1e293b"/>
      ${headlights}
      <rect x="18" y="60" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="40" y="60" width="6" height="2.5" rx="1" fill="#ef4444"/>
    </svg>`;
  }

  // Default: 'sedan'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${Math.round(pxSize * 1.15)}" viewBox="0 0 64 74" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${dark}"/><stop offset="50%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/></linearGradient></defs>
    <rect x="11" y="22" width="5" height="2.5" rx="1" fill="${dark}"/><rect x="48" y="22" width="5" height="2.5" rx="1" fill="${dark}"/>
    <rect x="16" y="6" width="32" height="62" rx="13" fill="url(#${gid})" stroke="${dark}" stroke-width="1"/>
    <path d="M20 20 Q32 15 44 20 L42 30 Q32 28 22 30 Z" fill="#1e293b"/>
    <rect x="22" y="31" width="20" height="17" rx="3" fill="url(#${gid})" stroke="${dark}" stroke-width="0.6"/>
    <path d="M22 49 Q32 51 42 49 L44 56 Q32 58 20 56 Z" fill="#1e293b"/>
    ${headlights}
    <rect x="18" y="66" width="6" height="2.5" rx="1" fill="#ef4444"/><rect x="40" y="66" width="6" height="2.5" rx="1" fill="#ef4444"/>
  </svg>`;
}
