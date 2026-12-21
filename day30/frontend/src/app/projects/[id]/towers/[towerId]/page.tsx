'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {updateFloorSchema} from '@/lib/schemas';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {ProgressBar} from '@/components/ProgressBar';

interface FloorItem {
  id:string;
  floorNumber:number;
  completionPercentage:number;
  status:'NOT_STARTED'|'IN_PROGRESS'|'COMPLETED';
  updatedAt:string;
}

interface TowerDetail {
  id:string;
  projectId:string;
  projectName:string;
  name:string;
  progress:number;
  riskLevel:0|1|2;
  floors:FloorItem[];
}

export default function TowerDetailPage(){
  const params=useParams();
  const projectId=String(params?.id||'');
  const towerId=String(params?.towerId||'');
  const qc=useQueryClient();
  const [drafts,setDrafts]=useState<Record<string,string>>({});

  const query=useQuery({
    queryKey:['tower',towerId],
    queryFn:()=>apiRequest<TowerDetail>(`/towers/${towerId}`),
    enabled:Boolean(towerId),
  });

  const updateMut=useMutation({
    mutationFn:({floorId,pct}:{floorId:string;pct:number})=>
      apiRequest(`/floors/${floorId}/progress`,{method:'PATCH',body:{completionPercentage:pct}}),
    onSuccess:()=>{
      toast.success('Floor progress updated — project average recalculated');
      qc.invalidateQueries({queryKey:['tower',towerId]});
      qc.invalidateQueries({queryKey:['project',projectId]});
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
      qc.invalidateQueries({queryKey:['activity']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Update failed'),
  });

  const submitFloor=(floor:FloorItem)=>{
    const raw=drafts[floor.id]??String(floor.completionPercentage);
    const parsed=updateFloorSchema.safeParse({completionPercentage:raw});
    if(!parsed.success){
      toast.error(parsed.error.issues[0]?.message||'Enter a value between 0 and 100');
      return;
    }
    updateMut.mutate({floorId:floor.id,pct:parsed.data.completionPercentage});
  };

  return (
    <AuthGate>
      <div className="mb-4">
        <Link href={`/projects/${projectId}`} className="text-xs text-sky-400 hover:underline">← Back to Project</Link>
      </div>

      {query.isLoading?(
        <Skeleton className="h-64" />
      ):query.isError||!query.data?(
        <EmptyState title="Tower not found" description="Unable to load tower floors." />
      ):(
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-400">{query.data.projectName}</p>
                <h1 className="text-2xl font-bold text-white">{query.data.name}</h1>
              </div>
              <Badge
                label={query.data.riskLevel===2?'Critical':query.data.riskLevel===1?'At Risk':'On Track'}
                tone={query.data.riskLevel===2?'rose':query.data.riskLevel===1?'amber':'emerald'}
              />
            </div>
            <div className="mt-4 max-w-md">
              <ProgressBar value={query.data.progress} label="Tower Average Progress" />
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            {query.data.floors.map((f)=>(
              <Card key={f.id}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold text-white">Floor {f.floorNumber}</h2>
                  <Badge label={f.status} tone={f.status==='COMPLETED'?'emerald':f.status==='IN_PROGRESS'?'sky':'slate'} />
                </div>
                <ProgressBar value={f.completionPercentage} />
                <div className="mt-4 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    aria-label={`Floor ${f.floorNumber} progress`}
                    value={drafts[f.id]??String(f.completionPercentage)}
                    onChange={(e)=>setDrafts((d)=>({...d,[f.id]:e.target.value}))}
                    className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                  <button
                    type="button"
                    disabled={updateMut.isPending}
                    onClick={()=>submitFloor(f)}
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    Update Progress
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </AuthGate>
  );
}
