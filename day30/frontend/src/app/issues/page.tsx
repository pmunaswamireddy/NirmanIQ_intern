'use client';
import React,{useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {createIssueSchema,CreateIssueValues,hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';

interface IssueItem {
  id:string;
  projectId:string;
  projectName:string;
  towerName:string|null;
  floorNumber:number|null;
  title:string;
  description:string;
  severity:'LOW'|'MEDIUM'|'HIGH'|'CRITICAL';
  status:'OPEN'|'IN_PROGRESS'|'RESOLVED';
  assigneeEmail:string;
  createdBy:string;
  updatedAt:string;
}

export default function IssuesPage(){
  const user=useAuthStore((s)=>s.user);
  const canDelete=hasMinRole(user,'PM');
  const qc=useQueryClient();

  const [status,setStatus]=useState('ALL');
  const [severity,setSeverity]=useState('ALL');
  const [showCreate,setShowCreate]=useState(false);
  const [projectId,setProjectId]=useState('');

  const projectsQuery=useQuery({
    queryKey:['projects-dropdown'],
    queryFn:()=>apiRequest<{items:{id:string;name:string}[]}>('/projects?limit=50'),
  });

  const projectOptions=projectsQuery.data?.items||[];
  const effectiveProjectId=projectOptions.some((p)=>p.id===projectId)?projectId:(projectOptions[0]?.id||'');

  const issuesQuery=useQuery({
    queryKey:['issues',status,severity],
    queryFn:()=>apiRequest<IssueItem[]>(`/issues?status=${status}&severity=${severity}`),
  });

  const form=useForm<CreateIssueValues>({
    resolver:zodResolver(createIssueSchema),
    defaultValues:{title:'',description:'',severity:'MEDIUM',towerName:'',assigneeEmail:'se@example.com'},
  });

  const createMut=useMutation({
    mutationFn:(v:CreateIssueValues)=>apiRequest(`/projects/${effectiveProjectId}/issues`,{method:'POST',body:v}),
    onSuccess:()=>{
      toast.success('Site issue logged');
      form.reset({title:'',description:'',severity:'MEDIUM',towerName:'',assigneeEmail:'se@example.com'});
      setShowCreate(false);
      qc.invalidateQueries({queryKey:['issues']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Failed to create issue'),
  });

  const updateMut=useMutation({
    mutationFn:({id,nextStatus}:{id:string;nextStatus:IssueItem['status']})=>
      apiRequest(`/issues/${id}`,{method:'PATCH',body:{status:nextStatus}}),
    onSuccess:()=>{
      toast.success('Issue status updated');
      qc.invalidateQueries({queryKey:['issues']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Update failed'),
  });

  const deleteMut=useMutation({
    mutationFn:(id:string)=>apiRequest(`/issues/${id}`,{method:'DELETE'}),
    onSuccess:()=>{
      toast.success('Issue deleted');
      qc.invalidateQueries({queryKey:['issues']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(e)=>toast.error(e instanceof ApiError?e.message:'Delete requires PM+'),
  });

  const sevTone=(s:IssueItem['severity'])=>s==='CRITICAL'?'rose':s==='HIGH'?'amber':s==='MEDIUM'?'sky':'slate';

  return (
    <AuthGate>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Site Issues & Snag Tracker</h1>
          <p className="text-xs text-slate-400">Track construction defects, assign engineers, and resolve blockers in real time</p>
        </div>
        <button
          type="button"
          onClick={()=>setShowCreate((v)=>!v)}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
        >
          {showCreate?'Close Form':'+ Log Snag'}
        </button>
      </div>

      {showCreate&&(
        <Card className="mb-5">
          <form onSubmit={form.handleSubmit((v)=>createMut.mutate(v))} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <select value={effectiveProjectId} onChange={(e)=>setProjectId(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
                {projectOptions.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input placeholder="Snag title" {...form.register('title')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              <select {...form.register('severity')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
              <input placeholder="Assignee email" {...form.register('assigneeEmail')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input placeholder="Tower (e.g. Tower B)" {...form.register('towerName')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              <input placeholder="Description" {...form.register('description')} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white sm:col-span-2" />
            </div>
            <button type="submit" disabled={createMut.isPending} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
              Submit Issue
            </button>
          </form>
        </Card>
      )}

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={status} onChange={(e)=>setStatus(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
          <select value={severity} onChange={(e)=>setSeverity(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </Card>

      {issuesQuery.isLoading?<Skeleton className="h-56" />:!issuesQuery.data?.length?(
        <EmptyState title="No matching site issues" description="Zero snags match the selected filter." />
      ):(
        <div className="grid gap-4 md:grid-cols-2">
          {issuesQuery.data.map((i)=>(
            <Card key={i.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge label={i.severity} tone={sevTone(i.severity)} />
                    <Badge label={i.status} tone={i.status==='RESOLVED'?'emerald':i.status==='IN_PROGRESS'?'sky':'amber'} />
                  </div>
                  <span className="text-xs text-slate-400">{i.projectName}{i.towerName?` • ${i.towerName}`:''}</span>
                </div>
                <h2 className="font-semibold text-white">{i.title}</h2>
                <p className="mt-1 text-xs text-slate-400">{i.description}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <span className="text-[11px] text-slate-500">Assignee: {i.assigneeEmail}</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label={`Status for ${i.title}`}
                    value={i.status}
                    onChange={(e)=>updateMut.mutate({id:i.id,nextStatus:e.target.value as IssueItem['status']})}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                  {canDelete&&(
                    <button type="button" onClick={()=>deleteMut.mutate(i.id)} className="rounded border border-rose-500/40 px-2 py-1 text-xs text-rose-300">
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AuthGate>
  );
}
