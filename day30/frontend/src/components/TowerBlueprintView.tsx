'use client';
import React from 'react';

interface FloorNode {
  id:string;
  floorNumber:number;
  label?:string|null;
  completionPercentage:number;
  status:'NOT_STARTED'|'IN_PROGRESS'|'COMPLETED';
}

interface TowerBlueprintViewProps {
  towerName:string;
  floors:FloorNode[];
  selectedFloorId:string|null;
  onSelect:(floorId:string)=>void;
}

// Interactive architectural elevation cutaway: top floor down to foundation
export function TowerBlueprintView({towerName,floors,selectedFloorId,onSelect}:TowerBlueprintViewProps){
  const sorted=[...floors].sort((a,b)=>b.floorNumber-a.floorNumber);
  const fillColor=(pct:number)=>
    pct>=100?'bg-teal-500/80 border-teal-400/60'
    :pct>=60?'bg-sky-500/70 border-sky-400/50'
    :pct>=25?'bg-amber-500/70 border-amber-400/50'
    :pct>0?'bg-rose-500/60 border-rose-400/50'
    :'bg-slate-800/70 border-slate-700/70';

  return (
    <div className="bt-blueprint-frame rounded-xl border border-slate-800/80 p-4">
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-mono uppercase tracking-widest text-sky-400">Elevation • {towerName}</span>
        <span className="text-slate-400">Click any floor</span>
      </div>

      {/* Roofline cap */}
      <div className="mx-auto mb-1 flex w-full max-w-xs items-end justify-center gap-1.5">
        <div className="h-2.5 w-3 rounded-t bg-slate-700/80" />
        <div className="h-4 w-8 rounded-t border border-slate-700 bg-slate-800/90" />
        <div className="h-1.5 w-12 rounded-t bg-amber-500/60" />
      </div>

      <div className="mx-auto flex w-full max-w-xs flex-col gap-1.5">
        {sorted.map((f)=>{
          const active=selectedFloorId===f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={()=>onSelect(f.id)}
              aria-pressed={active}
              className={`group relative h-11 w-full overflow-hidden rounded-md border text-left transition ${
                active
                  ?'border-amber-400 ring-2 ring-amber-400/30'
                  :'border-slate-700/80 hover:border-sky-400/60'
              } bg-slate-900/90`}
            >
              <div
                className={`absolute inset-y-0 left-0 border-r transition-all duration-300 ${fillColor(f.completionPercentage)}`}
                style={{width:`${Math.max(0,Math.min(100,f.completionPercentage))}%`}}
              />
              <div className="relative flex h-full items-center justify-between gap-2 px-3 text-xs font-medium">
                <span className="bt-floor-label truncate font-mono font-semibold text-white drop-shadow">
                  F{String(f.floorNumber).padStart(2,'0')}{f.label?` · ${f.label}`:''}
                </span>
                <span className="bt-floor-label shrink-0 tabular-nums font-mono font-bold text-white drop-shadow">{f.completionPercentage}%</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Ground foundation slab */}
      <div className="mx-auto mt-1.5 h-3 w-full max-w-sm rounded bg-gradient-to-r from-slate-800 via-slate-600/80 to-slate-800" />
      <div className="mt-3 flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-teal-500" />Done</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-sky-500" />On Track</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-amber-500" />Mid</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-rose-500" />Risk</span>
      </div>
    </div>
  );
}
