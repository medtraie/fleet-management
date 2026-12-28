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
      className="min-h-screen w-full bg-[#141415] text-[#ededed] flex flex-col lg:flex-row"
    >
      {/* ─── LEFT SHOWCASE PANEL (DESKTOP) ─── */}
      <div className="hidden lg:flex lg:w-[54%] flex-col justify-between p-12 border-e border-white/[0.08] bg-[#0f0f10]">
        {/* Top Brand + Live Server Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#10b981] flex items-center justify-center text-[#0f0f10]">
              <Radio className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <span className="text-base font-semibold text-[#ededed] block leading-none">SFTMGPS</span>
              <span className="text-xs text-[#85858b] block mt-1">{c.badge}</span>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 text-xs text-[#a1a1a6] font-mono tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#10b981]" />
            {c.serverOk}
          </span>
        </div>

        {/* Center Hero + Live Telemetry Map Visual (The Moment) */}
        <div className="space-y-8 my-auto py-8">
          <div className="space-y-3 max-w-lg">
            <h1 className="text-3xl xl:text-4xl font-medium text-[#ededed] leading-tight">
              {c.heroTitle}
            </h1>
            <p className="text-sm text-[#a1a1a6] leading-relaxed">{c.heroSub}</p>
          </div>

          {/* Product Moment: Route Telemetry Preview */}
          <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
            <svg viewBox="0 0 600 176" className="w-full h-44">
              {[32, 64, 96, 128, 160].map((y) => (
                <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="rgba(237,237,237,0.06)" strokeWidth="1" />
              ))}
              {[100, 200, 300, 400, 500].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="176" stroke="rgba(237,237,237,0.06)" strokeWidth="1" />
              ))}
              <path
                d="M 36 140 C 120 132, 168 64, 264 80 C 348 96, 396 36, 556 52"
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="36" cy="140" r="5" fill="#10b981" stroke="#19191b" strokeWidth="2" />
              <circle cx="264" cy="80" r="6" fill="#ededed" stroke="#10b981" strokeWidth="2.5" />
              <circle cx="556" cy="52" r="5" fill="#10b981" stroke="#19191b" strokeWidth="2" />
              <text x="48" y="156" fill="#85858b" fontSize="11" fontFamily="monospace">Casablanca · Départ</text>
              <text x="278" y="74" fill="#ededed" fontSize="11" fontFamily="monospace">84 km/h · En route</text>
              <text x="472" y="40" fill="#10b981" fontSize="11" fontFamily="monospace">ETA 14 min</text>
            </svg>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/[0.08] text-xs">
              <div>
                <span className="text-[#85858b] block">Alignement route</span>
                <span className="text-[#ededed] font-medium mt-0.5 block">OSRM temps réel</span>
              </div>
              <div>
                <span className="text-[#85858b] block">Architecture</span>
                <span className="text-[#ededed] font-medium mt-0.5 block">Multi-revendeurs</span>
              </div>
              <div>
                <span className="text-[#85858b] block">Notifications</span>
                <span className="text-[#ededed] font-medium mt-0.5 block">WhatsApp &amp; Gmail</span>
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
                  className="p-3 rounded-xl bg-[#19191b] border border-white/[0.08] flex items-center gap-2.5"
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-[#ededed] font-medium">{f.title}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-[#85858b] flex items-center justify-between font-mono">
          <span>SFTMGPS Telematics</span>
          <span>PostgreSQL · TLS 1.3</span>
        </div>
      </div>

      {/* ─── RIGHT AUTHENTICATION PANEL ─── */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10">
        {/* Top Language Switcher */}
        <div className="flex items-center justify-between lg:justify-end gap-2">
          <div className="flex lg:hidden items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#10b981] flex items-center justify-center text-[#0f0f10]">
              <Radio className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <span className="text-base font-semibold text-[#ededed]">SFTMGPS</span>
          </div>

          <div className="flex items-center gap-1 bg-[#19191b] border border-white/[0.08] rounded-lg p-1 text-xs">
            <Globe className="w-3.5 h-3.5 text-[#85858b] mx-1.5" strokeWidth={1.5} />
            {(['fr', 'ar', 'en'] as LoginLang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  lang === l ? 'bg-[#232325] text-[#ededed] font-medium' : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Centered Login Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-medium text-[#ededed]">{c.cardTitle}</h2>
              <p className="text-xs text-[#a1a1a6]">{c.cardSub}</p>
            </div>

            {errorMsg && (
              <div
                className={`rounded-xl p-3 border flex items-start gap-2.5 text-xs ${
                  isSuspendedErr
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-[#e5484d]/10 border-[#e5484d]/30 text-rose-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <p className="leading-relaxed">{errorMsg}</p>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-xs font-medium text-[#a1a1a6]">
                  {c.emailLbl}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#85858b] absolute top-3 start-3" strokeWidth={1.5} />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="w-full rounded-lg border border-white/[0.08] bg-[#141415] ps-9 pe-3 py-2.5 text-sm text-[#ededed] placeholder-[#85858b] focus:border-[#10b981] focus:outline-none transition-colors"
                    placeholder="admin@entreprise.ma"
                    {...register('email')}
                  />
                </div>
                {errors.email && <p className="text-xs text-[#e5484d]">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-[#a1a1a6]">
                  {c.passLbl}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#85858b] absolute top-3 start-3" strokeWidth={1.5} />
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-white/[0.08] bg-[#141415] ps-9 pe-10 py-2.5 text-sm text-[#ededed] placeholder-[#85858b] focus:border-[#10b981] focus:outline-none transition-colors"
                    placeholder="••••••••"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute top-2.5 end-2.5 p-1 text-[#85858b] hover:text-[#ededed] cursor-pointer transition-colors"
                    aria-label="Afficher ou masquer le mot de passe"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-[#e5484d]">{errors.password.message}</p>}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#a1a1a6] cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded accent-[#10b981]"
                />
                <span>{c.remember}</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-50 text-[#0f0f10] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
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

            <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#a1a1a6]">
                {c.noAccount}{' '}
                <Link href="/register" className="font-medium text-[#10b981] hover:underline">
                  {c.createSpace}
                </Link>
              </span>
              <Link
                href="/driver"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] font-medium transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} /> {c.driverApp}
              </Link>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-[#85858b] lg:hidden">
          SFTMGPS Telematics
        </div>
      </div>
    </div>
  );
}
