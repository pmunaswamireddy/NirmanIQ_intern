'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useQuery,useMutation,useQueryClient,keepPreviousData} from '@tanstack/react-query';
import {toast} from 'sonner';
import {apiRequest,apiDownloadCsv,ApiError} from '@/lib/api-client';
import {CreateProjectValues,hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {ProgressBar} from '@/components/ProgressBar';
import {ProgressRing} from '@/components/ProgressRing';
import {CreateProjectForm} from '@/components/CreateProjectForm';

interface ProjectItem {
  id:string;
  name:string;
  location:string;
  status:'PLANNING'|'ACTIVE'|'COMPLETED'|'ON_HOLD';
  progress:number;
  towerCount:number;
  createdAt:string;
}

interface PaginatedProjects {
  items:ProjectItem[];
  page:number;
  limit:number;
  total:number;
  totalPages:number;
}

export default function ProjectsPage(){
  const user=useAuthStore((s)=>s.user);
  const canManage=hasMinRole(user,'PM');
  const qc=useQueryClient();
  const searchRef=useRef<HTMLInputElement>(null);

  const lastSearch=useUiStore((s)=>s.lastSearch);
  const setLastSearch=useUiStore((s)=>s.setLastSearch);

  const [view,setView]=useState<'grid'|'table'>('grid');
  const [searchInput,setSearchInput]=useState(lastSearch);
  const [debouncedSearch,setDebouncedSearch]=useState(lastSearch);
  const [status,setStatus]=useState('ALL');
  const [sort,setSort]=useState<'name'|'progress'|'createdAt'>('name');
  const [page,setPage]=useState(1);
  const [showCreate,setShowCreate]=useState(false);

  useEffect(()=>{
    const t=setTimeout(()=>{
      setDebouncedSearch(searchInput);
      setLastSearch(searchInput);
      setPage(1);
    },250);
    return ()=>clearTimeout(t);
  },[searchInput,setLastSearch]);

  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){
        setShowCreate(false);
      }else if(e.key.toLowerCase()==='n'&&canManage&&document.activeElement?.tagName!=='INPUT'&&document.activeElement?.tagName!=='TEXTAREA'){
        setShowCreate(true);
      }
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[canManage]);

  const query=useQuery({
    queryKey:['projects',debouncedSearch,status,sort,page],
    queryFn:()=>apiRequest<PaginatedProjects>(
      `/projects?search=${encodeURIComponent(debouncedSearch)}&status=${encodeURIComponent(status)}&sort=${sort}&page=${page}&limit=6`,
    ),
    placeholderData:keepPreviousData,
  });

  const createMut=useMutation({
    mutationFn:(values:CreateProjectValues)=>apiRequest('/projects',{method:'POST',body:values}),
    onSuccess:()=>{
      toast.success('Project created');
      setShowCreate(false);
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Failed to create project'),
  });

  const deleteMut=useMutation({
    mutationFn:(id:string)=>apiRequest(`/projects/${id}`,{method:'DELETE'}),
    onSuccess:()=>{
      toast.success('Project deleted');
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Only PM+ can delete projects'),
  });

  const statusTone=(s:ProjectItem['status'])=>{
    if(s==='COMPLETED') return 'emerald' as const;
    if(s==='ACTIVE') return 'sky' as const;
    if(s==='ON_HOLD') return 'amber' as const;
    return 'slate' as const;
  };

  return (
    <AuthGate>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 bt-animate-in">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-amber-400">Sites Directory</p>
          <h1 className="text-2xl font-bold tracking-tight text-white">Projects</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={()=>setView('grid')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${view==='grid'?'bg-slate-800 text-amber-300':'text-slate-400 hover:text-white'}`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={()=>setView('table')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${view==='table'?'bg-slate-800 text-amber-300':'text-slate-400 hover:text-white'}`}
            >
              Table
            </button>
          </div>
          <button
            type="button"
            onClick={()=>apiDownloadCsv('/projects/export/csv','buildtrack-projects.csv').then(()=>toast.success('Projects CSV exported'))}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Export CSV
          </button>
          {canManage&&(
            <button
              type="button"
              onClick={()=>setShowCreate((v)=>!v)}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              {showCreate?'Close Form':'+ New Project'}
            </button>
          )}
        </div>
      </div>

      {showCreate&&canManage&&(
        <Card className="mb-6 border-amber-500/30 bt-animate-in">
          <h2 className="mb-3 text-base font-semibold text-white">Create New Project</h2>
          <CreateProjectForm
            isLoading={createMut.isPending}
            onSubmit={async (values)=>{await createMut.mutateAsync(values);}}
            onCancel={()=>setShowCreate(false)}
          />
        </Card>
      )}

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            ref={searchRef}
            type="search"
            value={searchInput}
            onChange={(e)=>setSearchInput(e.target.value)}
            placeholder="Search by name or location..."
            aria-label="Search projects"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
          />
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e)=>{setStatus(e.target.value);setPage(1);}}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e)=>setSort(e.target.value as typeof sort)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="name">Sort: Name</option>
            <option value="progress">Sort: Progress</option>
            <option value="createdAt">Sort: Created Date</option>
          </select>
        </div>
      </Card>

      {query.isLoading?(
        <Skeleton className="h-64" />
      ):query.isError?(
        <EmptyState
          title="Failed to load projects"
          description="Please retry fetching projects from the API."
          action={<button type="button" onClick={()=>query.refetch()} className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white">Retry</button>}
        />
      ):!query.data?.items.length?(
        <EmptyState title="No matching projects" description="Try clearing your search or status filter." />
      ):(
        <div className="space-y-4 bt-animate-in">
          {view==='grid'?(
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {query.data.items.map((p)=>(
                <Card key={p.id} interactive className="flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge label={p.status} tone={statusTone(p.status)} />
                      <Link href={`/projects/${p.id}`} className="mt-2 block truncate text-lg font-bold text-white hover:text-amber-300">
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-400">{p.location} • {p.towerCount} towers</p>
                    </div>
                    <ProgressRing value={p.progress} size={68} stroke={6} />
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3">
                    <Link href={`/projects/${p.id}`} className="text-xs font-semibold text-amber-400 hover:underline">
                      Inspect Towers →
                    </Link>
                    {canManage&&(
                      <button
                        type="button"
                        onClick={()=>deleteMut.mutate(p.id)}
                        disabled={deleteMut.isPending}
                        className="rounded border border-rose-500/40 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-950/50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          ):(
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Project</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Towers</th>
                    <th className="w-48 px-5 py-3">Progress</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {query.data.items.map((p)=>(
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-white">
                        <Link href={`/projects/${p.id}`} className="hover:text-amber-300">{p.name}</Link>
                      </td>
                      <td className="px-5 py-3 text-slate-300">{p.location}</td>
                      <td className="px-5 py-3"><Badge label={p.status} tone={statusTone(p.status)} /></td>
                      <td className="px-5 py-3 font-mono tabular-nums text-slate-300">{p.towerCount}</td>
                      <td className="px-5 py-3"><ProgressBar value={p.progress} /></td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link href={`/projects/${p.id}`} className="rounded-md bg-slate-800 px-2.5 py-1 text-xs text-amber-300 hover:bg-slate-700">
                            Open
                          </Link>
                          {canManage&&(
                            <button
                              type="button"
                              onClick={()=>deleteMut.mutate(p.id)}
                              disabled={deleteMut.isPending}
                              className="rounded-md border border-rose-500/40 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-950/50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Page {query.data.page} of {query.data.totalPages} ({query.data.total} total)</span>
            <div className="flex gap-2">
              <button type="button" disabled={page<=1} onClick={()=>setPage((p)=>Math.max(1,p-1))} className="rounded-lg border border-slate-700 px-3 py-1.5 disabled:opacity-40">Prev</button>
              <button type="button" disabled={page>=query.data.totalPages} onClick={()=>setPage((p)=>p+1)} className="rounded-lg border border-slate-700 px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}
    </AuthGate>
  );
}
