import React from 'react';

export type RiskLevel='ON_TRACK'|'AT_RISK'|'CRITICAL';

interface ProgressBarProps {
  progress:number;
  risk?:RiskLevel;
  label?:string;
}

const RISK_COLORS:Record<RiskLevel,string>={
  ON_TRACK:'bg-emerald-500',
  AT_RISK:'bg-amber-500',
  CRITICAL:'bg-rose-500',
};

export const ProgressBar:React.FC<ProgressBarProps>=({progress,risk='ON_TRACK',label})=>{
  const clamped=Math.max(0,Math.min(100,progress));
  const colorClass=RISK_COLORS[risk];

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        {label&&<span>{label}</span>}
        <span>{clamped}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label||'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="w-full h-2 bg-slate-800 rounded-full overflow-hidden"
      >
        <div data-testid="progress-fill" className={`h-full ${colorClass}`} style={{width:`${clamped}%`}} />
      </div>
    </div>
  );
};
