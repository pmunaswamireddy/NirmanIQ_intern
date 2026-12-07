'use client';
import React from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {clearAuth,getAuth} from '../lib/api';

// Compact shadcn/ui-style primitives
export const Card:React.FC<{children:React.ReactNode;className?:string}>=({children,className=''})=>(
  <div className={`rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm ${className}`}>{children}</div>
);

export const Button:React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'danger'}>=({
  variant='primary',
  className='',
  ...props
})=>{
  const styles=variant==='danger'
    ?'bg-rose-600 hover:bg-rose-500 text-white'
    :variant==='secondary'
    ?'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
    :'bg-blue-600 hover:bg-blue-500 text-white';
  return (
    <button
      {...props}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${styles} ${className}`}
    />
  );
};

export const Input:React.FC<React.InputHTMLAttributes<HTMLInputElement>>=({className='',...props})=>(
  <input
    {...props}
    className={`w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 ${className}`}
  />
);

export const Badge:React.FC<{children:React.ReactNode;tone?:'green'|'amber'|'red'|'blue'}>=({children,tone='blue'})=>{
  const map={
    green:'bg-emerald-950 text-emerald-300 border-emerald-800',
    amber:'bg-amber-950 text-amber-300 border-amber-800',
    red:'bg-rose-950 text-rose-300 border-rose-800',
    blue:'bg-blue-950 text-blue-300 border-blue-800',
  };
  return <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${map[tone]}`}>{children}</span>;
};

export const Progress:React.FC<{value:number}>=({value})=>{
  const pct=Math.max(0,Math.min(100,Math.round(value)));
  const color=pct===100?'bg-emerald-500':pct>=50?'bg-blue-500':'bg-amber-500';
  return (
    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
      <div className={`h-full ${color}`} style={{width:`${pct}%`}} />
    </div>
  );
};

export const TopBar:React.FC=()=>{
  const router=useRouter();
  const {user}=getAuth();

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <Link href="/projects" className="text-sm font-bold text-white">
          BuildTrack &bull; Tower Progress Tracker
        </Link>
        {user&&(
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">{user.email}</span>
            <Badge tone={user.role==='PM'?'blue':'green'}>{user.role}</Badge>
            <Button variant="secondary" onClick={()=>{clearAuth();router.push('/login');}}>
              Logout
            </Button>
          </div>
        )}
      </div>
    </header>
  );
};
