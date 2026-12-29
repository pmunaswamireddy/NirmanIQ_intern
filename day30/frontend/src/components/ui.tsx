'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {useQueryClient} from '@tanstack/react-query';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';
import {apiRequest} from '@/lib/api-client';
import {hasMinRole} from '@/lib/schemas';
import {toast} from 'sonner';

export function Card({children,className='',interactive=false}:{children:React.ReactNode;className?:string;interactive?:boolean}){
  return (
    <div className={`min-w-0 bt-panel ${interactive?'bt-panel-interactive':''} p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

export function Badge({label,tone='slate'}:{label:string;tone?:'emerald'|'sky'|'amber'|'rose'|'purple'|'slate'}){
  const styles:Record<string,string>={
    emerald:'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    sky:'border-sky-500/30 bg-sky-500/10 text-sky-300',
    amber:'border-amber-500/30 bg-amber-500/10 text-amber-300',
    rose:'border-rose-500/30 bg-rose-500/10 text-rose-300',
    purple:'border-purple-500/30 bg-purple-500/10 text-purple-300',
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
  const qc=useQueryClient();
  const user=useAuthStore((s)=>s.user);
  const logout=useAuthStore((s)=>s.logout);
  const isSuperAdmin=hasMinRole(user,'SA');

  const theme=useUiStore((s)=>s.theme);
  const toggleTheme=useUiStore((s)=>s.toggleTheme);
  const liveConnected=useUiStore((s)=>s.liveConnected);
  const setPaletteOpen=useUiStore((s)=>s.setPaletteOpen);
  const notifications=useUiStore((s)=>s.notifications);
  const markAllRead=useUiStore((s)=>s.markAllRead);
  const clearNotifications=useUiStore((s)=>s.clearNotifications);

  const [menuOpen,setMenuOpen]=useState(false);
  const [notifOpen,setNotifOpen]=useState(false);
  const notifRef=useRef<HTMLDivElement>(null);
  const unread=notifications.filter((n)=>!n.read).length;

  // Close notification popover on outside click, Escape, or route change
  useEffect(()=>{
    if(!notifOpen) return;
    const onPointer=(e:MouseEvent|TouchEvent)=>{
      if(notifRef.current&&!notifRef.current.contains(e.target as Node)){
        setNotifOpen(false);
      }
    };
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown',onPointer);
    document.addEventListener('touchstart',onPointer);
    window.addEventListener('keydown',onKey);
    return ()=>{
      document.removeEventListener('mousedown',onPointer);
      document.removeEventListener('touchstart',onPointer);
      window.removeEventListener('keydown',onKey);
    };
  },[notifOpen]);

  useEffect(()=>{
    setNotifOpen(false);
    setMenuOpen(false);
  },[pathname]);

  const links=[
    {href:'/dashboard',label:'Dashboard'},
    {href:'/projects',label:'Projects'},
    {href:'/issues',label:'Issues'},
    {href:'/activity',label:'Activity'},
    ...(isSuperAdmin?[{href:'/admin',label:'Admin'}]:[]),
  ];

  const handleLogout=async ()=>{
    setMenuOpen(false);
    try{
      await apiRequest('/auth/logout',{method:'POST',silentError:true});
    }catch(e){
      // clear local session regardless of network failure
    }
    logout();
    qc.clear();
    clearNotifications();
    toast.success('Signed out safely');
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-3">
        <div className="flex min-w-0 items-center gap-3 lg:gap-5">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5 text-sm font-bold tracking-tight text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/40 bg-gradient-to-br from-amber-400 to-amber-600 text-xs font-black text-slate-950 shadow-sm">
              BT
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-sm font-bold tracking-tight">BuildTrack</span>
              <span className="font-mono text-[9px] font-medium uppercase tracking-widest text-amber-400/90">Field OS</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-0.5 md:flex" aria-label="Main navigation">
            {links.map((l)=>(
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm transition ${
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user?(
            <>
              <span
                title={liveConnected?'Real-time SSE connected':'Connecting to live stream'}
                className="hidden items-center gap-1.5 rounded-full border border-slate-800 px-2 py-1 text-[10px] font-medium text-slate-400 lg:inline-flex"
              >
                <span className={`h-2 w-2 rounded-full ${liveConnected?'bg-teal-400 bt-live-dot':'bg-slate-600'}`} />
                {liveConnected?'Live':'Sync'}
              </span>

              <button
                type="button"
                onClick={()=>setPaletteOpen(true)}
                aria-label="Open command palette"
                title="Search (Ctrl+K)"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded border border-slate-700 px-1 text-[10px] text-slate-400 lg:inline">Ctrl+K</kbd>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                title={`Switch to ${theme==='dark'?'light':'dark'} mode`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 transition hover:bg-slate-800"
              >
                {theme==='dark'?(
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                ):(
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                  </svg>
                )}
              </button>

              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  title="Live notifications"
                  onClick={()=>{setNotifOpen((v)=>!v);if(!notifOpen) markAllRead();}}
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 transition hover:bg-slate-800"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {unread>0&&(
                    <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unread>9?'9+':unread}
                    </span>
                  )}
                </button>
                {notifOpen&&(
                  <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs">
                      <span className="font-semibold text-white">Live Notifications</span>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={clearNotifications} className="text-slate-400 hover:text-white">Clear</button>
                        <button type="button" aria-label="Close notifications" onClick={()=>setNotifOpen(false)} className="text-slate-400 hover:text-white">×</button>
                      </div>
                    </div>
                    <ul className="max-h-64 overflow-y-auto divide-y divide-slate-800">
                      {notifications.length===0?(
                        <li className="px-3 py-5 text-center text-xs text-slate-500">No live events yet.</li>
                      ):notifications.map((n)=>(
                        <li key={n.id}>
                          <Link
                            href={n.href||'/activity'}
                            onClick={()=>setNotifOpen(false)}
                            className="block px-3 py-2 text-xs hover:bg-slate-800/60"
                          >
                            <p className="text-slate-200">{n.message}</p>
                            <p className="mt-0.5 text-[10px] text-slate-500">{new Date(n.timestamp).toLocaleTimeString()}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <Link href="/profile" title="Profile & Security" className="hidden items-center gap-1.5 md:inline-flex">
                <Badge label={user.role} tone={user.role==='SA'?'purple':user.role==='PM'?'sky':'emerald'} />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 px-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="hidden sm:inline">Sign out</span>
              </button>

              <button
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={menuOpen}
                onClick={()=>setMenuOpen((v)=>!v)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 md:hidden"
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
        <nav aria-label="Mobile navigation" className="border-t border-slate-800 bg-slate-950 px-4 py-3 md:hidden">
          <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2 text-xs text-slate-400">
            <div>
              <span className="font-medium text-slate-200">{user.name}</span> ({user.email})
            </div>
            <Badge label={user.role} tone={user.role==='SA'?'purple':user.role==='PM'?'sky':'emerald'} />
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
            <Link
              href="/profile"
              onClick={()=>setMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-900 hover:text-white"
            >
              Profile & Security
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
