'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,apiDownloadFile,ApiError} from '@/lib/api-client';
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
  const [editingTowerId,setEditingTowerId]=useState<string|null>(null);
  const [towerDraftName,setTowerDraftName]=useState('');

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

  const renameTowerMut=useMutation({
    mutationFn:({id,name}:{id:string;name:string})=>
      apiRequest(`/towers/${id}`,{method:'PATCH',body:{name}}),
    onSuccess:()=>{
      toast.success('Tower renamed');
      setEditingTowerId(null);
      qc.invalidateQueries({queryKey:['project',projectId]});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Rename failed'),
  });

  const deleteTowerMut=useMutation({
    mutationFn:(id:string)=>apiRequest(`/towers/${id}`,{method:'DELETE'}),
    onSuccess:()=>{
      toast.success('Tower deleted');
      qc.invalidateQueries({queryKey:['project',projectId]});
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['dashboard-stats']});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Delete failed'),
  });

  // Real chunked binary upload (256 KB base64 slices stored in MinIO + processed via Redis queue)
  const bufferToBase64=(bytes:Uint8Array)=>{
    let bin='';
    for (let i=0;i<bytes.length;i++){
      bin+=String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  };

  const handleFileUpload=async (e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];
    if(!file) return;
    setUploading(true);
    setUploadPct(5);
    try{
      const kind=file.type.startsWith('video/')?'video':'evidence';
      const bytes=new Uint8Array(await file.arrayBuffer());
      const init=await apiRequest<EvidenceItem>(`/projects/${projectId}/evidence/upload`,{
        method:'POST',
        body:{filename:file.name,mimeType:file.type||'image/jpeg',kind,totalSize:Math.max(1,bytes.length)},
      });
      const chunkBytes=256*1024;
      let offset=0;
      while(offset<bytes.length){
        const slice=bytes.subarray(offset,Math.min(bytes.length,offset+chunkBytes));
        await apiRequest(`/projects/${projectId}/evidence/upload/${init.id}`,{
          method:'PATCH',
          headers:{'Upload-Offset':String(offset)},
          body:{chunkSize:slice.length,chunkBase64:bufferToBase64(slice)},
        });
        offset+=slice.length;
        setUploadPct(Math.min(98,Math.round((offset/bytes.length)*100)));
      }
      setUploadPct(100);
      toast.success(`Uploaded ${init.filename} to object storage — processing job queued`);
      setTimeout(()=>qc.invalidateQueries({queryKey:['evidence',projectId]}),400);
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
                const isEditing=editingTowerId===t.id;
                return (
                  <Card key={t.id} className="flex h-full flex-col justify-between gap-3 transition hover:border-sky-500/60">
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        {isEditing?(
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <input
                              type="text"
                              value={towerDraftName}
                              onChange={(e)=>setTowerDraftName(e.target.value)}
                              className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={towerDraftName.trim().length<2||renameTowerMut.isPending}
                              onClick={()=>renameTowerMut.mutate({id:t.id,name:towerDraftName.trim()})}
                              className="rounded bg-amber-500 px-2 py-1 text-[11px] font-semibold text-slate-950 disabled:opacity-40"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={()=>setEditingTowerId(null)}
                              className="rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300"
                            >
                              ×
                            </button>
                          </div>
                        ):(
                          <Link href={`/projects/${projectId}/towers/${t.id}`} className="truncate font-semibold text-white hover:text-amber-300">
                            {t.name}
                          </Link>
                        )}
                        <Badge label={risk.label} tone={risk.tone} />
                      </div>
                      <p className="mb-3 text-xs text-slate-400">{t.floorCount} floors tracked</p>
                      <ProgressBar value={t.progress} />
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                      <Link href={`/projects/${projectId}/towers/${t.id}`} className="text-xs font-medium text-sky-400 hover:underline">
                        Open Floors →
                      </Link>
                      {canManage&&(
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={()=>{setEditingTowerId(t.id);setTowerDraftName(t.name);}}
                            className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            disabled={deleteTowerMut.isPending}
                            onClick={()=>deleteTowerMut.mutate(t.id)}
                            className="rounded border border-rose-500/40 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-950/50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </Card>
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
                    <div className="flex items-center gap-2">
                      {item.status==='processed'&&(
                        <button
                          type="button"
                          onClick={()=>apiDownloadFile(`/uploads/${item.id}/file`,item.filename)}
                          className="rounded border border-sky-500/40 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/10"
                        >
                          Download
                        </button>
                      )}
                      <Badge
                        label={item.status}
                        tone={item.status==='processed'?'emerald':item.status==='processing'?'amber':'sky'}
                      />
                    </div>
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
