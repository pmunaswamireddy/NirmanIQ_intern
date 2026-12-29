'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {createTowerSchema,CreateTowerValues,hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {ProgressBar} from '@/components/ProgressBar';

interface TowerSummary {
  id:string;
  name:string;
  riskLevel:0|1|2;
  progress:number;
  floorCount:number;
}

interface ProjectDetail {
  id:string;
  name:string;
  location:string;
  status:string;
  progress:number;
  towerCount:number;
  towers:TowerSummary[];
}

interface EvidenceItem {
  id:string;
  filename:string;
  mimeType:string;
  kind:'video'|'evidence';
  offset:number;
  totalSize:number;
  status:'uploading'|'uploaded'|'processing'|'processed';
  storageUrl:string;
  thumbnailUrl?:string;
}

export default function ProjectDetailPage(){
  const params=useParams();
  const projectId=String(params?.id||'');
  const user=useAuthStore((s)=>s.user);
  const canManage=hasMinRole(user,'PM');
  const qc=useQueryClient();

  const [uploading,setUploading]=useState(false);
  const [uploadPct,setUploadPct]=useState(0);

  const projectQuery=useQuery({
    queryKey:['project',projectId],
    queryFn:()=>apiRequest<ProjectDetail>(`/projects/${projectId}`),
    enabled:Boolean(projectId),
  });

  const evidenceQuery=useQuery({
    queryKey:['evidence',projectId],
    queryFn:()=>apiRequest<EvidenceItem[]>(`/projects/${projectId}/evidence`),
    enabled:Boolean(projectId),
  });

  const towerForm=useForm<CreateTowerValues>({
    resolver:zodResolver(createTowerSchema),
    defaultValues:{name:'',floorCount:4},
  });

  const addTowerMut=useMutation({
    mutationFn:(v:CreateTowerValues)=>apiRequest(`/projects/${projectId}/towers`,{method:'POST',body:v}),
    onSuccess:()=>{
      toast.success('Tower added');
      towerForm.reset({name:'',floorCount:4});
      qc.invalidateQueries({queryKey:['project',projectId]});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Failed to add tower'),
  });

  // Simulated chunked tus.io upload flow (2 chunks with Upload-Offset header)
  const handleFileUpload=async (e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];
    if(!file) return;
    setUploading(true);
    setUploadPct(10);
    try{
      const kind=file.type.startsWith('video/')?'video':'evidence';
      const init=await apiRequest<EvidenceItem>(`/projects/${projectId}/evidence/upload`,{
        method:'POST',
        body:{filename:file.name,mimeType:file.type||'image/jpeg',kind,totalSize:Math.max(1,file.size)},
      });
      const half=Math.ceil(init.totalSize/2);
      await apiRequest(`/projects/${projectId}/evidence/upload/${init.id}`,{
        method:'PATCH',
        headers:{'Upload-Offset':'0'},
        body:{chunkSize:half},
      });
      const remaining=init.totalSize-half;
      if(remaining>0){
        setUploadPct(55);
        await apiRequest(`/projects/${projectId}/evidence/upload/${init.id}`,{
          method:'PATCH',
          headers:{'Upload-Offset':String(half)},
          body:{chunkSize:remaining},
        });
      }
      setUploadPct(100);
      toast.success(`Uploaded ${init.filename} — queued for processing`);
      setTimeout(()=>qc.invalidateQueries({queryKey:['evidence',projectId]}),200);
    }catch(err){
      toast.error(err instanceof ApiError?err.message:'Upload rejected');
    }finally{
      setUploading(false);
      e.target.value='';
    }
  };

  const riskBadge=(r:0|1|2)=>r===2?{label:'Critical',tone:'rose' as const}:r===1?{label:'At Risk',tone:'amber' as const}:{label:'On Track',tone:'emerald' as const};

  return (
    <AuthGate>
      <div className="mb-4">
        <Link href="/projects" className="text-xs text-sky-400 hover:underline">← Back to Projects</Link>
      </div>

      {projectQuery.isLoading?(
        <Skeleton className="h-64" />
      ):projectQuery.isError||!projectQuery.data?(
        <EmptyState title="Project not found" description="It may have been removed or the ID is invalid." />
      ):(
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-white">{projectQuery.data.name}</h1>
                <p className="text-sm text-slate-400">{projectQuery.data.location} • {projectQuery.data.towerCount} Towers</p>
              </div>
              <Badge label={projectQuery.data.status} tone="sky" />
            </div>
            <div className="mt-4 max-w-md">
              <ProgressBar value={projectQuery.data.progress} label="Overall Project Completion" />
            </div>
          </Card>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-white">Towers</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projectQuery.data.towers.map((t)=>{
                const risk=riskBadge(t.riskLevel);
                return (
                  <Link key={t.id} href={`/projects/${projectId}/towers/${t.id}`}>
                    <Card className="h-full transition hover:border-sky-500/60">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="font-semibold text-white">{t.name}</h3>
                        <Badge label={risk.label} tone={risk.tone} />
                      </div>
                      <p className="mb-3 text-xs text-slate-400">{t.floorCount} floors tracked</p>
                      <ProgressBar value={t.progress} />
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>

          {canManage&&(
            <Card>
              <h3 className="mb-3 text-sm font-semibold text-white">Add Tower (PM+)</h3>
              <form
                onSubmit={towerForm.handleSubmit((v)=>addTowerMut.mutate(v))}
                className="flex flex-wrap items-end gap-3"
                noValidate
              >
                <div>
                  <label htmlFor="tower-name" className="mb-1 block text-xs text-slate-400">Tower Name</label>
                  <input
                    id="tower-name"
                    {...towerForm.register('name')}
                    placeholder="Tower F"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label htmlFor="tower-floors" className="mb-1 block text-xs text-slate-400">Floors</label>
                  <input
                    id="tower-floors"
                    type="number"
                    min={1}
                    max={60}
                    {...towerForm.register('floorCount')}
                    className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addTowerMut.isPending}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                  Add Tower
                </button>
              </form>
            </Card>
          )}

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Site Evidence Uploads (Resumable Chunked)</h3>
                <p className="text-xs text-slate-400">Allowed: .jpg, .png, .pdf (10 MB) or .mp4, .webm (15 MB)</p>
              </div>
              <label className="cursor-pointer rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20">
                {uploading?'Uploading...':'Upload Evidence'}
                <input type="file" className="sr-only" onChange={handleFileUpload} accept=".jpg,.jpeg,.png,.pdf,.mp4,.webm" disabled={uploading} />
              </label>
            </div>
            {uploading&&<div className="mb-3"><ProgressBar value={uploadPct} label="Chunk Upload" /></div>}
            {!evidenceQuery.data?.length?(
              <p className="text-xs text-slate-500">No evidence uploaded for this project yet.</p>
            ):(
              <ul className="divide-y divide-slate-800 text-sm">
                {evidenceQuery.data.map((item)=>(
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-slate-200">{item.filename}</p>
                      <p className="text-xs text-slate-500">{item.mimeType} • {item.totalSize} bytes</p>
                    </div>
                    <Badge
                      label={item.status}
                      tone={item.status==='processed'?'emerald':item.status==='processing'?'amber':'sky'}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AuthGate>
  );
}
