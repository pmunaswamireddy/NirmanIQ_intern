'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {useParams,useRouter} from 'next/navigation';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {updateFloorSchema,createCommentSchema,hasMinRole} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {ProgressBar} from '@/components/ProgressBar';
import {ProgressRing} from '@/components/ProgressRing';
import {TowerBlueprintView} from '@/components/TowerBlueprintView';

interface FloorItem {
  id:string;
  floorNumber:number;
  label?:string|null;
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

interface CommentItem {
  id:string;
  floorNumber:number|null;
  authorName:string;
  authorRole:string;
  body:string;
  createdAt:string;
}

const PRESETS=[0,25,50,75,100];

export default function TowerDetailPage(){
  const params=useParams();
  const router=useRouter();
  const projectId=String(params?.id||'');
  const towerId=String(params?.towerId||'');
  const user=useAuthStore((s)=>s.user);
  const canManage=hasMinRole(user,'PM');
  const qc=useQueryClient();

  const [selectedFloorId,setSelectedFloorId]=useState<string|null>(null);
  const [drafts,setDrafts]=useState<Record<string,string>>({});
  const [labelDrafts,setLabelDrafts]=useState<Record<string,string>>({});
  const [newFloorLabel,setNewFloorLabel]=useState('');
  const [editingTowerName,setEditingTowerName]=useState(false);
  const [towerNameDraft,setTowerNameDraft]=useState('');
  const [commentBody,setCommentBody]=useState('');
  const [commentFloor,setCommentFloor]=useState('');

  const query=useQuery({
    queryKey:['tower',towerId],
    queryFn:()=>apiRequest<TowerDetail>(`/towers/${towerId}`),
    enabled:Boolean(towerId),
  });

  const commentsQuery=useQuery({
    queryKey:['comments',towerId],
    queryFn:()=>apiRequest<CommentItem[]>(`/towers/${towerId}/comments`),
    enabled:Boolean(towerId),
  });

  const invalidateAll=()=>{
    qc.invalidateQueries({queryKey:['tower',towerId]});
    qc.invalidateQueries({queryKey:['project',projectId]});
    qc.invalidateQueries({queryKey:['projects']});
    qc.invalidateQueries({queryKey:['dashboard-stats']});
    qc.invalidateQueries({queryKey:['activity']});
  };

  const updateMut=useMutation({
    mutationFn:({floorId,pct}:{floorId:string;pct:number})=>
      apiRequest(`/floors/${floorId}/progress`,{method:'PATCH',body:{completionPercentage:pct}}),
    onSuccess:()=>{
      toast.success('Floor progress updated — portfolio recalculated');
      invalidateAll();
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Update failed'),
  });

  const renameTowerMut=useMutation({
    mutationFn:(name:string)=>apiRequest(`/towers/${towerId}`,{method:'PATCH',body:{name}}),
    onSuccess:()=>{
      toast.success('Tower renamed');
      setEditingTowerName(false);
      invalidateAll();
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Rename failed'),
  });

  const deleteTowerMut=useMutation({
    mutationFn:()=>apiRequest(`/towers/${towerId}`,{method:'DELETE'}),
    onSuccess:()=>{
      toast.success('Tower deleted');
      invalidateAll();
      router.push(`/projects/${projectId}`);
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Delete failed'),
  });

  const addFloorMut=useMutation({
    mutationFn:(label:string)=>
      apiRequest<FloorItem>(`/towers/${towerId}/floors`,{method:'POST',body:label.trim()?{label:label.trim()}:{}}),
    onSuccess:(created)=>{
      toast.success(`Added Floor ${created.floorNumber}`);
      setNewFloorLabel('');
      setSelectedFloorId(created.id);
      invalidateAll();
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Could not add floor'),
  });

  const updateLabelMut=useMutation({
    mutationFn:({floorId,label}:{floorId:string;label:string})=>
      apiRequest(`/floors/${floorId}`,{method:'PATCH',body:{label}}),
    onSuccess:()=>{
      toast.success('Floor name updated');
      invalidateAll();
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Update failed'),
  });

  const deleteFloorMut=useMutation({
    mutationFn:(floorId:string)=>apiRequest(`/floors/${floorId}`,{method:'DELETE'}),
    onSuccess:()=>{
      toast.success('Floor removed');
      setSelectedFloorId(null);
      invalidateAll();
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Remove failed'),
  });

  const commentMut=useMutation({
    mutationFn:(payload:{body:string;floorNumber?:number})=>
      apiRequest(`/towers/${towerId}/comments`,{method:'POST',body:payload}),
    onSuccess:()=>{
      setCommentBody('');
      setCommentFloor('');
      toast.success('Note posted');
      qc.invalidateQueries({queryKey:['comments',towerId]});
    },
    onError:(err)=>toast.error(err instanceof ApiError?err.message:'Comment failed'),
  });

  const submitFloor=(floor:FloorItem,overridePct?:number)=>{
    const raw=overridePct!==undefined?String(overridePct):(drafts[floor.id]??String(floor.completionPercentage));
    const parsed=updateFloorSchema.safeParse({completionPercentage:raw});
    if(!parsed.success){
      toast.error(parsed.error.issues[0]?.message||'Enter a value between 0 and 100');
      return;
    }
    setDrafts((d)=>({...d,[floor.id]:String(parsed.data.completionPercentage)}));
    updateMut.mutate({floorId:floor.id,pct:parsed.data.completionPercentage});
  };

  const submitComment=(e:React.FormEvent)=>{
    e.preventDefault();
    const payload=commentFloor?{body:commentBody,floorNumber:Number(commentFloor)}:{body:commentBody};
    const parsed=createCommentSchema.safeParse(payload);
    if(!parsed.success){
      toast.error(parsed.error.issues[0]?.message||'Invalid comment');
      return;
    }
    commentMut.mutate(parsed.data);
  };

  const floors=query.data?.floors||[];
  const activeFloor=floors.find((f)=>f.id===selectedFloorId)||floors[0]||null;
  const activeDraft=activeFloor?Number(drafts[activeFloor.id]??activeFloor.completionPercentage):0;
  const activeLabelDraft=activeFloor?(labelDrafts[activeFloor.id]??activeFloor.label??''):'';

  return (
    <AuthGate>
      <div className="mb-4">
        <Link href={`/projects/${projectId}`} className="text-xs text-amber-400 hover:underline">← Back to Project</Link>
      </div>

      {query.isLoading?(
        <Skeleton className="h-64" />
      ):query.isError||!query.data?(
        <EmptyState title="Tower not found" description="Unable to load tower floors." />
      ):(
        <div className="space-y-6 bt-animate-in">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[11px] uppercase tracking-widest text-sky-400">{query.data.projectName}</p>
              {editingTowerName?(
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={towerNameDraft}
                    onChange={(e)=>setTowerNameDraft(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-lg font-bold text-white"
                  />
                  <button
                    type="button"
                    disabled={towerNameDraft.trim().length<2||renameTowerMut.isPending}
                    onClick={()=>renameTowerMut.mutate(towerNameDraft.trim())}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                  >
                    Save Name
                  </button>
                  <button
                    type="button"
                    onClick={()=>setEditingTowerName(false)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              ):(
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{query.data.name}</h1>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge
                  label={query.data.riskLevel===2?'Critical Risk':query.data.riskLevel===1?'At Risk':'On Track'}
                  tone={query.data.riskLevel===2?'rose':query.data.riskLevel===1?'amber':'emerald'}
                />
                <Badge label={`${floors.length} Floors`} tone="slate" />
                {canManage&&!editingTowerName&&(
                  <>
                    <button
                      type="button"
                      onClick={()=>{setTowerNameDraft(query.data.name);setEditingTowerName(true);}}
                      className="rounded border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Rename Tower
                    </button>
                    <button
                      type="button"
                      disabled={deleteTowerMut.isPending}
                      onClick={()=>deleteTowerMut.mutate()}
                      className="rounded border border-rose-500/40 px-2.5 py-0.5 text-xs text-rose-300 hover:bg-rose-950/50"
                    >
                      Delete Tower
                    </button>
                  </>
                )}
              </div>
            </div>
            <ProgressRing value={query.data.progress} size={96} stroke={8} label="Tower" />
          </Card>

          {/* Interactive Blueprint Elevation + Floor Inspector */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="space-y-4 lg:col-span-5">
              <TowerBlueprintView
                towerName={query.data.name}
                floors={floors}
                selectedFloorId={activeFloor?.id||null}
                onSelect={(id)=>setSelectedFloorId(id)}
              />
              {canManage&&(
                <form
                  onSubmit={(e)=>{e.preventDefault();addFloorMut.mutate(newFloorLabel);}}
                  className="flex flex-wrap gap-2 border-t border-white/10 pt-3"
                >
                  <input
                    type="text"
                    value={newFloorLabel}
                    onChange={(e)=>setNewFloorLabel(e.target.value)}
                    placeholder="New floor label (optional, e.g. Penthouse)"
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={addFloorMut.isPending}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    + Add Floor
                  </button>
                </form>
              )}
            </Card>

            <Card className="flex flex-col justify-between lg:col-span-7">
              {activeFloor?(
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Selected Level</p>
                      <h2 className="text-xl font-bold text-white">
                        Floor {activeFloor.floorNumber}{activeFloor.label?` · ${activeFloor.label}`:''}
                      </h2>
                    </div>
                    <Badge
                      label={activeFloor.status}
                      tone={activeFloor.status==='COMPLETED'?'emerald':activeFloor.status==='IN_PROGRESS'?'sky':'slate'}
                    />
                  </div>

                  {canManage&&(
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-slate-950/60 p-3">
                      <input
                        type="text"
                        aria-label="Floor label"
                        value={activeLabelDraft}
                        onChange={(e)=>setLabelDrafts((d)=>({...d,[activeFloor.id]:e.target.value}))}
                        placeholder="Label (e.g. Ground Lobby, Slab 3)"
                        className="min-w-[180px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={updateLabelMut.isPending}
                        onClick={()=>updateLabelMut.mutate({floorId:activeFloor.id,label:activeLabelDraft})}
                        className="rounded-lg border border-sky-500/40 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/10"
                      >
                        Save Label
                      </button>
                      <button
                        type="button"
                        disabled={deleteFloorMut.isPending}
                        onClick={()=>deleteFloorMut.mutate(activeFloor.id)}
                        className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-950/50"
                      >
                        Remove Floor
                      </button>
                    </div>
                  )}

                  <ProgressBar value={activeDraft} label="Preview Completion" />

                  <div>
                    <label htmlFor="floor-slider" className="mb-2 block text-xs text-slate-400">
                      Drag slider to adjust completion %
                    </label>
                    <input
                      id="floor-slider"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Number.isFinite(activeDraft)?activeDraft:0}
                      onChange={(e)=>setDrafts((d)=>({...d,[activeFloor.id]:e.target.value}))}
                      className="w-full accent-amber-500"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {PRESETS.map((p)=>(
                        <button
                          key={p}
                          type="button"
                          onClick={()=>submitFloor(activeFloor,p)}
                          disabled={updateMut.isPending}
                          className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                            activeFloor.completionPercentage===p
                              ?'border-amber-400 bg-amber-500/20 text-amber-300'
                              :'border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-400/50'
                          }`}
                        >
                          {p}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Floor ${activeFloor.floorNumber} progress`}
                      value={drafts[activeFloor.id]??String(activeFloor.completionPercentage)}
                      onChange={(e)=>setDrafts((d)=>({...d,[activeFloor.id]:e.target.value}))}
                      className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
                    />
                    <button
                      type="button"
                      disabled={updateMut.isPending}
                      onClick={()=>submitFloor(activeFloor)}
                      className="rounded-lg bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                    >
                      Save Floor Progress
                    </button>
                    <span className="text-[11px] text-slate-500">
                      Updated {new Date(activeFloor.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ):(
                <p className="text-sm text-slate-400">No floors yet. Add a floor using the form on the left.</p>
              )}
            </Card>
          </div>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-white">Site Discussion & Inspection Notes</h2>
            <div className="mb-4 space-y-2.5">
              {!commentsQuery.data?.length?(
                <p className="text-xs text-slate-500">No notes yet. Share curing updates, inspection status, or blockers.</p>
              ):commentsQuery.data.map((c)=>(
                <div key={c.id} className="rounded-lg border border-white/10 bg-slate-950/70 p-3">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{c.authorName}</span>
                      <Badge label={c.authorRole} tone={c.authorRole==='SA'?'purple':c.authorRole==='PM'?'sky':'emerald'} />
                      {c.floorNumber&&<span className="font-mono text-slate-400">F{String(c.floorNumber).padStart(2,'0')}</span>}
                    </div>
                    <span className="text-[11px] text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-slate-300">{c.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={submitComment} className="flex flex-wrap gap-2">
              <input
                type="number"
                min={1}
                max={100}
                value={commentFloor}
                onChange={(e)=>setCommentFloor(e.target.value)}
                placeholder="Floor #"
                className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                value={commentBody}
                onChange={(e)=>setCommentBody(e.target.value)}
                placeholder="Post an inspection note or update..."
                className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={commentMut.isPending}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                Post Note
              </button>
            </form>
          </Card>
        </div>
      )}
    </AuthGate>
  );
}
