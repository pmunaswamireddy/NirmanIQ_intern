import React,{useState} from 'react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Toaster,toast} from 'sonner';
import {useAuthStore,AuthUser} from './stores/auth.store';
import {apiClient} from './lib/api-client';
import {useDashboardStats,useProjects,useProject,useCreateProject,useUpdateProject} from './hooks/use-projects';

const queryClient=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}});

const LoginScreen:React.FC=()=>{
  const login=useAuthStore((s)=>s.login);
  const [email,setEmail]=useState('pm@example.com');
  const [password,setPassword]=useState('Password123!');
  const [err,setErr]=useState('');

  const handleSubmit=async(e:React.FormEvent)=>{
    e.preventDefault();
    setErr('');
    try{
      const res=await apiClient.post<{accessToken:string;refreshToken:string;user:AuthUser}>('/auth/login',{email,password});
      login(res.accessToken,res.refreshToken,res.user);
      toast.success(`Signed in as ${res.user.name}`);
    }catch(error:any){
      setErr(error.message||'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
        <h1 className="text-base font-bold text-white">BuildTrack Full-Stack Login</h1>
        <p className="text-slate-400">Connects to NestJS API (:3026) via Fetch ApiClient</p>
        <div className="flex gap-2">
          <button type="button" onClick={()=>setEmail('pm@example.com')} className="flex-1 py-1 bg-slate-800 rounded text-slate-200 cursor-pointer">PM Demo</button>
          <button type="button" onClick={()=>setEmail('se@example.com')} className="flex-1 py-1 bg-slate-800 rounded text-slate-200 cursor-pointer">SE Demo</button>
        </div>
        <input value={email} onChange={(e)=>setEmail(e.target.value)} className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-white" />
        <input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-white" />
        {err&&<p className="text-rose-400">{err}</p>}
        <button type="submit" className="w-full py-2 bg-blue-600 hover:bg-blue-500 rounded font-bold text-white cursor-pointer">Sign In</button>
      </form>
    </div>
  );
};

const DashboardScreen:React.FC=()=>{
  const {user,logout}=useAuthStore();
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(1);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [newName,setNewName]=useState('');
  const [newLoc,setNewLoc]=useState('Hyderabad');

  const stats=useDashboardStats(true);
  const list=useProjects({page,search},true);
  const detail=useProject(selectedId);
  const createMut=useCreateProject();
  const updateMut=useUpdateProject();

  const handleCreate=(e:React.FormEvent)=>{
    e.preventDefault();
    if(newName.trim().length<3) return;
    createMut.mutate({name:newName.trim(),location:newLoc,towerCount:2},{onSuccess:()=>setNewName('')});
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-5 text-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-blue-400 font-bold uppercase">Day 26 &bull; Full-Stack Integration</span>
          <h1 className="text-lg font-bold text-white">Dashboard &amp; Projects ({user?.name} - {user?.role})</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={()=>apiClient.get('/simulate-500').catch(()=>{})} className="px-3 py-1.5 bg-rose-950 border border-rose-800 text-rose-300 rounded cursor-pointer">
            Test 500 Toast
          </button>
          <button type="button" onClick={logout} className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded cursor-pointer">Logout</button>
        </div>
      </header>

      {/* Dashboard Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl"><span className="text-slate-400">Projects</span><div className="text-2xl font-bold text-white">{stats.data?.totalProjects??'-'}</div></div>
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl"><span className="text-slate-400">Towers</span><div className="text-2xl font-bold text-white">{stats.data?.totalTowers??'-'}</div></div>
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl"><span className="text-slate-400">Avg Progress</span><div className="text-2xl font-bold text-emerald-400">{stats.data?.avgProgress??0}%</div></div>
      </div>

      {/* Create Project Form */}
      <form onSubmit={handleCreate} className="flex flex-wrap gap-2 bg-slate-900 border border-slate-800 p-3 rounded-xl">
        <input value={newName} onChange={(e)=>setNewName(e.target.value)} placeholder="New project name..." className="flex-1 p-2 bg-slate-950 border border-slate-700 rounded text-white" />
        <input value={newLoc} onChange={(e)=>setNewLoc(e.target.value)} placeholder="Location" className="w-36 p-2 bg-slate-950 border border-slate-700 rounded text-white" />
        <button type="submit" disabled={createMut.isPending} className="px-4 py-2 bg-blue-600 rounded font-bold text-white cursor-pointer">
          {createMut.isPending?'Saving...':'+ Create'}
        </button>
      </form>

      {/* Search + Project List */}
      <input value={search} onChange={(e)=>{setSearch(e.target.value);setPage(1);}} placeholder="Search projects..." className="w-full p-2 bg-slate-900 border border-slate-800 rounded text-white" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(list.data?.data||[]).map((p)=>(
          <div key={p.id} className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
            <div className="flex justify-between font-bold text-white"><span>{p.name}</span><span>{p.progress}%</span></div>
            <p className="text-slate-400">{p.location} &bull; {p.status}</p>
            <div className="flex gap-2">
              <button type="button" onClick={()=>setSelectedId(p.id)} className="text-blue-400 underline cursor-pointer">Inspect</button>
              <button type="button" onClick={()=>updateMut.mutate({id:p.id,progress:100,status:'COMPLETED'})} className="text-emerald-400 underline cursor-pointer">Mark 100%</button>
            </div>
          </div>
        ))}
      </div>

      {detail.data&&(
        <div className="p-4 bg-slate-900 border border-blue-500/40 rounded-xl flex justify-between items-center">
          <div><strong className="text-white">{detail.data.name}</strong> ({detail.data.location}) &mdash; Progress: {detail.data.progress}%</div>
          <button type="button" onClick={()=>setSelectedId(null)} className="text-slate-400 underline cursor-pointer">Close</button>
        </div>
      )}
    </div>
  );
};

export const App:React.FC=()=>{
  const isAuthenticated=useAuthStore((s)=>s.isAuthenticated);
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster theme="dark" position="bottom-right" richColors />
      {isAuthenticated?<DashboardScreen />:<LoginScreen />}
    </QueryClientProvider>
  );
};
