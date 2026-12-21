'use client';
import React,{useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useAuthStore} from '@/stores/auth.store';
import {Navbar,Skeleton} from './ui';

export function AuthGate({children}:{children:React.ReactNode}){
  const router=useRouter();
  const accessToken=useAuthStore((s)=>s.accessToken);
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
      <main className="mx-auto w-full max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
