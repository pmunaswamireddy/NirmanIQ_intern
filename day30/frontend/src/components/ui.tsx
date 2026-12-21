'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {useAuthStore} from '@/stores/auth.store';
import {apiRequest} from '@/lib/api-client';
import {toast} from 'sonner';

export function Card({children,className=''}:{children:React.ReactNode;className?:string}){
  return (
    <div className={`min-w-0 rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm backdrop-blur sm:p-5 ${className}`}>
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
  const [menuOpen,setMenuOpen]=useState(false);

  const links=[
    {href:'/dashboard',label:'Dashboard'},
    {href:'/projects',label:'Projects'},
    {href:'/activity',label:'Activity'},
  ];

  const handleLogout=async ()=>{
    setMenuOpen(false);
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
    <header className="sticky top-0 z-30 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2 text-sm font-bold tracking-wide text-white">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500 text-xs font-black text-slate-950">BT</span>
            <span>BuildTrack</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            {links.map((l)=>(
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${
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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user?(
            <>
              <div className="hidden text-right md:block">
                <p className="text-xs font-medium text-slate-200">{user.name}</p>
                <p className="text-[11px] text-slate-400">{user.email}</p>
              </div>
              <Badge label={user.role} tone={user.role==='PM'||user.role==='SA'?'sky':'emerald'} />
              <button
                type="button"
                onClick={handleLogout}
                className="whitespace-nowrap rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:px-3"
              >
                Sign out
              </button>
              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={menuOpen}
                onClick={()=>setMenuOpen((v)=>!v)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 sm:hidden"
              >
                {menuOpen?(
                  <span className="text-base leading-none">×</span>
                ):(
                  <span className="flex flex-col gap-1" aria-hidden="true">
                    <span className="block h-0.5 w-4 bg-slate-200" />
                    <span className="block h-0.5 w-4 bg-slate-200" />
                    <span className="block h-0.5 w-4 bg-slate-200" />
                  </span>
                )}
              </button>
            </>
          ):(
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>

      {user&&menuOpen&&(
        <nav aria-label="Mobile navigation" className="border-t border-slate-800 bg-slate-950 px-4 py-3 sm:hidden">
          <div className="mb-2 border-b border-slate-800 pb-2 text-xs text-slate-400">
            <span className="font-medium text-slate-200">{user.name}</span> ({user.email})
          </div>
          <div className="flex flex-col gap-1">
            {links.map((l)=>(
              <Link
                key={l.href}
                href={l.href}
                onClick={()=>setMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  pathname?.startsWith(l.href)
                    ?'bg-slate-800 font-medium text-sky-300'
                    :'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
