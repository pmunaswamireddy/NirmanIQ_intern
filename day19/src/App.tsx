import React,{useState,useRef,useCallback} from 'react';
import {Toaster,toast} from 'sonner';
import {ErrorBoundary} from './components/ErrorBoundary';
import {ProjectListSkeleton,TowerGridSkeleton,ActivityLogSkeleton} from './components/Skeletons';
import {EmptyState} from './components/EmptyStates';
import {NewProjectDialog} from './components/NewProjectDialog';
import {useKeyboardShortcuts} from './hooks/use-keyboard-shortcuts';

interface ProjectItem {id:string;name:string;location:string;progress:number;}
interface TowerItem {id:string;name:string;progress:number;}
interface ActivityItem {id:string;text:string;time:string;status:string;}

const INITIAL_PROJECTS:ProjectItem[]=[
  {id:'p1',name:'Skyline Heights',location:'Hyderabad',progress:84},
  {id:'p2',name:'Metro Plaza',location:'Pune',progress:52},
  {id:'p3',name:'Harbor View',location:'Chennai',progress:91},
];
const INITIAL_TOWERS:TowerItem[]=[
  {id:'t1',name:'Tower A',progress:92},
  {id:'t2',name:'Tower B',progress:78},
  {id:'t3',name:'Tower C',progress:54},
  {id:'t4',name:'Tower D',progress:31},
];
const INITIAL_LOGS:ActivityItem[]=[
  {id:'a1',text:'Alex Dev poured Slab 12 on Tower A',time:'10m ago',status:'APPROVED'},
  {id:'a2',text:'Priya SE flagged conduit check on Tower C',time:'1h ago',status:'FLAGGED'},
  {id:'a3',text:'Sam Inspector logged waterproofing on Tower B',time:'3h ago',status:'APPROVED'},
];

const CrashProbe:React.FC<{shouldCrash:boolean;label:string}>=({shouldCrash,label})=>{
  if(shouldCrash) throw new Error(`Simulated render crash in ${label}`);
  return null;
};

export const App:React.FC=()=>{
  const [projects,setProjects]=useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [towers,setTowers]=useState<TowerItem[]>(INITIAL_TOWERS);
  const [logs,setLogs]=useState<ActivityItem[]>(INITIAL_LOGS);
  const [loading,setLoading]=useState(false);
  const [search,setSearch]=useState('');
  const [dialogOpen,setDialogOpen]=useState(false);
  const [crashSection,setCrashSection]=useState<'none'|'projects'|'towers'|'activity'|'page'>('none');

  const searchRef=useRef<HTMLInputElement|null>(null);

  const handleFocusSearch=useCallback(()=>{
    searchRef.current?.focus();
    toast.info('Search focused (Ctrl+K)');
  },[]);

  const handleOpenNew=useCallback(()=>{
    setDialogOpen(true);
  },[]);

  const handleEscape=useCallback(()=>{
    setDialogOpen(false);
  },[]);

  useKeyboardShortcuts({
    onSearch:handleFocusSearch,
    onNewProject:handleOpenNew,
    onEscape:handleEscape,
  });

  const simulateLoading=()=>{
    setLoading(true);
    toast.info('Refreshing site data...');
    setTimeout(()=>{
      setLoading(false);
      toast.success('Site data synced');
    },1000);
  };

  const handleCreateProject=(name:string,location:string)=>{
    const item:ProjectItem={id:`p-${Date.now()}`,name,location,progress:0};
    setProjects((prev)=>[item,...prev]);
    toast.success(`Project "${name}" created`);
  };

  const filteredProjects=projects.filter((p)=>
    p.name.toLowerCase().includes(search.toLowerCase())||p.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6">
      <Toaster theme="dark" position="bottom-right" richColors />
      <CrashProbe shouldCrash={crashSection==='page'} label="Page Root" />

      <header className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs text-blue-400 font-bold uppercase tracking-wider">Day 19 &bull; BuildTrack UX Polish</span>
          <h1 className="text-xl font-bold text-white">Error Boundaries, Skeletons, Empty States & Shortcuts</h1>
          <p className="text-xs text-slate-400">
            Shortcuts: <kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-slate-200">Ctrl+K</kbd> Search &bull;{' '}
            <kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-slate-200">N</kbd> New Project &bull;{' '}
            <kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-slate-200">Esc</kbd> Close Dialog
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="site-search" className="sr-only">Search projects</label>
          <input
            ref={searchRef}
            id="site-search"
            type="search"
            value={search}
            onChange={(e)=>setSearch(e.target.value)}
            placeholder="Search projects (Ctrl+K)..."
            className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button type="button" onClick={()=>setDialogOpen(true)} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded cursor-pointer">
            + New Project (N)
          </button>
          <button type="button" onClick={simulateLoading} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer">
            Simulate Skeleton
          </button>
          <button type="button" onClick={()=>setCrashSection('page')} className="px-3 py-1.5 bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 rounded cursor-pointer">
            Crash Page
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto space-y-6">
        {/* Section 1: Project List */}
        <section aria-labelledby="projects-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="projects-heading" className="text-sm font-bold text-white">1. Project List</h2>
            <div className="flex gap-2 text-[11px]">
              <button type="button" onClick={()=>setProjects(projects.length?[]:INITIAL_PROJECTS)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-300 hover:text-white cursor-pointer">
                {projects.length?'Clear Projects':'Restore Projects'}
              </button>
              <button type="button" onClick={()=>setCrashSection('projects')} className="px-2 py-1 bg-rose-950/60 border border-rose-800 rounded text-rose-300 hover:text-white cursor-pointer">
                Trigger Crash
              </button>
            </div>
          </div>

          <ErrorBoundary scope="component" title="Project List failed" onReset={()=>setCrashSection('none')}>
            <CrashProbe shouldCrash={crashSection==='projects'} label="Project List" />
            {loading?<ProjectListSkeleton />:filteredProjects.length===0?(
              <EmptyState
                icon="projects"
                title={search?'No matching projects':'No projects yet'}
                description={search?`No projects matched "${search}". Try clearing your search or create a new site.`:'Create your first construction project to start tracking towers and slabs.'}
                ctaLabel={search?'Clear Search':'Create Project'}
                onAction={()=>search?setSearch(''):setDialogOpen(true)}
              />
            ):(
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {filteredProjects.map((p)=>(
                  <article key={p.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex justify-between items-center">
                      <h3 className="text-sm font-bold text-white">{p.name}</h3>
                      <span className="text-[11px] font-mono text-emerald-400">{p.progress}%</span>
                    </div>
                    <p className="text-xs text-slate-400">{p.location}</p>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500" style={{width:`${p.progress}%`}} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </ErrorBoundary>
        </section>

        {/* Section 2: Tower Grid */}
        <section aria-labelledby="towers-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="towers-heading" className="text-sm font-bold text-white">2. Tower Grid</h2>
            <div className="flex gap-2 text-[11px]">
              <button type="button" onClick={()=>setTowers(towers.length?[]:INITIAL_TOWERS)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-300 hover:text-white cursor-pointer">
                {towers.length?'Clear Towers':'Restore Towers'}
              </button>
              <button type="button" onClick={()=>setCrashSection('towers')} className="px-2 py-1 bg-rose-950/60 border border-rose-800 rounded text-rose-300 hover:text-white cursor-pointer">
                Trigger Crash
              </button>
            </div>
          </div>

          <ErrorBoundary scope="component" title="Tower Grid failed" onReset={()=>setCrashSection('none')}>
            <CrashProbe shouldCrash={crashSection==='towers'} label="Tower Grid" />
            {loading?<TowerGridSkeleton />:towers.length===0?(
              <EmptyState
                icon="towers"
                title="No towers configured"
                description="Add towers to track floor-by-floor structural progress across your site."
                ctaLabel="Load Sample Towers"
                onAction={()=>{setTowers(INITIAL_TOWERS);toast.success('Towers loaded');}}
              />
            ):(
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {towers.map((t)=>(
                  <article key={t.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h3 className="text-xs font-semibold text-slate-300">{t.name}</h3>
                    <div className="text-xl font-bold text-white font-mono">{t.progress}%</div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{width:`${t.progress}%`}} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </ErrorBoundary>
        </section>

        {/* Section 3: Activity Log */}
        <section aria-labelledby="activity-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="activity-heading" className="text-sm font-bold text-white">3. Activity Log</h2>
            <div className="flex gap-2 text-[11px]">
              <button type="button" onClick={()=>setLogs(logs.length?[]:INITIAL_LOGS)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-slate-300 hover:text-white cursor-pointer">
                {logs.length?'Clear Activity':'Restore Activity'}
              </button>
              <button type="button" onClick={()=>toast.warning('Offline mode: changes queued locally')} className="px-2 py-1 bg-amber-950/60 border border-amber-800 rounded text-amber-300 hover:text-white cursor-pointer">
                Warning Toast
              </button>
            </div>
          </div>

          <ErrorBoundary scope="component" title="Activity Log failed" onReset={()=>setCrashSection('none')}>
            <CrashProbe shouldCrash={crashSection==='activity'} label="Activity Log" />
            {loading?<ActivityLogSkeleton />:logs.length===0?(
              <EmptyState
                icon="activity"
                title="No activity entries yet"
                description="Site inspections, slab pours, and approvals will appear here once recorded."
                ctaLabel="Log Sample Activity"
                onAction={()=>{setLogs(INITIAL_LOGS);toast.success('Activity log restored');}}
              />
            ):(
              <ul className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-900 text-xs">
                {logs.map((l)=>(
                  <li key={l.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-200">{l.text}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{l.time}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-bold">{l.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ErrorBoundary>
        </section>
      </main>

      <NewProjectDialog
        open={dialogOpen}
        onClose={()=>setDialogOpen(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
};
