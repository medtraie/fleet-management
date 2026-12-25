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
    badge: 'SFTMGPS • HYPERION SPATIAL OS 2027',
    heroTitle: 'Pilotez votre flotte GPS avec précision chirurgicale.',
    heroSub:
      'Suivi temps réel 60fps, alignement routier anti-détour, IA carburant & P&L Jawaz, radars Maroc et réseau Multi-Revendeurs SaaS.',
    cardTitle: 'Connexion Espace Gestionnaire',
    cardSub: 'Accédez à votre Cockpit Analytique & Supervision Live',
    emailLbl: 'Adresse Email',
    passLbl: 'Mot de passe',
    remember: 'Rester connecté sur cet appareil',
    submit: 'Accéder à la plateforme',
    loading: 'Authentification sécurisée...',
    noAccount: 'Nouvelle entreprise ?',
    createSpace: 'Créer un compte',
    driverApp: 'Espace Chauffeur (PWA)',
    serverOk: 'Serveur Contabo Opérationnel • 99.9% Uptime',
  },
  ar: {
    dir: 'rtl',
    badge: 'SFTMGPS • نظام تتبع الأساطيل الذكي 2027',
    heroTitle: 'تحكّم في أسطولك لحظة بلحظة بدقة متناهية.',
    heroSub:
      'تتبع فوري 60fps، محاذاة طرقية ذكية للمحاور، ذكاء اصطناعي للوقود والرادارات، ونظام وكلاء ووكلاء فرعيين SaaS متكامل.',
    cardTitle: 'تسجيل الدخول إلى المنصة',
    cardSub: 'ادخل إلى لوحة القيادة التحليلية والخريطة الحية',
    emailLbl: 'البريد الإلكتروني',
    passLbl: 'كلمة المرور',
    remember: 'تذكّرني على هذا الجهاز',
    submit: 'دخول إلى المنصة',
    loading: 'جارٍ التحقق الآمن...',
    noAccount: 'شركة جديدة؟',
    createSpace: 'إنشاء حساب',
    driverApp: 'تطبيق السائقين (PWA)',
    serverOk: 'سيرفر Contabo يعمل بكفاءة • استقرار 99.9%',
  },
  en: {
    dir: 'ltr',
    badge: 'SFTMGPS • HYPERION SPATIAL OS 2027',
    heroTitle: 'Command your GPS fleet with pinpoint precision.',
    heroSub:
      '60fps live tracking, guarded OSRM road matching, AI fuel & toll P&L, Morocco radars, and Multi-Tier SaaS Reseller management.',
    cardTitle: 'Sign in to Fleet Console',
    cardSub: 'Open your Executive Analytics Cockpit & Live Map',
    emailLbl: 'Email Address',
    passLbl: 'Password',
    remember: 'Keep me signed in on this device',
    submit: 'Launch Platform',
    loading: 'Authenticating securely...',
    noAccount: 'New fleet company?',
    createSpace: 'Create workspace',
    driverApp: 'Driver Mobile App (PWA)',
    serverOk: 'Contabo Server Online • 99.9% Uptime',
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
      className="min-h-screen w-full bg-[#04070f] text-slate-100 flex flex-col lg:flex-row relative overflow-hidden"
    >
      {/* Subtle Ambient Spatial Gradients */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-emerald-500/12 blur-[120px]" />
        <div className="absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-cyan-500/12 blur-[120px]" />
      </div>

      {/* ─── LEFT SHOWCASE PANEL (DESKTOP) ─── */}
      <div className="hidden lg:flex lg:w-[54%] relative flex-col justify-between p-10 xl:p-14 border-r border-white/[0.07] bg-gradient-to-br from-[#070e1d] via-[#050914] to-[#04070f]">
        {/* Top Brand + Live Server Pill */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/25">
              <Radio className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-white">SFTMGPS</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950">
                  2027
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400 font-bold">
                Enterprise GPS SaaS
              </p>
            </div>
          </div>

          <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {c.serverOk}
          </span>
        </div>

        {/* Center Hero + Live Telemetry Map Visual */}
        <div className="space-y-7 relative z-10 my-auto py-8">
          <div className="space-y-3 max-w-xl">
            <span className="inline-block text-[10px] font-black uppercase tracking-[0.24em] text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-3 py-1 rounded-full">
              {c.badge}
            </span>
            <h1 className="text-3xl xl:text-4xl font-black text-white leading-tight">
              {c.heroTitle}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">{c.heroSub}</p>
          </div>

          {/* Interactive-style Spatial Telemetry Preview Card */}
          <div className="rounded-3xl bg-[#0a1326] border border-white/[0.09] p-5 shadow-2xl relative overflow-hidden">
            <svg viewBox="0 0 600 180" className="w-full h-40">
              <defs>
                <linearGradient id="routeGlow" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="50%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
              {/* Spatial Grid */}
              {[30, 60, 90, 120, 150].map((y) => (
                <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
              ))}
              {[100, 200, 300, 400, 500].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="180" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
              ))}
              {/* Glowing Road Arc */}
              <path
                d="M 35 142 C 120 135, 165 65, 260 82 C 345 98, 395 36, 555 54"
                fill="none"
                stroke="url(#routeGlow)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Waypoint Nodes */}
              <circle cx="35" cy="142" r="6" fill="#10b981" stroke="#04070f" strokeWidth="2" />
              <circle cx="260" cy="82" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="2" />
              <circle cx="260" cy="82" r="18" fill="rgba(6,182,212,0.18)" />
              <circle cx="555" cy="54" r="6" fill="#34d399" stroke="#04070f" strokeWidth="2" />
              {/* Labels */}
              <text x="48" y="156" fill="#94a3b8" fontSize="10" fontWeight="700">Casablanca • Départ</text>
              <text x="275" y="74" fill="#e2e8f0" fontSize="11" fontWeight="800">84 km/h • En route</text>
              <text x="475" y="42" fill="#34d399" fontSize="10" fontWeight="700">ETA 14 min</text>
            </svg>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/[0.07] text-xs">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Précision GPS</span>
                <strong className="text-emerald-300 font-black">OSRM Anti-Détour</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Architecture</span>
                <strong className="text-cyan-300 font-black">Multi-Revendeurs</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Alertes Live</span>
                <strong className="text-white font-black">WhatsApp + Gmail</strong>
              </div>
            </div>
          </div>

          {/* 4 Capability Highlights */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { icon: Navigation, title: 'Suivi Live 60fps & 5 Caméras', color: 'text-emerald-400' },
              { icon: Fuel, title: 'IA Carburant, TCO & P&L Jawaz', color: 'text-amber-400' },
              { icon: Users, title: 'Revendeurs & Auto-Suspension', color: 'text-cyan-400' },
              { icon: ShieldCheck, title: 'Anti-Vol, Tow Alert & Coupure TCP', color: 'text-rose-400' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center gap-2.5"
                >
                  <Icon className={`w-4 h-4 shrink-0 ${f.color}`} />
                  <span className="font-bold text-slate-200">{f.title}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="text-[11px] text-slate-500 flex items-center justify-between relative z-10">
          <span>© 2027 SFTMGPS Enterprise Telematics</span>
          <span>PostgreSQL + PostGIS • SSL/TLS 1.3</span>
        </div>
      </div>

      {/* ─── RIGHT AUTHENTICATION PANEL ─── */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 relative z-10">
        {/* Top Language Switcher */}
        <div className="flex items-center justify-between lg:justify-end gap-2">
          <div className="flex lg:hidden items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black">
              <Radio className="w-5 h-5" />
            </div>
            <span className="text-lg font-black text-white">SFTMGPS</span>
          </div>

          <div className="flex items-center gap-1 bg-[#0a1222] border border-white/[0.09] rounded-xl p-1 text-[11px] font-bold">
            <Globe className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
            {(['fr', 'ar', 'en'] as LoginLang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded-lg uppercase cursor-pointer ${
                  lang === l ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Centered Login Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="rounded-[28px] bg-[#0a1222] border border-white/[0.1] p-7 sm:p-9 shadow-2xl space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-white tracking-tight">{c.cardTitle}</h2>
              <p className="text-xs text-slate-400">{c.cardSub}</p>
            </div>

            {errorMsg && (
              <div
                className={`rounded-2xl p-3.5 border flex items-start gap-2.5 text-xs ${
                  isSuspendedErr
                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                    : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="font-semibold leading-relaxed">{errorMsg}</p>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-xs font-bold text-slate-300">
                  {c.emailLbl}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute top-3.5 ltr:left-3.5 rtl:right-3.5" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="w-full rounded-2xl border border-white/[0.1] bg-[#060b16] ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    placeholder="admin@entreprise.ma"
                    {...register('email')}
                  />
                </div>
                {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-bold text-slate-300">
                  {c.passLbl}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute top-3.5 ltr:left-3.5 rtl:right-3.5" />
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-2xl border border-white/[0.1] bg-[#060b16] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    placeholder="••••••••"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute top-3 ltr:right-3 rtl:left-3 p-1 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Afficher / Masquer mot de passe"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-400">{errors.password.message}</p>}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>{c.remember}</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 cursor-pointer transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> {c.loading}
                  </>
                ) : (
                  <>
                    {c.submit} <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">
                {c.noAccount}{' '}
                <Link href="/register" className="font-extrabold text-emerald-400 hover:text-emerald-300">
                  {c.createSpace}
                </Link>
              </span>
              <Link
                href="/driver"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-cyan-300 font-bold"
              >
                <Smartphone className="w-3.5 h-3.5" /> {c.driverApp}
              </Link>
            </div>
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-500 lg:hidden">
          © 2027 SFTMGPS • Enterprise GPS Platform
        </div>
      </div>
    </div>
  );
}
