'use client';
import React,{useState} from 'react';
import {useQuery,keepPreviousData} from '@tanstack/react-query';
import {apiRequest} from '@/lib/api-client';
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
  const [page,setPage]=useState(1);
  const query=useQuery({
    queryKey:['activity',page],
    queryFn:()=>apiRequest<PaginatedActivity>(`/activity?page=${page}&limit=8`),
    placeholderData:keepPreviousData,
  });

  return (
    <AuthGate>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Activity & Audit Trail</h1>
        <p className="text-xs text-slate-400">Event-driven record of project edits, floor updates, and evidence uploads</p>
      </div>

      {query.isLoading?(
        <Skeleton className="h-64" />
      ):query.isError||!query.data?.items.length?(
        <EmptyState title="No activity recorded" description="Actions performed by PM and SE users appear here." />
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
