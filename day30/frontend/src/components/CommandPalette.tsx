'use client';
import React,{useEffect,useMemo,useState} from 'react';
import {useRouter} from 'next/navigation';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from '@/lib/api-client';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';
import {hasMinRole} from '@/lib/schemas';

interface CommandItem {
  id:string;
  label:string;
  hint:string;
  action:()=>void;
}

export function CommandPalette(){
  const router=useRouter();
  const open=useUiStore((s)=>s.paletteOpen);
  const setOpen=useUiStore((s)=>s.setPaletteOpen);
  const toggleTheme=useUiStore((s)=>s.toggleTheme);
  const user=useAuthStore((s)=>s.user);
  const [query,setQuery]=useState('');

  useEffect(()=>{
    if(!open) setQuery('');
  },[open]);

  const projectsQuery=useQuery({
    queryKey:['palette-projects',query],
    queryFn:()=>apiRequest<{items:{id:string;name:string;location:string}[]}>(
      `/projects?search=${encodeURIComponent(query)}&limit=5`,
      {silentError:true},
    ),
    enabled:open&&Boolean(user),
  });

  const items=useMemo<CommandItem[]>(()=>{
    const go=(href:string)=>()=>{setOpen(false);router.push(href);};
    const base:CommandItem[]=[
      {id:'nav-dash',label:'Go to Dashboard',hint:'KPIs & Charts',action:go('/dashboard')},
      {id:'nav-proj',label:'Go to Projects',hint:'Table & Search',action:go('/projects')},
      {id:'nav-issues',label:'Go to Site Issues',hint:'Snag Tracker',action:go('/issues')},
      {id:'nav-activity',label:'Go to Activity Trail',hint:'Audit Log',action:go('/activity')},
      {id:'nav-profile',label:'Account & Security',hint:'Password & Role',action:go('/profile')},
      {id:'act-theme',label:'Toggle Dark / Light Theme',hint:'Appearance',action:()=>{toggleTheme();setOpen(false);}},
    ];
    if(hasMinRole(user,'SA')){
      base.unshift({id:'nav-admin',label:'Super Admin Control Center',hint:'Users & Settings',action:go('/admin')});
    }
    const q=query.trim().toLowerCase();
    const filteredBase=q?base.filter((b)=>b.label.toLowerCase().includes(q)||b.hint.toLowerCase().includes(q)):base;
    const projItems=(projectsQuery.data?.items||[]).map((p)=>({
      id:`p-${p.id}`,
      label:`Project: ${p.name}`,
      hint:p.location,
      action:go(`/projects/${p.id}`),
    }));
    return [...filteredBase,...projItems];
  },[query,projectsQuery.data,user,router,setOpen,toggleTheme]);

  if(!open||!user) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm"
      onClick={()=>setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e)=>e.stopPropagation()}
      >
        <div className="flex items-center border-b border-slate-800 px-4 py-3">
          <svg className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e)=>setQuery(e.target.value)}
            placeholder="Jump to page, project, or action..."
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <kbd className="ml-2 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-400">ESC</kbd>
        </div>

        <ul className="max-h-72 overflow-y-auto divide-y divide-slate-800/60">
          {items.length===0?(
            <li className="px-4 py-6 text-center text-xs text-slate-500">No matching commands or projects.</li>
          ):items.map((item)=>(
            <li key={item.id}>
              <button
                type="button"
                onClick={item.action}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-slate-800"
              >
                <span>{item.label}</span>
                <span className="text-xs text-slate-500">{item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
