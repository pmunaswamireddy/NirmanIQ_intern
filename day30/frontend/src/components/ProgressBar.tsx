'use client';
import React from 'react';

interface ProgressBarProps {
  value:number;
  label?:string;
  showValue?:boolean;
}

export function ProgressBar({value,label,showValue=true}:ProgressBarProps){
  const safeNum=Number.isFinite(value)?value:0;
  const clamped=Math.max(0,Math.min(100,Math.round(safeNum)));
  const color=clamped>=100?'bg-emerald-500':clamped>=60?'bg-sky-500':clamped>=25?'bg-amber-500':'bg-rose-500';

  return (
    <div className="w-full">
      {(label||showValue)&&(
        <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
          <span>{label||'Progress'}</span>
          {showValue&&<span className="font-mono text-slate-200">{clamped}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
      >
        <div className={`h-full transition-all duration-300 ${color}`} style={{width:`${clamped}%`}} />
      </div>
    </div>
  );
}
