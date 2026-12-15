'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard/tracking');
  }, [router]);

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-[#060b16] text-slate-400 text-sm">
      Chargement de SFTMGPS...
    </div>
  );
}
