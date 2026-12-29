import {Injectable,OnModuleInit,ServiceUnavailableException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {AuthUser,RoleCode} from '../common/security';

export interface UserRecord {
  id:string;
  name:string;
  email:string;
  passwordHash:string;
  role:RoleCode;
  active:boolean;
  activeRefreshJti:string|null;
  lastLoginAt:string|null;
  failedLogins:number;
  lockedUntil:string|null;
  createdAt:string;
}

export interface FloorRecord {
  id:string;
  towerId:string;
  floorNumber:number;
  completionPercentage:number;
  status:'NOT_STARTED'|'IN_PROGRESS'|'COMPLETED';
  updatedAt:string;
}

export interface TowerRecord {
  id:string;
  projectId:string;
  name:string;
  riskLevel:0|1|2; // 0: on-track, 1: at-risk, 2: critical
  progress:number;
}

export interface ProjectRecord {
  id:string;
  name:string;
  location:string;
  status:'PLANNING'|'ACTIVE'|'COMPLETED'|'ON_HOLD';
  progress:number;
  towerCount:number;
  createdAt:string;
}

export interface ActivityLogRecord {
  id:string;
  actorEmail:string;
  action:string;
  towerName:string|null;
  floorNumber:number|null;
  status:string;
  createdAt:string;
}

export interface UploadRecord {
  id:string;
  projectId:string;
  filename:string;
  mimeType:string;
  kind:'video'|'evidence';
  totalSize:number;
  offset:number;
  status:'uploading'|'uploaded'|'processing'|'processed';
  storageUrl:string;
  thumbnailUrl?:string;
  createdAt:string;
}

export interface SiteIssueRecord {
  id:string;
  projectId:string;
  towerName:string|null;
  floorNumber:number|null;
  title:string;
  description:string;
  severity:'LOW'|'MEDIUM'|'HIGH'|'CRITICAL';
  status:'OPEN'|'IN_PROGRESS'|'RESOLVED';
  assigneeEmail:string;
  createdBy:string;
  createdAt:string;
  updatedAt:string;
}

export interface FloorCommentRecord {
  id:string;
  towerId:string;
  floorNumber:number|null;
  authorName:string;
  authorEmail:string;
  authorRole:RoleCode;
  body:string;
  createdAt:string;
}

export interface PlatformSettings {
  maintenanceMode:boolean;
  maintenanceMessage:string;
  allowSelfRegistration:boolean;
  maxUploadMb:number;
  lockoutThreshold:number;
  defaultRiskThreshold:number;
}

@Injectable()
export class StoreService implements OnModuleInit {
  users:UserRecord[]=[];
  projects:ProjectRecord[]=[];
  towers:TowerRecord[]=[];
  floors:FloorRecord[]=[];
  activityLogs:ActivityLogRecord[]=[];
  issues:SiteIssueRecord[]=[];
  comments:FloorCommentRecord[]=[];
  uploads=new Map<string,UploadRecord>();

  settings:PlatformSettings={
    maintenanceMode:false,
    maintenanceMessage:'Scheduled maintenance in progress. Read-only mode enabled for non-admin users.',
    allowSelfRegistration:true,
    maxUploadMb:15,
    lockoutThreshold:5,
    defaultRiskThreshold:25,
  };

  private dashboardCache:{data:unknown;expiresAt:number}|null=null;
  private seeded=false;

  async onModuleInit(){
    await this.seedIfEmpty();
  }

  assertWritable(actor:AuthUser|undefined){
    if(this.settings.maintenanceMode&&actor?.role!=='SA'){
      throw new ServiceUnavailableException(this.settings.maintenanceMessage||'Platform is in maintenance mode');
    }
  }

  async seedIfEmpty(){
    if(this.seeded) return;
    this.seeded=true;

    const saHash=await bcrypt.hash('Password123!',10);
    const pmHash=await bcrypt.hash('Password123!',10);
    const seHash=await bcrypt.hash('Password123!',10);
    const peHash=await bcrypt.hash('Password123!',10);

    const now='2026-09-01T08:00:00Z';
    this.users=[
      {id:'u-sa-001',name:'Jordan SA',email:'sa@example.com',passwordHash:saHash,role:'SA',active:true,activeRefreshJti:null,lastLoginAt:null,failedLogins:0,lockedUntil:null,createdAt:now},
      {id:'u-pm-001',name:'Alex PM',email:'pm@example.com',passwordHash:pmHash,role:'PM',active:true,activeRefreshJti:null,lastLoginAt:'2026-12-20T09:00:00Z',failedLogins:0,lockedUntil:null,createdAt:now},
      {id:'u-se-001',name:'Priya SE',email:'se@example.com',passwordHash:seHash,role:'SE',active:true,activeRefreshJti:null,lastLoginAt:'2026-12-20T10:15:00Z',failedLogins:0,lockedUntil:null,createdAt:now},
      {id:'u-pe-001',name:'Sam PE',email:'pe@example.com',passwordHash:peHash,role:'PE',active:true,activeRefreshJti:null,lastLoginAt:'2026-12-19T14:20:00Z',failedLogins:0,lockedUntil:null,createdAt:now},
    ];

    const p1:ProjectRecord={id:'11111111-1111-4111-8111-111111111101',name:'Skyline Heights',location:'Hyderabad',status:'ACTIVE',progress:0,towerCount:2,createdAt:'2026-10-01T08:00:00Z'};
    const p2:ProjectRecord={id:'11111111-1111-4111-8111-111111111102',name:'Metro Plaza',location:'Pune',status:'ACTIVE',progress:0,towerCount:2,createdAt:'2026-10-12T08:00:00Z'};
    const p3:ProjectRecord={id:'11111111-1111-4111-8111-111111111103',name:'Harbor View',location:'Chennai',status:'COMPLETED',progress:0,towerCount:1,createdAt:'2026-09-15T08:00:00Z'};
    this.projects=[p1,p2,p3];

    const tA:TowerRecord={id:'22222222-2222-4222-8222-222222222201',projectId:p1.id,name:'Tower A',riskLevel:0,progress:0};
    const tB:TowerRecord={id:'22222222-2222-4222-8222-222222222202',projectId:p1.id,name:'Tower B',riskLevel:1,progress:0};
    const tC:TowerRecord={id:'22222222-2222-4222-8222-222222222203',projectId:p2.id,name:'Tower C',riskLevel:2,progress:0};
    const tD:TowerRecord={id:'22222222-2222-4222-8222-222222222204',projectId:p2.id,name:'Tower D',riskLevel:1,progress:0};
    const tE:TowerRecord={id:'22222222-2222-4222-8222-222222222205',projectId:p3.id,name:'Tower E',riskLevel:0,progress:0};
    this.towers=[tA,tB,tC,tD,tE];

    const seedFloors=(towerId:string,pcts:number[])=>{
      pcts.forEach((pct,i)=>{
        this.floors.push({
          id:randomUUID(),
          towerId,
          floorNumber:i+1,
          completionPercentage:pct,
          status:pct>=100?'COMPLETED':pct>0?'IN_PROGRESS':'NOT_STARTED',
          updatedAt:new Date().toISOString(),
        });
      });
    };

    seedFloors(tA.id,[100,100,80,60]);
    seedFloors(tB.id,[100,50,25,0]);
    seedFloors(tC.id,[40,20,0,0]);
    seedFloors(tD.id,[75,50,25,0]);
    seedFloors(tE.id,[100,100,100,100]);

    for(const p of this.projects){
      this.recalculateProject(p.id);
    }

    this.issues=[
      {
        id:randomUUID(),
        projectId:p1.id,
        towerName:'Tower B',
        floorNumber:3,
        title:'Waterproofing membrane seam gap',
        description:'Re-seal north parapet edge before next slab curing cycle.',
        severity:'HIGH',
        status:'OPEN',
        assigneeEmail:'se@example.com',
        createdBy:'pe@example.com',
        createdAt:'2026-12-19T11:30:00Z',
        updatedAt:'2026-12-19T11:30:00Z',
      },
      {
        id:randomUUID(),
        projectId:p2.id,
        towerName:'Tower C',
        floorNumber:2,
        title:'Material crane inspection overdue',
        description:'Schedule structural safety sign-off prior to steel lift.',
        severity:'CRITICAL',
        status:'IN_PROGRESS',
        assigneeEmail:'pm@example.com',
        createdBy:'pm@example.com',
        createdAt:'2026-12-20T08:45:00Z',
        updatedAt:'2026-12-20T09:10:00Z',
      },
      {
        id:randomUUID(),
        projectId:p1.id,
        towerName:'Tower A',
        floorNumber:4,
        title:'Electrical conduit label mismatch',
        description:'Update breaker map on riser shaft B.',
        severity:'LOW',
        status:'RESOLVED',
        assigneeEmail:'se@example.com',
        createdBy:'se@example.com',
        createdAt:'2026-12-18T14:00:00Z',
        updatedAt:'2026-12-19T16:00:00Z',
      },
    ];

    this.comments=[
      {
        id:randomUUID(),
        towerId:tA.id,
        floorNumber:3,
        authorName:'Priya SE',
        authorEmail:'se@example.com',
        authorRole:'SE',
        body:'Concrete slump test passed on Floor 3 west wing; curing blankets applied.',
        createdAt:'2026-12-20T10:30:00Z',
      },
      {
        id:randomUUID(),
        towerId:tA.id,
        floorNumber:3,
        authorName:'Sam PE',
        authorEmail:'pe@example.com',
        authorRole:'PE',
        body:'Reviewed photos — good to proceed with shuttering inspection tomorrow.',
        createdAt:'2026-12-20T12:10:00Z',
      },
    ];

    this.activityLogs=[
      {id:randomUUID(),actorEmail:'se@example.com',action:'Updated floor progress to 100%',towerName:'Tower A',floorNumber:2,status:'COMPLETED',createdAt:'2026-12-18T10:15:00Z'},
      {id:randomUUID(),actorEmail:'pe@example.com',action:'Verified slab reinforcement inspection',towerName:'Tower B',floorNumber:1,status:'APPROVED',createdAt:'2026-12-19T14:20:00Z'},
      {id:randomUUID(),actorEmail:'pm@example.com',action:'Flagged schedule risk on Tower C',towerName:'Tower C',floorNumber:2,status:'FLAGGED',createdAt:'2026-12-20T09:05:00Z'},
    ];
  }

  recalculateProject(projectId:string){
    const proj=this.projects.find((p)=>p.id===projectId);
    if(!proj) return;
    const projTowers=this.towers.filter((t)=>t.projectId===projectId);
    proj.towerCount=projTowers.length;
    const criticalThreshold=this.settings.defaultRiskThreshold||25;

    let sum=0;
    let totalFloors=0;
    for(const t of projTowers){
      const tFloors=this.floors.filter((f)=>f.towerId===t.id);
      const tAvg=tFloors.length?Math.round(tFloors.reduce((a,f)=>a+f.completionPercentage,0)/tFloors.length):0;
      t.progress=tAvg;
      t.riskLevel=tAvg<criticalThreshold?2:tAvg<60?1:0;
      sum+=tFloors.reduce((a,f)=>a+f.completionPercentage,0);
      totalFloors+=tFloors.length;
    }

    proj.progress=totalFloors?Math.round(sum/totalFloors):0;
    this.invalidateCache();
  }

  recalculateAllProjects(){
    for(const p of this.projects){
      this.recalculateProject(p.id);
    }
  }

  addActivity(entry:Omit<ActivityLogRecord,'id'|'createdAt'>){
    const rec:ActivityLogRecord={id:randomUUID(),...entry,createdAt:new Date().toISOString()};
    this.activityLogs.unshift(rec);
    return rec;
  }

  getCachedDashboard<T>():T|null{
    if(!this.dashboardCache) return null;
    if(Date.now()>this.dashboardCache.expiresAt){
      this.dashboardCache=null;
      return null;
    }
    return this.dashboardCache.data as T;
  }

  hasValidCache():boolean{
    return Boolean(this.dashboardCache&&Date.now()<=this.dashboardCache.expiresAt);
  }

  setCachedDashboard(data:unknown,ttlMs:number=300000){
    this.dashboardCache={data,expiresAt:Date.now()+ttlMs};
  }

  invalidateCache(){
    this.dashboardCache=null;
  }
}
