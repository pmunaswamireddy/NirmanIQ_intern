'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useAuthStore} from '@/stores/auth.store';

export default function HomePage(){
  const router=useRouter();
  const token=useAuthStore((s)=>s.accessToken);

  useEffect(()=>{
    router.replace(token?'/dashboard':'/login');
  },[token,router]);

  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-slate-400">
      Loading BuildTrack...
    </main>
  );
}
