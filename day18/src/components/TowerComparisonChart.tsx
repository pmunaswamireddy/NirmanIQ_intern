import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {TowerProgressItem} from '../types/dashboard.types';
import {RISK_META} from '../data/dashboard.data';

interface TowerComparisonChartProps {
  towers:TowerProgressItem[];
}

export const TowerComparisonChart:React.FC<TowerComparisonChartProps>=({towers})=>{
  return (
    <section
      aria-label="Tower Comparison Bar Chart"
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">Tower Comparison by Risk Level</h2>
          <p className="text-xs text-slate-400">Horizontal progress comparison color-coded by schedule risk</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]" aria-label="Risk Level Legend">
          {(['ON_TRACK','AT_RISK','CRITICAL'] as const).map((key)=>(
            <span key={key} className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-semibold ${RISK_META[key].badgeClass}`}>
              <span className="w-2 h-2 rounded-full" style={{backgroundColor:RISK_META[key].color}} aria-hidden="true" />
              {RISK_META[key].label}
            </span>
          ))}
        </div>
      </div>

      <div className="w-full h-72" role="img" aria-label="Horizontal bar chart comparing tower completion percentage and risk status">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={towers} layout="vertical" margin={{top:5,right:24,left:12,bottom:5}}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
            <XAxis type="number" domain={[0,100]} unit="%" stroke="#94a3b8" fontSize={12} />
            <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={12} width={68} />
            <Tooltip
              cursor={{fill:'rgba(148,163,184,0.08)'}}
              contentStyle={{backgroundColor:'#0f172a',border:'1px solid #334155',borderRadius:'8px',fontSize:'12px'}}
              formatter={(value:number,_name:string,props:any)=>{
                const item=props.payload as TowerProgressItem;
                return [`${value}% (${item.floorsDone}/${item.totalFloors} floors) - ${RISK_META[item.risk].label}`,item.project];
              }}
            />
            <Bar dataKey="progress" name="Completion %" radius={[0,6,6,0]} barSize={22}>
              {towers.map((t)=>(
                <Cell key={t.id} fill={RISK_META[t.risk].color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
