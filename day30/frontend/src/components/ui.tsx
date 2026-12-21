'use client';
import React from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {useAuthStore} from '@/stores/auth.store';
import {apiRequest} from '@/lib/api-client';
import {toast} from 'sonner';

export function Card({children,className=''}:{children:React.ReactNode;className?:string}){
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-sm backdrop-blur ${className}`}>
      {children}
    </div>
  );
}

export function Badge({label,tone='slate'}:{label:string;tone?:'emerald'|'sky'|'amber'|'rose'|'slate'}){
  const styles:Record<string,string>={
    emerald:'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    sky:'border-sky-500/30 bg-sky-500/10 text-sky-300',
    amber:'border-amber-500/30 bg-amber-500/10 text-amber-300',
    rose:'border-rose-500/30 bg-rose-500/10 text-rose-300',
    slate:'border-slate-700 bg-slate-800 text-slate-300',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[tone]}`}>
      {label}
    </span>
  );
}

export function Skeleton({className=''}:{className?:string}){
  return <div className={`animate-pulse rounded-lg bg-slate-800/80 ${className}`} />;
}

export function EmptyState({title,description,action}:{title:string;description:string;action?:React.ReactNode}){
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 p-10 text-center">
      <h3 className="text-base font-semibold text-slate-200">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p>
      {action&&<div className="mt-4">{action}</div>}
    </div>
  );
}

export function Navbar(){
  const pathname=usePathname();
  const router=useRouter();
  const user=useAuthStore((s)=>s.user);
  const logout=useAuthStore((s)=>s.logout);

  const links=[
    {href:'/dashboard',label:'Dashboard'},
    {href:'/projects',label:'Projects'},
    {href:'/activity',label:'Activity'},
  ];

  const handleLogout=async ()=>{
    try{
      await apiRequest('/auth/logout',{method:'POST',silentError:true});
    }catch(e){
      // clear local session regardless of network failure
    }
    logout();
    toast.success('Signed out safely');
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm font-bold tracking-wide text-white">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500 text-xs font-black text-slate-950">BT</span>
            <span>BuildTrack</span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {links.map((l)=>(
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  pathname?.startsWith(l.href)
                    ?'bg-slate-800 font-medium text-sky-300'
                    :'text-slate-400 hover:bg-slate-900 hover:text-white'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user?(
            <>
              <div className="hidden text-right sm:block">
                <p className="text-xs font-medium text-slate-200">{user.name}</p>
                <p className="text-[11px] text-slate-400">{user.email}</p>
              </div>
              <Badge label={user.role} tone={user.role==='PM'||user.role==='SA'?'sky':'emerald'} />
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Sign out
              </button>
            </>
          ):(
            <Link
              href="/login"
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
