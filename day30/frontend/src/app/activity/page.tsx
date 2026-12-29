'use client';
import React,{useState} from 'react';
import {useQuery,keepPreviousData} from '@tanstack/react-query';
import {toast} from 'sonner';
import {apiRequest,apiDownloadCsv} from '@/lib/api-client';
import {hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';

interface ActivityItem {
  id:string;
  actorEmail:string;
  action:string;
  towerName:string|null;
  floorNumber:number|null;
  status:string;
  createdAt:string;
}

interface PaginatedActivity {
  items:ActivityItem[];
  page:number;
  limit:number;
  total:number;
  totalPages:number;
}

export default function ActivityPage(){
  const user=useAuthStore((s)=>s.user);
  const isSa=hasMinRole(user,'SA');
  const [page,setPage]=useState(1);
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('ALL');

  const query=useQuery({
    queryKey:['activity',page,search,status],
    queryFn:()=>apiRequest<PaginatedActivity>(
      `/activity?page=${page}&limit=8&search=${encodeURIComponent(search)}&status=${status}`,
    ),
    placeholderData:keepPreviousData,
  });

  return (
    <AuthGate>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Activity & Audit Trail</h1>
          <p className="text-xs text-slate-400">Live event-driven record of logins, RBAC edits, progress updates, issues, and uploads</p>
        </div>
        {isSa&&(
          <button
            type="button"
            onClick={()=>apiDownloadCsv('/admin/audit/export','buildtrack-audit-log.csv').then(()=>toast.success('Audit CSV exported'))}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Export CSV
          </button>
        )}
      </div>

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="search"
            value={search}
            onChange={(e)=>{setSearch(e.target.value);setPage(1);}}
            placeholder="Filter by action or actor email..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <select
            value={status}
            onChange={(e)=>{setStatus(e.target.value);setPage(1);}}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="ALL">All Event Types</option>
            <option value="COMPLETED">Completed</option>
            <option value="LOGIN">Login</option>
            <option value="ISSUE_OPEN">Issue Open</option>
            <option value="COMMENT">Comment</option>
            <option value="ROLE_CHANGED">Role Changed</option>
            <option value="SETTINGS_UPDATED">Settings Updated</option>
          </select>
        </div>
      </Card>

      {query.isLoading?(
        <Skeleton className="h-64" />
      ):query.isError||!query.data?.items.length?(
        <EmptyState title="No activity recorded" description="Actions performed across BuildTrack appear here automatically." />
      ):(
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {query.data.items.map((a)=>(
                <tr key={a.id} className="hover:bg-slate-800/40">
                  <td className="px-5 py-3 text-slate-200">{a.action}</td>
                  <td className="px-5 py-3 text-slate-400">{a.actorEmail}</td>
                  <td className="px-5 py-3 text-slate-400">
                    {a.towerName?`${a.towerName}${a.floorNumber?` • F${a.floorNumber}`:''}`:'—'}
                  </td>
                  <td className="px-5 py-3"><Badge label={a.status} tone={a.status==='COMPLETED'?'emerald':'slate'} /></td>
                  <td className="px-5 py-3 text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
            <span>Page {query.data.page} of {query.data.totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page<=1} onClick={()=>setPage((p)=>Math.max(1,p-1))} className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40">Prev</button>
              <button type="button" disabled={page>=query.data.totalPages} onClick={()=>setPage((p)=>p+1)} className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40">Next</button>
            </div>
          </div>
        </Card>
      )}
    </AuthGate>
  );
}
