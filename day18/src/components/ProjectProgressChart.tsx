import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {WeeklyProgressPoint} from '../types/dashboard.types';

interface ProjectProgressChartProps {
  data:WeeklyProgressPoint[];
}

export const ProjectProgressChart:React.FC<ProjectProgressChartProps>=({data})=>{
  return (
    <section
      aria-label="Project Progress Line Chart"
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">Project Progress (Planned vs Actual)</h2>
          <p className="text-xs text-slate-400">Weekly cumulative completion percentage across active sites</p>
        </div>
        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
          8-Week Trend
        </span>
      </div>

      <div className="w-full h-72" role="img" aria-label="Line chart comparing planned vs actual weekly progress percentages">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{top:10,right:16,left:0,bottom:5}}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
            <YAxis domain={[0,100]} unit="%" stroke="#94a3b8" fontSize={12} width={44} />
            <Tooltip
              contentStyle={{backgroundColor:'#0f172a',border:'1px solid #334155',borderRadius:'8px',fontSize:'12px'}}
              labelStyle={{color:'#f8fafc',fontWeight:600}}
              formatter={(value:number,name:string)=>[`${value}%`,name]}
            />
            <Legend wrapperStyle={{fontSize:'12px',paddingTop:'8px'}} />
            <Line
              type="monotone"
              dataKey="planned"
              name="Planned %"
              stroke="#38bdf8"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{r:3}}
              activeDot={{r:5}}
            />
            <Line
              type="monotone"
              dataKey="actual"
              name="Actual %"
              stroke="#10b981"
              strokeWidth={2.5}
              dot={{r:4}}
              activeDot={{r:6}}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
