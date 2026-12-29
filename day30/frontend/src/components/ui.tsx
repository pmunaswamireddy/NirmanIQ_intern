'use client';
import React,{useState} from 'react';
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
  const unread=notifications.filter((n)=>!n.read).length;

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
                className="hidden items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 hover:bg-slate-800 sm:inline-flex"
              >
                <span>Search</span>
                <kbd className="rounded border border-slate-700 px-1 text-[10px] text-slate-400">Ctrl+K</kbd>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                title={`Switch to ${theme==='dark'?'light':'dark'} mode`}
                className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                {theme==='dark'?'Light':'Dark'}
              </button>

              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={()=>{setNotifOpen((v)=>!v);if(!notifOpen) markAllRead();}}
                  className="relative rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  Bell
                  {unread>0&&(
                    <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </button>
                {notifOpen&&(
                  <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs">
                      <span className="font-semibold text-white">Live Notifications</span>
                      <button type="button" onClick={clearNotifications} className="text-slate-400 hover:text-white">Clear</button>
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

              <Link href="/profile" className="hidden items-center gap-1.5 md:inline-flex">
                <Badge label={user.role} tone={user.role==='SA'?'purple':user.role==='PM'?'sky':'emerald'} />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="whitespace-nowrap rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Sign out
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
