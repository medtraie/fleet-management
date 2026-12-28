'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginInputSchema, LoginInput } from '@fleet/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Navigation,
  Fuel,
  Users,
  Smartphone,
  AlertTriangle,
  Radio,
  Globe,
  Loader2,
} from 'lucide-react';

type LoginLang = 'fr' | 'ar' | 'en';

const COPY: Record<
  LoginLang,
  {
    dir: 'ltr' | 'rtl';
    badge: string;
    heroTitle: string;
    heroSub: string;
    cardTitle: string;
    cardSub: string;
    emailLbl: string;
    passLbl: string;
    remember: string;
    submit: string;
    loading: string;
    noAccount: string;
    createSpace: string;
    driverApp: string;
    serverOk: string;
  }
> = {
  fr: {
    dir: 'ltr',
    badge: 'Télématique & gestion de flotte GPS',
    heroTitle: 'Suivez chaque véhicule de votre flotte en temps réel',
    heroSub:
      'Localisation GPS en direct, historique sur route, suivi carburant et péages Jawaz, alertes radars Maroc et gestion multi-revendeurs.',
    cardTitle: 'Connexion',
    cardSub: 'Accédez à votre console de supervision SFTMGPS',
    emailLbl: 'Adresse e-mail',
    passLbl: 'Mot de passe',
    remember: 'Rester connecté sur cet appareil',
    submit: 'Se connecter',
    loading: 'Vérification en cours',
    noAccount: 'Nouvelle entreprise ?',
    createSpace: 'Créer un compte',
    driverApp: 'Espace chauffeur',
    serverOk: 'Serveur en ligne',
  },
  ar: {
    dir: 'rtl',
    badge: 'تتبع GPS وإدارة الأساطيل',
    heroTitle: 'راقب أسطولك لحظة بلحظة بدقة عالية',
    heroSub:
      'تتبع فوري على الخريطة، سجل المسارات على الطرق، مراقبة الوقود ومصاريف جواز، تنبيهات الرادارات، وإدارة الوكلاء.',
    cardTitle: 'تسجيل الدخول',
    cardSub: 'الدخول إلى لوحة تحكم SFTMGPS',
    emailLbl: 'البريد الإلكتروني',
    passLbl: 'كلمة المرور',
    remember: 'تذكّرني على هذا الجهاز',
    submit: 'تسجيل الدخول',
    loading: 'جارٍ التحقق',
    noAccount: 'شركة جديدة؟',
    createSpace: 'إنشاء حساب',
    driverApp: 'تطبيق السائقين',
    serverOk: 'السيرفر متصل',
  },
  en: {
    dir: 'ltr',
    badge: 'GPS telematics and fleet management',
    heroTitle: 'Track every vehicle in your fleet in real time',
    heroSub:
      'Live GPS map, road-matched route history, fuel and toll P&L, radar alerts, and multi-tier reseller workspaces.',
    cardTitle: 'Sign in',
    cardSub: 'Open your SFTMGPS fleet console',
    emailLbl: 'Email address',
    passLbl: 'Password',
    remember: 'Keep me signed in on this device',
    submit: 'Sign in',
    loading: 'Signing in',
    noAccount: 'New fleet company?',
    createSpace: 'Create workspace',
    driverApp: 'Driver app',
    serverOk: 'Server online',
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [lang, setLang] = useState<LoginLang>('fr');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const c = COPY[lang];

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Identifiants invalides.');
      }

      localStorage.setItem('access_token', result.accessToken);
      localStorage.setItem('refresh_token', result.refreshToken);
      if (remember) {
        try {
          localStorage.setItem('sftm_lang', lang);
        } catch {}
      }

      router.push('/dashboard/tracking');
    } catch (err: any) {
      setErrorMsg(err.message || 'Une erreur de connexion est survenue.');
    } finally {
      setLoading(false);
    }
  };

  const isSuspendedErr = Boolean(
    errorMsg && (errorMsg.toLowerCase().includes('suspendu') || errorMsg.toLowerCase().includes('expir')),
  );

  return (
    <div
      dir={c.dir}
      lang={lang}
      className="min-h-screen w-full bg-[#F4F2EC] text-[#16263B] flex flex-col lg:flex-row"
    >
      {/* ─── LEFT PRUSSIAN NAVY SHOWCASE PANEL (DESKTOP) ─── */}
      <div className="hidden lg:flex lg:w-[54%] flex-col justify-between p-12 border-e border-[#0E1A2A] bg-[#16263B] text-[#E8EEF5]">
        {/* Top Brand + Live Server Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FFFFFF] flex items-center justify-center text-[#16263B]">
              <Radio className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <span className="text-base font-semibold text-[#FFFFFF] block leading-none">SFTMGPS</span>
              <span className="text-xs text-[#9BB0C7] block mt-1">{c.badge}</span>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 text-xs text-[#CBD8E6] font-mono tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#0F7B55]" />
            {c.serverOk}
          </span>
        </div>

        {/* Center Hero + Topographique Route Profile Preview */}
        <div className="space-y-8 my-auto py-8">
          <div className="space-y-3 max-w-lg">
            <h1 className="text-3xl xl:text-4xl font-medium text-[#FFFFFF] leading-tight">
              {c.heroTitle}
            </h1>
            <p className="text-sm text-[#B8C7D9] leading-relaxed">{c.heroSub}</p>
          </div>

          {/* Product Moment: Topographique Route & Radar Speed Profile */}
          <div className="rounded-xl bg-[#F4F2EC] border border-[#DBD8CE] p-5 space-y-4 text-[#16263B]">
            <svg viewBox="0 0 600 176" className="w-full h-44">
              {[32, 64, 96, 128, 160].map((y) => (
                <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="#DBD8CE" strokeWidth="1" />
              ))}
              {[100, 200, 300, 400, 500].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="176" stroke="#DBD8CE" strokeWidth="1" />
              ))}
              {/* Radar 100 km/h limit line */}
              <line x1="0" y1="64" x2="600" y2="64" stroke="#D9381E" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="4 4" />
              <path
                d="M 36 140 C 120 132, 168 54, 264 78 C 348 96, 396 38, 556 56"
                fill="none"
                stroke="#0F7B55"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="36" cy="140" r="5" fill="#0F7B55" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="264" cy="78" r="6" fill="#16263B" stroke="#FFFFFF" strokeWidth="2.5" />
              <circle cx="430" cy="46" r="5" fill="#D9381E" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="556" cy="56" r="5" fill="#0F7B55" stroke="#FFFFFF" strokeWidth="2" />
              <text x="48" y="156" fill="#4A5A6D" fontSize="11" fontFamily="monospace">Casablanca · Départ</text>
              <text x="278" y="74" fill="#16263B" fontSize="11" fontFamily="monospace" fontWeight="600">84 km/h · Nominal</text>
              <text x="442" y="42" fill="#D9381E" fontSize="11" fontFamily="monospace" fontWeight="600">Radar 100</text>
            </svg>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#DBD8CE] text-xs">
              <div>
                <span className="text-[#6C7A89] block">Alignement route</span>
                <span className="text-[#16263B] font-semibold mt-0.5 block">OSRM temps réel</span>
              </div>
              <div>
                <span className="text-[#6C7A89] block">Architecture</span>
                <span className="text-[#16263B] font-semibold mt-0.5 block">Multi-revendeurs</span>
              </div>
              <div>
                <span className="text-[#6C7A89] block">Notifications</span>
                <span className="text-[#16263B] font-semibold mt-0.5 block">WhatsApp &amp; Gmail</span>
              </div>
            </div>
          </div>

          {/* 4 Quiet Capability Rows */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { icon: Navigation, title: 'Suivi direct et 5 modes caméra' },
              { icon: Fuel, title: 'Carburant, TCO et péages Jawaz' },
              { icon: Users, title: 'Revendeurs et suspension auto' },
              { icon: ShieldCheck, title: 'Anti-vol et coupure moteur TCP' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-3 rounded-lg bg-[#213652] border border-white/[0.08] flex items-center gap-2.5"
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#9BB0C7]" strokeWidth={1.5} />
                  <span className="text-[#E8EEF5] font-medium">{f.title}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-[#9BB0C7] flex items-center justify-between font-mono">
          <span>SFTMGPS Telematics</span>
          <span>PostgreSQL · TLS 1.3</span>
        </div>
      </div>

      {/* ─── RIGHT DAYLIGHT AUTHENTICATION PANEL ─── */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 bg-[#F4F2EC]">
        {/* Top Language Switcher */}
        <div className="flex items-center justify-between lg:justify-end gap-2">
          <div className="flex lg:hidden items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#16263B] flex items-center justify-center text-[#FFFFFF]">
              <Radio className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <span className="text-base font-semibold text-[#16263B]">SFTMGPS</span>
          </div>

          <div className="flex items-center gap-1 bg-[#FFFFFF] border border-[#DBD8CE] rounded-lg p-1 text-xs">
            <Globe className="w-3.5 h-3.5 text-[#6C7A89] mx-1.5" strokeWidth={1.5} />
            {(['fr', 'ar', 'en'] as LoginLang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  lang === l ? 'bg-[#16263B] text-[#FFFFFF] font-medium' : 'text-[#4A5A6D] hover:text-[#16263B]'
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Centered White Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="rounded-xl bg-[#FFFFFF] border border-[#DBD8CE] p-6 sm:p-8 space-y-6 shadow-[0_8px_24px_-6px_rgba(22,38,59,0.08)]">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold text-[#16263B]">{c.cardTitle}</h2>
              <p className="text-xs text-[#4A5A6D]">{c.cardSub}</p>
            </div>

            {errorMsg && (
              <div
                className={`rounded-lg p-3 border flex items-start gap-2.5 text-xs ${
                  isSuspendedErr
                    ? 'bg-[#C27803]/10 border-[#C27803]/35 text-[#8A5300]'
                    : 'bg-[#D9381E]/10 border-[#D9381E]/35 text-[#B82C15]'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <p className="leading-relaxed">{errorMsg}</p>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-xs font-medium text-[#16263B]">
                  {c.emailLbl}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6C7A89] absolute top-3 start-3" strokeWidth={1.5} />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="w-full rounded-lg border border-[#DBD8CE] bg-[#F4F2EC] ps-9 pe-3 py-2.5 text-sm text-[#16263B] placeholder-[#6C7A89] focus:bg-[#FFFFFF] focus:border-[#16263B] focus:outline-none transition-colors"
                    placeholder="admin@entreprise.ma"
                    {...register('email')}
                  />
                </div>
                {errors.email && <p className="text-xs text-[#D9381E]">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-[#16263B]">
                  {c.passLbl}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6C7A89] absolute top-3 start-3" strokeWidth={1.5} />
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-[#DBD8CE] bg-[#F4F2EC] ps-9 pe-10 py-2.5 text-sm text-[#16263B] placeholder-[#6C7A89] focus:bg-[#FFFFFF] focus:border-[#16263B] focus:outline-none transition-colors"
                    placeholder="••••••••"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute top-2.5 end-2.5 p-1 text-[#6C7A89] hover:text-[#16263B] cursor-pointer transition-colors"
                    aria-label="Afficher ou masquer le mot de passe"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-[#D9381E]">{errors.password.message}</p>}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#4A5A6D] cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded accent-[#16263B]"
                />
                <span>{c.remember}</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#16263B] hover:bg-[#213652] disabled:opacity-50 text-[#FFFFFF] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> {c.loading}
                  </>
                ) : (
                  <>
                    {c.submit} <ArrowRight className="w-4 h-4 rtl:rotate-180" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-[#DBD8CE] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#4A5A6D]">
                {c.noAccount}{' '}
                <Link href="/register" className="font-semibold text-[#0F7B55] hover:underline">
                  {c.createSpace}
                </Link>
              </span>
              <Link
                href="/driver"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F2EC] hover:bg-[#ECE9E0] border border-[#DBD8CE] text-[#16263B] font-medium transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#4A5A6D]" strokeWidth={1.5} /> {c.driverApp}
              </Link>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-[#6C7A89] lg:hidden">
          SFTMGPS Telematics
        </div>
      </div>
    </div>
  );
}
