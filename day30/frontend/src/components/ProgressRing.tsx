'use client';
import React from 'react';

interface ProgressRingProps {
  value:number;
  size?:number;
  stroke?:number;
  label?:string;
  sublabel?:string;
}

// Architectural circular gauge with smooth SVG stroke animation
export function ProgressRing({value,size=112,stroke=9,label,sublabel}:ProgressRingProps){
  const safe=Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):0;
  const r=(size-stroke)/2;
  const c=2*Math.PI*r;
  const offset=c-(safe/100)*c;
  const color=safe>=100?'#14b8a6':safe>=60?'#38bdf8':safe>=25?'#f59e0b':'#f43f5e';

  return (
    <div className="relative inline-flex items-center justify-center" style={{width:size,height:size}}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size/2}
          cy={size/2}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.16)"
          strokeWidth={stroke}
        />
        <circle
          cx={size/2}
          cy={size/2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{transition:'stroke-dashoffset 450ms cubic-bezier(0.22,1,0.36,1), stroke 250ms ease'}}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular-nums text-2xl font-bold tracking-tight text-white">{safe}%</span>
        {label&&<span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</span>}
        {sublabel&&<span className="text-[10px] text-slate-500">{sublabel}</span>}
      </div>
    </div>
  );
}
