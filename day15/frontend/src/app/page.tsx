'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {getAuth} from '../lib/api';

export default function HomePage(){
  const router=useRouter();
  useEffect(()=>{
    const {token}=getAuth();
    router.replace(token?'/projects':'/login');
  },[router]);
  return <div className="p-8 text-center text-xs text-slate-400">Redirecting...</div>;
}
