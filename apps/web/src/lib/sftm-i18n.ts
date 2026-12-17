export type SftmLang = 'fr' | 'ar' | 'en' | 'es' | 'pt' | 'de' | 'tr';

export const SFTM_LANGUAGES: { code: SftmLang; label: string; flag: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'fr', label: 'Français', flag: '🇫🇷', dir: 'ltr' },
  { code: 'ar', label: 'العربية', flag: '🇲🇦', dir: 'rtl' },
  { code: 'en', label: 'English', flag: '🇬🇧', dir: 'ltr' },
  { code: 'es', label: 'Español', flag: '🇪🇸', dir: 'ltr' },
  { code: 'pt', label: 'Português', flag: '🇵🇹', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷', dir: 'ltr' },
];

export const SFTM_DICT: Record<
  SftmLang,
  {
    active: string;
    idle: string;
    offline: string;
    searchPlaceholder: string;
    cockpit: string;
    demoLive: string;
    stopDemo: string;
    addTracker: string;
  }
> = {
  fr: {
    active: 'Actifs',
    idle: 'Ralenti',
    offline: 'Off',
    searchPlaceholder: 'Recherche intelligente, POI...',
    cockpit: 'Cockpit',
    demoLive: 'Démo Live',
    stopDemo: 'Stop Démo',
    addTracker: 'Ajouter Boîtier',
  },
  ar: {
    active: 'نشط',
    idle: 'توقف',
    offline: 'منقطع',
    searchPlaceholder: 'بحث ذكي في الأسطول...',
    cockpit: 'لوحة القيادة',
    demoLive: 'محاكاة حية',
    stopDemo: 'إيقاف',
    addTracker: 'إضافة جهاز',
  },
  en: {
    active: 'Moving',
    idle: 'Idle',
    offline: 'Offline',
    searchPlaceholder: 'Smart search, POI...',
    cockpit: 'Cockpit',
    demoLive: 'Live Demo',
    stopDemo: 'Stop Demo',
    addTracker: 'Add Tracker',
  },
  es: {
    active: 'Activos',
    idle: 'Ralentí',
    offline: 'Off',
    searchPlaceholder: 'Búsqueda inteligente, POI...',
    cockpit: 'Cockpit',
    demoLive: 'Demo en vivo',
    stopDemo: 'Parar Demo',
    addTracker: 'Añadir GPS',
  },
  pt: {
    active: 'Ativos',
    idle: 'Parado',
    offline: 'Off',
    searchPlaceholder: 'Pesquisa inteligente, POI...',
    cockpit: 'Cockpit',
    demoLive: 'Demo ao vivo',
    stopDemo: 'Parar Demo',
    addTracker: 'Adicionar GPS',
  },
  de: {
    active: 'Aktiv',
    idle: 'Leerlauf',
    offline: 'Aus',
    searchPlaceholder: 'Intelligente Suche, POI...',
    cockpit: 'Cockpit',
    demoLive: 'Live-Demo',
    stopDemo: 'Demo Stopp',
    addTracker: 'Gerät hinzufügen',
  },
  tr: {
    active: 'Aktif',
    idle: 'Rölanti',
    offline: 'Çevrimdışı',
    searchPlaceholder: 'Akıllı arama, POI...',
    cockpit: 'Kokpit',
    demoLive: 'Canlı Demo',
    stopDemo: 'Demoyu Durdur',
    addTracker: 'Cihaz Ekle',
  },
};
