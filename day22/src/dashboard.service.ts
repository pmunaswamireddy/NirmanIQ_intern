import {Injectable,NotFoundException} from '@nestjs/common';
import {DataSource,Repository} from 'typeorm';
import {DashboardCacheService} from './cache.service';

export interface ProjectSummaryRow {
  projectId:string;
  projectName:string;
  assignedPeName:string|null;
  towerCount:number;
  latestProgress:number;
}

export interface DashboardStats {
  tenantId:string;
  totalProjects:number;
  towerCount:number;
  completionPct:number;
  fromCache:boolean;
  elapsedMs:number;
}

export const SAMPLE_TENANT_DATA={
  projects:[
    {id:'p1',tenantId:'t-acme',name:'Skyline Heights',assignedPeId:'u1'},
    {id:'p2',tenantId:'t-acme',name:'Metro Plaza',assignedPeId:'u2'},
  ],
  users:[
    {id:'u1',name:'Alex Dev',role:'PE'},
    {id:'u2',name:'Priya PE',role:'PE'},
  ],
  towers:[
    {id:'tw1',projectId:'p1',name:'Tower A',assignedPeId:'u1'},
    {id:'tw2',projectId:'p1',name:'Tower B',assignedPeId:'u1'},
    {id:'tw3',projectId:'p2',name:'Tower C',assignedPeId:'u2'},
  ],
  entries:[
    {id:'e1',towerId:'tw1',percentage:90,createdAt:1000},
    {id:'e2',towerId:'tw1',percentage:95,createdAt:2000},
    {id:'e3',towerId:'tw2',percentage:60,createdAt:1500},
    {id:'e4',towerId:'tw3',percentage:40,createdAt:1200},
  ],
};

// Single-query TypeORM QueryBuilder (no N+1) for tenant projects summary
export function buildProjectsSummaryQuery(projectRepo:Repository<any>,tenantId:string){
  return projectRepo
    .createQueryBuilder('p')
    .leftJoin('p.assignedPe','pe')
    .leftJoin('p.towers','t')
    .leftJoin('t.progressEntries','e')
    .select('p.id','projectId')
    .addSelect('p.name','projectName')
    .addSelect('pe.name','assignedPeName')
    .addSelect('COUNT(DISTINCT t.id)','towerCount')
    .addSelect('COALESCE(MAX(e.percentage), 0)','latestProgress')
    .where('p.tenant_id = :tenantId',{tenantId})
    .groupBy('p.id')
    .addGroupBy('pe.name')
    .orderBy('p.created_at','DESC');
}

@Injectable()
export class DashboardService {
  private projects=structuredClone(SAMPLE_TENANT_DATA.projects);
  private users=structuredClone(SAMPLE_TENANT_DATA.users);
  private towers=structuredClone(SAMPLE_TENANT_DATA.towers);
  private entries=structuredClone(SAMPLE_TENANT_DATA.entries);

  constructor(private readonly cache:DashboardCacheService) {}

  getTenantSummaries(tenantId:string):ProjectSummaryRow[]{
    return this.projects
      .filter((p)=>p.tenantId===tenantId)
      .map((p)=>{
        const pe=this.users.find((u)=>u.id===p.assignedPeId)||null;
        const pTowers=this.towers.filter((t)=>t.projectId===p.id);
        const latestVals=pTowers.map((t)=>{
          const list=this.entries.filter((e)=>e.towerId===t.id).sort((a,b)=>b.createdAt-a.createdAt);
          return list[0]?list[0].percentage:0;
        });
        const latestProgress=latestVals.length?Math.round(latestVals.reduce((s,v)=>s+v,0)/latestVals.length):0;
        return {
          projectId:p.id,
          projectName:p.name,
          assignedPeName:pe?pe.name:null,
          towerCount:pTowers.length,
          latestProgress,
        };
      });
  }

  async getDashboardStats(tenantId:string):Promise<DashboardStats>{
    const t0=performance.now();
    const cacheKey=`dashboard:${tenantId}`;
    const cached=this.cache.get<Omit<DashboardStats,'fromCache'|'elapsedMs'>>(cacheKey);
    if(cached){
      return {...cached,fromCache:true,elapsedMs:Number((performance.now()-t0).toFixed(2))};
    }

    // Simulate aggregation latency (~25ms)
    await new Promise((r)=>setTimeout(r,25));
    const summaries=this.getTenantSummaries(tenantId);
    const totalProjects=summaries.length;
    const towerCount=summaries.reduce((s,r)=>s+r.towerCount,0);
    const completionPct=totalProjects?Math.round(summaries.reduce((s,r)=>s+r.latestProgress,0)/totalProjects):0;

    const payload={tenantId,totalProjects,towerCount,completionPct};
    this.cache.set(cacheKey,payload);
    return {...payload,fromCache:false,elapsedMs:Number((performance.now()-t0).toFixed(2))};
  }

  recordProgress(tenantId:string,towerId:string,percentage:number){
    const tower=this.towers.find((t)=>t.id===towerId);
    if(!tower) throw new NotFoundException('Tower not found');
    const entry={id:`e-${Date.now()}`,towerId,percentage,createdAt:Date.now()};
    this.entries.push(entry);
    this.cache.invalidatePrefix(`dashboard:${tenantId}`);
    return entry;
  }

  // Atomic project PE transfer (QueryRunner transaction pattern)
  async transferProjectWithQueryRunner(dataSource:DataSource,projectId:string,newPeId:string,tenantId:string){
    const runner=dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try{
      await runner.manager.update('projects',projectId,{assignedPeId:newPeId});
      await runner.manager.update('towers',{projectId},{assignedPeId:newPeId});
      await runner.commitTransaction();
      this.cache.invalidatePrefix(`dashboard:${tenantId}`);
      return {success:true,projectId,newPeId};
    }catch(err){
      await runner.rollbackTransaction();
      throw err;
    }finally{
      await runner.release();
    }
  }

  // In-memory atomic transfer for standalone mode
  transferProject(projectId:string,newPeId:string){
    const proj=this.projects.find((p)=>p.id===projectId);
    const pe=this.users.find((u)=>u.id===newPeId);
    if(!proj||!pe) throw new NotFoundException('Project or target PE not found');

    const prevProjPe=proj.assignedPeId;
    const prevTowers=this.towers.map((t)=>({...t}));
    try{
      proj.assignedPeId=newPeId;
      for(const t of this.towers){
        if(t.projectId===projectId) t.assignedPeId=newPeId;
      }
      this.cache.invalidatePrefix(`dashboard:${proj.tenantId}`);
      return {success:true,projectId,newPeId,reassignedTowers:this.towers.filter((t)=>t.projectId===projectId).length};
    }catch(err){
      proj.assignedPeId=prevProjPe;
      this.towers=prevTowers;
      throw err;
    }
  }
}
