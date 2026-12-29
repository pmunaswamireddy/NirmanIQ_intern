'use client';
import React,{useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,apiDownloadCsv,ApiError} from '@/lib/api-client';
import {ALL_ROLES,RoleCode,adminCreateUserSchema,AdminCreateUserValues,hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';

interface SafeUser {
  id:string;
  name:string;
  email:string;
  role:RoleCode;
  active:boolean;
  hasActiveSession:boolean;
  lastLoginAt:string|null;
  failedLogins:number;
  lockedUntil:string|null;
  createdAt:string;
}

interface PlatformSettings {
  maintenanceMode:boolean;
  maintenanceMessage:string;
  allowSelfRegistration:boolean;
  maxUploadMb:number;
  lockoutThreshold:number;
  defaultRiskThreshold:number;
}

interface SystemHealth {
  nodeVersion:string;
  uptimeSeconds:number;
  memoryHeapMb:number;
  memoryRssMb:number;
  dashboardCacheWarm:boolean;
  sseSubscribers:number;
  infrastructure?:{persistence:string;queue:string;storage:string};
  queueStats?:{pendingJobs:number;processedJobs:number};
  counts:Record<string,number>;
  timestamp:string;
}

export default function AdminPage(){
  const currentUser=useAuthStore((s)=>s.user);
  const isSa=hasMinRole(currentUser,'SA');
  const qc=useQueryClient();

  const [tab,setTab]=useState<'users'|'settings'|'sessions'|'system'>('users');
  const [search,setSearch]=useState('');
  const [roleFilter,setRoleFilter]=useState('ALL');
  const [showCreate,setShowCreate]=useState(false);
  const [resetTarget,setResetTarget]=useState<SafeUser|null>(null);
  const [resetPass,setResetPass]=useState('');

  const usersQuery=useQuery({
    queryKey:['admin-users',search,roleFilter],
    queryFn:()=>apiRequest<SafeUser[]>(`/admin/users?search=${encodeURIComponent(search)}&role=${roleFilter}`),
    enabled:isSa&&tab==='users',
  });

  const settingsQuery=useQuery({
    queryKey:['admin-settings'],
    queryFn:()=>apiRequest<PlatformSettings>('/admin/settings'),
    enabled:isSa&&tab==='settings',
  });

  const sessionsQuery=useQuery({
    queryKey:['admin-sessions'],
    queryFn:()=>apiRequest<{activeCount:number;sessions:SafeUser[]}>('/admin/sessions'),
    enabled:isSa&&tab==='sessions',
  });

  const systemQuery=useQuery({
    queryKey:['admin-system'],
    queryFn:()=>apiRequest<SystemHealth>('/admin/system'),
    enabled:isSa&&tab==='system',
    refetchInterval:10000,
  });

  const createForm=useForm<AdminCreateUserValues>({
    resolver:zodResolver(adminCreateUserSchema),
    defaultValues:{name:'',email:'',password:'',role:'PE'},
  });

  const refreshAdmin=()=>{
    qc.invalidateQueries({queryKey:['admin-users']});
    qc.invalidateQueries({queryKey:['admin-sessions']});
    qc.invalidateQueries({queryKey:['admin-system']});
    qc.invalidateQueries({queryKey:['activity']});
  };

  const createMut=useMutation({
    mutationFn:(v:AdminCreateUserValues)=>apiRequest('/admin/users',{method:'POST',body:v}),
    onSuccess:()=>{
      toast.success('User account provisioned');
      createForm.reset({name:'',email:'',password:'',role:'PE'});
      setShowCreate(false);
      refreshAdmin();
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Failed to create user'),
  });

  const roleMut=useMutation({
    mutationFn:({id,role}:{id:string;role:RoleCode})=>apiRequest(`/admin/users/${id}/role`,{method:'PATCH',body:{role}}),
    onSuccess:()=>{toast.success('Role updated');refreshAdmin();},
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Role update blocked'),
  });

  const statusMut=useMutation({
    mutationFn:({id,active}:{id:string;active:boolean})=>apiRequest(`/admin/users/${id}/status`,{method:'PATCH',body:{active}}),
    onSuccess:(_r,v)=>{toast.success(v.active?'User activated':'User suspended & session revoked');refreshAdmin();},
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Status update blocked'),
  });

  const unlockMut=useMutation({
    mutationFn:(id:string)=>apiRequest(`/admin/users/${id}/unlock`,{method:'POST'}),
    onSuccess:()=>{toast.success('Account unlocked');refreshAdmin();},
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Unlock failed'),
  });

  const revokeMut=useMutation({
    mutationFn:(id:string)=>apiRequest(`/admin/users/${id}/revoke-sessions`,{method:'POST'}),
    onSuccess:()=>{toast.success('Active sessions revoked');refreshAdmin();},
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Revoke failed'),
  });

  const resetMut=useMutation({
    mutationFn:({id,newPassword}:{id:string;newPassword:string})=>
      apiRequest(`/admin/users/${id}/reset-password`,{method:'POST',body:{newPassword}}),
    onSuccess:()=>{
      toast.success('Password reset & sessions revoked');
      setResetTarget(null);
      setResetPass('');
      refreshAdmin();
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Reset failed'),
  });

  const settingsMut=useMutation({
    mutationFn:(patch:Partial<PlatformSettings>)=>apiRequest('/admin/settings',{method:'PATCH',body:patch}),
    onSuccess:()=>{
      setDraftSettings(null);
      toast.success('Platform settings saved & broadcast live');
      qc.invalidateQueries({queryKey:['admin-settings']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
      qc.invalidateQueries({queryKey:['projects']});
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Failed to update settings'),
  });

  const [draftSettings,setDraftSettings]=useState<PlatformSettings|null>(null);
  const effectiveSettings=draftSettings||settingsQuery.data||null;

  if(!isSa){
    return (
      <AuthGate>
        <EmptyState
          title="Super Admin access required"
          description="Only accounts with the SA role can access user management, platform feature flags, and system telemetry."
        />
      </AuthGate>
    );
  }

  return (
    <AuthGate>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-purple-400">Super Admin Control Center</p>
          <h1 className="text-2xl font-bold text-white">Platform Administration</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={()=>apiDownloadCsv('/admin/audit/export','buildtrack-audit-log.csv').then(()=>toast.success('Audit CSV downloaded'))}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Export Audit CSV
          </button>
          <button
            type="button"
            onClick={()=>{setTab('users');setShowCreate((v)=>!v);}}
            className="rounded-lg bg-purple-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-400"
          >
            {showCreate?'Close Form':'+ Provision User'}
          </button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {(['users','settings','sessions','system'] as const).map((t)=>(
          <button
            key={t}
            type="button"
            onClick={()=>setTab(t)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition ${
              tab===t?'bg-purple-500/20 text-purple-300 border border-purple-500/40':'text-slate-400 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {showCreate&&tab==='users'&&(
        <Card className="mb-5 border-purple-500/30">
          <h2 className="mb-3 text-sm font-semibold text-white">Provision New User (Any Role)</h2>
          <form onSubmit={createForm.handleSubmit((v)=>createMut.mutate(v))} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" noValidate>
            <input placeholder="Full Name" {...createForm.register('name')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="email" placeholder="user@example.com" {...createForm.register('email')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="password" placeholder="Temp Password (8+)" {...createForm.register('password')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <select {...createForm.register('role')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
              {ALL_ROLES.map((r)=><option key={r} value={r}>{r}</option>)}
            </select>
            <button type="submit" disabled={createMut.isPending} className="rounded-lg bg-purple-500 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-400 disabled:opacity-50">
              Create
            </button>
          </form>
        </Card>
      )}

      {tab==='users'&&(
        <div className="space-y-4">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="search"
                value={search}
                onChange={(e)=>setSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <select
                value={roleFilter}
                onChange={(e)=>setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="ALL">All Roles</option>
                {ALL_ROLES.map((r)=><option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </Card>

          {usersQuery.isLoading?<Skeleton className="h-64" />:(
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(usersQuery.data||[]).map((u)=>{
                    const locked=Boolean(u.lockedUntil&&new Date(u.lockedUntil).getTime()>Date.now());
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">{u.name}</p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Role for ${u.email}`}
                            value={u.role}
                            onChange={(e)=>roleMut.mutate({id:u.id,role:e.target.value as RoleCode})}
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          >
                            {ALL_ROLES.map((r)=><option key={r} value={r}>{r}</option>)}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <Badge label={u.active?'Active':'Suspended'} tone={u.active?'emerald':'rose'} />
                            {locked&&<Badge label="Locked" tone="amber" />}
                            {u.hasActiveSession&&<Badge label="Online" tone="sky" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {u.lastLoginAt?new Date(u.lastLoginAt).toLocaleString():'Never'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {locked&&(
                              <button type="button" onClick={()=>unlockMut.mutate(u.id)} className="rounded border border-amber-500/40 px-2 py-1 text-xs text-amber-300">
                                Unlock
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={()=>{setResetTarget(u);setResetPass('');}}
                              className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
                            >
                              Reset Pass
                            </button>
                            <button
                              type="button"
                              onClick={()=>statusMut.mutate({id:u.id,active:!u.active})}
                              className={`rounded border px-2 py-1 text-xs ${u.active?'border-rose-500/40 text-rose-300':'border-emerald-500/40 text-emerald-300'}`}
                            >
                              {u.active?'Suspend':'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}

          {resetTarget&&(
            <Card className="border-amber-500/40">
              <h3 className="text-sm font-semibold text-white">Reset Password for {resetTarget.email}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  type="password"
                  value={resetPass}
                  onChange={(e)=>setResetPass(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <button
                  type="button"
                  disabled={resetPass.length<8||resetMut.isPending}
                  onClick={()=>resetMut.mutate({id:resetTarget.id,newPassword:resetPass})}
                  className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
                >
                  Confirm Reset
                </button>
                <button type="button" onClick={()=>setResetTarget(null)} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300">
                  Cancel
                </button>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab==='settings'&&(
        !effectiveSettings?<Skeleton className="h-64" />:(
          <Card className="max-w-2xl space-y-5">
            <h2 className="text-base font-semibold text-white">Feature Flags & Security Policies</h2>
            <label className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-200">Maintenance Mode</p>
                <p className="text-xs text-slate-400">Blocks non-SA writes globally and broadcasts a live banner via SSE.</p>
              </div>
              <input
                type="checkbox"
                checked={effectiveSettings.maintenanceMode}
                onChange={(e)=>setDraftSettings({...effectiveSettings,maintenanceMode:e.target.checked})}
                className="h-4 w-4 accent-purple-500"
              />
            </label>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Maintenance Banner Message</label>
              <input
                type="text"
                value={effectiveSettings.maintenanceMessage}
                onChange={(e)=>setDraftSettings({...effectiveSettings,maintenanceMessage:e.target.value})}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <label className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-200">Allow Self-Registration</p>
                <p className="text-xs text-slate-400">Disables public sign-up tab on /login when unchecked.</p>
              </div>
              <input
                type="checkbox"
                checked={effectiveSettings.allowSelfRegistration}
                onChange={(e)=>setDraftSettings({...effectiveSettings,allowSelfRegistration:e.target.checked})}
                className="h-4 w-4 accent-purple-500"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Max Upload (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={effectiveSettings.maxUploadMb}
                  onChange={(e)=>setDraftSettings({...effectiveSettings,maxUploadMb:Number(e.target.value)||15})}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Lockout Attempts</label>
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={effectiveSettings.lockoutThreshold}
                  onChange={(e)=>setDraftSettings({...effectiveSettings,lockoutThreshold:Number(e.target.value)||5})}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Critical Risk (&lt;%)</label>
                <input
                  type="number"
                  min={5}
                  max={55}
                  value={effectiveSettings.defaultRiskThreshold}
                  onChange={(e)=>setDraftSettings({...effectiveSettings,defaultRiskThreshold:Number(e.target.value)||25})}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={settingsMut.isPending}
              onClick={()=>settingsMut.mutate(effectiveSettings)}
              className="rounded-lg bg-purple-500 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-400 disabled:opacity-50"
            >
              Save & Broadcast Settings
            </button>
          </Card>
        )
      )}

      {tab==='sessions'&&(
        sessionsQuery.isLoading?<Skeleton className="h-48" />:(
          <Card>
            <h2 className="mb-3 text-base font-semibold text-white">Active Sessions ({sessionsQuery.data?.activeCount||0})</h2>
            {!sessionsQuery.data?.sessions.length?(
              <p className="text-xs text-slate-500">No active refresh sessions right now.</p>
            ):(
              <ul className="divide-y divide-slate-800 text-sm">
                {sessionsQuery.data.sessions.map((s)=>(
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-white">{s.name} <span className="text-xs text-slate-400">({s.email})</span></p>
                      <p className="text-xs text-slate-500">Last login: {s.lastLoginAt?new Date(s.lastLoginAt).toLocaleString():'—'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge label={s.role} tone="sky" />
                      <button type="button" onClick={()=>revokeMut.mutate(s.id)} className="rounded border border-rose-500/40 px-2.5 py-1 text-xs text-rose-300">
                        Force Sign-Out
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      )}

      {tab==='system'&&(
        systemQuery.isLoading||!systemQuery.data?<Skeleton className="h-64" />:(
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <p className="text-xs text-slate-400">Node Runtime</p>
                <p className="mt-1 text-xl font-bold text-white">{systemQuery.data.nodeVersion}</p>
              </Card>
              <Card>
                <p className="text-xs text-slate-400">Process Uptime</p>
                <p className="mt-1 text-xl font-bold text-emerald-400">{systemQuery.data.uptimeSeconds}s</p>
              </Card>
              <Card>
                <p className="text-xs text-slate-400">Heap / RSS Memory</p>
                <p className="mt-1 text-xl font-bold text-sky-400">{systemQuery.data.memoryHeapMb} / {systemQuery.data.memoryRssMb} MB</p>
              </Card>
              <Card>
                <p className="text-xs text-slate-400">Live SSE Subscribers</p>
                <p className="mt-1 text-xl font-bold text-purple-400">{systemQuery.data.sseSubscribers}</p>
              </Card>
            </div>
            {systemQuery.data.infrastructure&&(
              <Card>
                <h2 className="mb-3 text-sm font-semibold text-white">Connected Infrastructure</h2>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge
                    label={`DB: ${systemQuery.data.infrastructure.persistence}`}
                    tone={systemQuery.data.infrastructure.persistence==='postgresql'?'emerald':'amber'}
                  />
                  <Badge
                    label={`Queue: ${systemQuery.data.infrastructure.queue}`}
                    tone={systemQuery.data.infrastructure.queue==='redis'?'emerald':'amber'}
                  />
                  <Badge
                    label={`Storage: ${systemQuery.data.infrastructure.storage}`}
                    tone={systemQuery.data.infrastructure.storage==='minio'?'emerald':'amber'}
                  />
                  {systemQuery.data.queueStats&&(
                    <Badge
                      label={`Jobs: ${systemQuery.data.queueStats.pendingJobs} pending / ${systemQuery.data.queueStats.processedJobs} done`}
                      tone="sky"
                    />
                  )}
                </div>
              </Card>
            )}
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Entity Telemetry</h2>
                <Badge label={systemQuery.data.dashboardCacheWarm?'Dashboard Cache Warm':'Cache Cold'} tone={systemQuery.data.dashboardCacheWarm?'emerald':'amber'} />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {Object.entries(systemQuery.data.counts).map(([k,v])=>(
                  <div key={k} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <p className="text-[11px] uppercase text-slate-400">{k}</p>
                    <p className="mt-1 text-lg font-bold text-white">{v}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )
      )}
    </AuthGate>
  );
}
