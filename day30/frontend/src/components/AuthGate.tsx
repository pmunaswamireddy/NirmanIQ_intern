'use client';
import React,{useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';
import {Navbar,Skeleton} from './ui';

export function AuthGate({children}:{children:React.ReactNode}){
  const router=useRouter();
  const accessToken=useAuthStore((s)=>s.accessToken);
  const user=useAuthStore((s)=>s.user);
  const maintenanceMode=useUiStore((s)=>s.maintenanceMode);
  const maintenanceMessage=useUiStore((s)=>s.maintenanceMessage);
  const [hydrated,setHydrated]=React.useState(false);

  useEffect(()=>{
    setHydrated(true);
  },[]);

  useEffect(()=>{
    if(hydrated&&!accessToken){
      router.replace('/login');
    }
  },[hydrated,accessToken,router]);

  if(!hydrated||!accessToken){
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-7xl space-y-4 px-4 py-8">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-4 sm:grid-cols-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <Navbar />
      {maintenanceMode&&(
        <div role="status" className="border-b border-amber-500/40 bg-amber-950/60 px-4 py-2 text-center text-xs text-amber-200">
          {maintenanceMessage||'Maintenance mode active — write actions are paused for non-admin users.'}
          {user?.role==='SA'&&<span className="ml-2 font-semibold text-purple-200">(SA bypass active)</span>}
        </div>
      )}
      <main className="mx-auto w-full max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
