import {
  Module,Injectable,Controller,Get,Post,Patch,Delete,
  Body,Param,Query,NotFoundException,BadRequestException,Header,
} from '@nestjs/common';
import {EventEmitter2,OnEvent} from '@nestjs/event-emitter';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {
  IsString,MinLength,MaxLength,IsOptional,IsIn,IsInt,Min,Max,IsNumber,IsEmail,
} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import {StoreService,ProjectRecord,TowerRecord,SiteIssueRecord,FloorCommentRecord} from './store.service';
import {MinioService} from './minio.service';
import {RealtimeService} from './realtime.module';
import {Roles,CurrentUser,AuthUser} from '../common/security';
import {escapeHtml,escapeCsvCell} from '../common/http-infra';
import {PiiSafeLogger} from '../common/pii-safe-logger';

export class CreateProjectDto {
  @ApiProperty({example:'Emerald Residency'})
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name!:string;

  @ApiProperty({example:'Bengaluru'})
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  location!:string;

  @ApiProperty({enum:['PLANNING','ACTIVE','COMPLETED','ON_HOLD'],required:false})
  @IsOptional()
  @IsIn(['PLANNING','ACTIVE','COMPLETED','ON_HOLD'])
  status?:'PLANNING'|'ACTIVE'|'COMPLETED'|'ON_HOLD';

  @ApiProperty({example:2,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(0)
  @Max(20)
  initialTowers?:number;

  @ApiProperty({example:4,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(60)
  initialFloors?:number;
}

export class UpdateProjectDto {
  @ApiProperty({required:false})
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name?:string;

  @ApiProperty({required:false})
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  location?:string;

  @ApiProperty({enum:['PLANNING','ACTIVE','COMPLETED','ON_HOLD'],required:false})
  @IsOptional()
  @IsIn(['PLANNING','ACTIVE','COMPLETED','ON_HOLD'])
  status?:'PLANNING'|'ACTIVE'|'COMPLETED'|'ON_HOLD';
}

export class CreateTowerDto {
  @ApiProperty({example:'Tower F'})
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!:string;

  @ApiProperty({example:4,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(60)
  floorCount?:number;
}

export class UpdateFloorProgressDto {
  @ApiProperty({example:75})
  @Type(()=>Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  completionPercentage!:number;
}

export class UpdateTowerDto {
  @ApiProperty({example:'North Tower'})
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name?:string;
}

export class AddFloorDto {
  @ApiProperty({example:5,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(120)
  floorNumber?:number;

  @ApiProperty({example:'Penthouse',required:false})
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?:string;

  @ApiProperty({example:0,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  completionPercentage?:number;
}

export class UpdateFloorDto {
  @ApiProperty({example:'Ground Lobby',required:false})
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?:string;

  @ApiProperty({example:2,required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(120)
  floorNumber?:number;
}

export class CreateIssueDto {
  @ApiProperty({example:'Column honeycomb defect'})
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title!:string;

  @ApiProperty({example:'Repair mortar cover on east face before inspection'})
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  description!:string;

  @ApiProperty({enum:['LOW','MEDIUM','HIGH','CRITICAL']})
  @IsIn(['LOW','MEDIUM','HIGH','CRITICAL'])
  severity!:'LOW'|'MEDIUM'|'HIGH'|'CRITICAL';

  @ApiProperty({required:false})
  @IsOptional()
  @IsString()
  @MaxLength(60)
  towerName?:string;

  @ApiProperty({required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(100)
  floorNumber?:number;

  @ApiProperty({example:'se@example.com'})
  @IsEmail()
  assigneeEmail!:string;
}

export class UpdateIssueDto {
  @ApiProperty({enum:['OPEN','IN_PROGRESS','RESOLVED'],required:false})
  @IsOptional()
  @IsIn(['OPEN','IN_PROGRESS','RESOLVED'])
  status?:'OPEN'|'IN_PROGRESS'|'RESOLVED';

  @ApiProperty({enum:['LOW','MEDIUM','HIGH','CRITICAL'],required:false})
  @IsOptional()
  @IsIn(['LOW','MEDIUM','HIGH','CRITICAL'])
  severity?:'LOW'|'MEDIUM'|'HIGH'|'CRITICAL';
}

export class CreateCommentDto {
  @ApiProperty({example:'Rebar inspection complete for Floor 3.'})
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  body!:string;

  @ApiProperty({required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(100)
  floorNumber?:number;
}

export interface ProgressUpdatedEvent {
  projectId:string;
  towerId:string;
  towerName:string;
  floorNumber:number;
  completionPercentage:number;
  actorEmail:string;
}

@Injectable()
export class NotificationListener {
  constructor(
    private readonly logger:PiiSafeLogger,
    private readonly store:StoreService,
    private readonly realtime:RealtimeService,
  ) {}

  @OnEvent('progress.updated')
  handleProgressUpdated(ev:ProgressUpdatedEvent){
    const status=ev.completionPercentage>=100?'COMPLETED':ev.completionPercentage>0?'IN_PROGRESS':'NOT_STARTED';
    this.store.addActivity({
      actorEmail:ev.actorEmail,
      action:`Updated floor progress to ${ev.completionPercentage}%`,
      towerName:ev.towerName,
      floorNumber:ev.floorNumber,
      status,
    });
    this.realtime.publish(
      'progress.updated',
      `${ev.towerName} Floor ${ev.floorNumber} updated to ${ev.completionPercentage}%`,
      {projectId:ev.projectId,towerId:ev.towerId,towerName:ev.towerName,floorNumber:ev.floorNumber},
    );
    this.logger.log(
      `Event progress.updated: ${ev.towerName} F${ev.floorNumber} -> ${ev.completionPercentage}% by ${ev.actorEmail}`,
      'NotificationListener',
    );
  }

  @OnEvent('evidence.uploaded')
  handleEvidenceUploaded(ev:{projectId:string;filename:string;actorEmail:string}){
    this.store.addActivity({
      actorEmail:ev.actorEmail,
      action:`Uploaded site evidence ${ev.filename}`,
      towerName:null,
      floorNumber:null,
      status:'UPLOADED',
    });
    this.realtime.publish('evidence.uploaded',`Evidence uploaded: ${ev.filename}`,{projectId:ev.projectId});
    this.logger.log(`Event evidence.uploaded: ${ev.filename} by ${ev.actorEmail}`,'NotificationListener');
  }
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly store:StoreService,
    private readonly minio:MinioService,
    private readonly events:EventEmitter2,
    private readonly realtime:RealtimeService,
  ) {}

  listProjects(query:{search?:string;status?:string;sort?:string;order?:string;page?:string;limit?:string}){
    const search=String(query.search||'').trim().toLowerCase();
    const status=String(query.status||'').trim().toUpperCase();
    const sortKey=query.sort==='progress'||query.sort==='createdAt'?query.sort:'name';
    const dir=query.order==='desc'?-1:1;
    const page=Math.max(1,parseInt(query.page||'1',10)||1);
    const limit=Math.min(50,Math.max(1,parseInt(query.limit||'10',10)||10));

    let items=this.store.projects.filter((p)=>{
      if(search&&!p.name.toLowerCase().includes(search)&&!p.location.toLowerCase().includes(search)) return false;
      if(status&&status!=='ALL'&&p.status!==status) return false;
      return true;
    });

    items=[...items].sort((a,b)=>{
      if(sortKey==='progress') return (a.progress-b.progress)*dir;
      if(sortKey==='createdAt') return a.createdAt.localeCompare(b.createdAt)*dir;
      return a.name.localeCompare(b.name)*dir;
    });

    const total=items.length;
    const totalPages=Math.max(1,Math.ceil(total/limit));
    const safePage=Math.min(page,totalPages);
    const start=(safePage-1)*limit;
    return {
      items:items.slice(start,start+limit),
      page:safePage,
      limit,
      total,
      totalPages,
    };
  }

  exportProjectsCsv():string{
    const header='id,name,location,status,towerCount,progress,createdAt';
    const rows=this.store.projects.map((p)=>[
      p.id,p.name,p.location,p.status,p.towerCount,`${p.progress}%`,p.createdAt,
    ].map(escapeCsvCell).join(','));
    return [header,...rows].join('\n');
  }

  getProject(id:string){
    const project=this.store.projects.find((p)=>p.id===id);
    if(!project) throw new NotFoundException('Project not found');
    const towers=this.store.towers
      .filter((t)=>t.projectId===id)
      .map((t)=>({
        ...t,
        floorCount:this.store.floors.filter((f)=>f.towerId===t.id).length,
      }));
    const openIssueCount=this.store.issues.filter((i)=>i.projectId===id&&i.status!=='RESOLVED').length;
    return {...project,towers,openIssueCount};
  }

  createProject(dto:CreateProjectDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const project:ProjectRecord={
      id:randomUUID(),
      name:escapeHtml(dto.name.trim()),
      location:escapeHtml(dto.location.trim()),
      status:dto.status||'PLANNING',
      progress:0,
      towerCount:0,
      createdAt:new Date().toISOString(),
    };
    this.store.projects.unshift(project);
    this.store.persistProject(project);

    const initial=dto.initialTowers||0;
    const floorsPerTower=dto.initialFloors||4;
    for (let i=0;i<initial;i++){
      this.createTower(project.id,{name:`Tower ${String.fromCharCode(65+i)}`,floorCount:floorsPerTower},actor);
    }

    this.store.addActivity({
      actorEmail:actor.email,
      action:`Created project ${project.name}`,
      towerName:null,
      floorNumber:null,
      status:'CREATED',
    });
    this.store.invalidateCache();
    this.realtime.publish('project.changed',`Project created: ${project.name}`,{projectId:project.id});
    return project;
  }

  updateProject(id:string,dto:UpdateProjectDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const project=this.store.projects.find((p)=>p.id===id);
    if(!project) throw new NotFoundException('Project not found');
    if(dto.name!==undefined) project.name=escapeHtml(dto.name.trim());
    if(dto.location!==undefined) project.location=escapeHtml(dto.location.trim());
    if(dto.status!==undefined) project.status=dto.status;
    this.store.persistProject(project);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Updated project ${project.name}`,
      towerName:null,
      floorNumber:null,
      status:project.status,
    });
    this.store.invalidateCache();
    this.realtime.publish('project.changed',`Project updated: ${project.name}`,{projectId:project.id});
    return project;
  }

  deleteProject(id:string,actor:AuthUser){
    this.store.assertWritable(actor);
    const idx=this.store.projects.findIndex((p)=>p.id===id);
    if(idx===-1) throw new NotFoundException('Project not found');
    const [removed]=this.store.projects.splice(idx,1);
    const towerIds=new Set(this.store.towers.filter((t)=>t.projectId===id).map((t)=>t.id));
    this.store.towers=this.store.towers.filter((t)=>t.projectId!==id);
    this.store.floors=this.store.floors.filter((f)=>!towerIds.has(f.towerId));
    this.store.issues=this.store.issues.filter((i)=>i.projectId!==id);
    this.store.comments=this.store.comments.filter((c)=>!towerIds.has(c.towerId));
    for(const [uid,up] of this.store.uploads.entries()){
      if(up.projectId===id){
        this.store.uploads.delete(uid);
        void this.minio.deleteObject(`${up.projectId}/${up.id}-${up.filename}`);
      }
    }
    this.store.deleteProjectDb(id);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Deleted project ${removed.name}`,
      towerName:null,
      floorNumber:null,
      status:'DELETED',
    });
    this.store.invalidateCache();
    this.realtime.publish('project.changed',`Project deleted: ${removed.name}`);
    return {deleted:true,id};
  }

  createTower(projectId:string,dto:CreateTowerDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const project=this.store.projects.find((p)=>p.id===projectId);
    if(!project) throw new NotFoundException('Project not found');
    const tower:TowerRecord={
      id:randomUUID(),
      projectId,
      name:escapeHtml(dto.name.trim()),
      riskLevel:2,
      progress:0,
    };
    this.store.towers.push(tower);
    this.store.persistTower(tower);
    const count=dto.floorCount||4;
    for (let i=1;i<=count;i++){
      const floor={
        id:randomUUID(),
        towerId:tower.id,
        floorNumber:i,
        completionPercentage:0,
        status:'NOT_STARTED' as const,
        updatedAt:new Date().toISOString(),
      };
      this.store.floors.push(floor);
      this.store.persistFloor(floor);
    }
    this.store.recalculateProject(projectId);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Added ${tower.name} (${count} floors)`,
      towerName:tower.name,
      floorNumber:null,
      status:'CREATED',
    });
    this.realtime.publish('project.changed',`Tower added: ${tower.name}`,{projectId});
    return {...tower,floorCount:count};
  }

  getTower(towerId:string){
    const tower=this.store.towers.find((t)=>t.id===towerId);
    if(!tower) throw new NotFoundException('Tower not found');
    const project=this.store.projects.find((p)=>p.id===tower.projectId);
    const floors=this.store.floors
      .filter((f)=>f.towerId===towerId)
      .sort((a,b)=>a.floorNumber-b.floorNumber);
    return {...tower,projectName:project?.name||'',floors};
  }

  updateTower(towerId:string,dto:UpdateTowerDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const tower=this.store.towers.find((t)=>t.id===towerId);
    if(!tower) throw new NotFoundException('Tower not found');
    if(dto.name!==undefined){
      tower.name=escapeHtml(dto.name.trim());
    }
    this.store.persistTower(tower);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Renamed tower to ${tower.name}`,
      towerName:tower.name,
      floorNumber:null,
      status:'UPDATED',
    });
    this.store.invalidateCache();
    this.realtime.publish('project.changed',`Tower renamed: ${tower.name}`,{projectId:tower.projectId});
    return tower;
  }

  deleteTower(towerId:string,actor:AuthUser){
    this.store.assertWritable(actor);
    const idx=this.store.towers.findIndex((t)=>t.id===towerId);
    if(idx===-1) throw new NotFoundException('Tower not found');
    const [removed]=this.store.towers.splice(idx,1);
    this.store.floors=this.store.floors.filter((f)=>f.towerId!==towerId);
    this.store.comments=this.store.comments.filter((c)=>c.towerId!==towerId);
    this.store.deleteTowerDb(towerId);
    this.store.recalculateProject(removed.projectId);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Deleted tower ${removed.name}`,
      towerName:removed.name,
      floorNumber:null,
      status:'DELETED',
    });
    this.realtime.publish('project.changed',`Tower deleted: ${removed.name}`,{projectId:removed.projectId});
    return {deleted:true,id:towerId,projectId:removed.projectId};
  }

  addFloor(towerId:string,dto:AddFloorDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const tower=this.store.towers.find((t)=>t.id===towerId);
    if(!tower) throw new NotFoundException('Tower not found');
    const existing=this.store.floors.filter((f)=>f.towerId===towerId);
    const nextNum=existing.length?Math.max(...existing.map((f)=>f.floorNumber))+1:1;
    const floorNumber=dto.floorNumber??nextNum;
    const pct=Math.max(0,Math.min(100,Math.round(dto.completionPercentage??0)));
    const floor={
      id:randomUUID(),
      towerId,
      floorNumber,
      label:dto.label?.trim()?escapeHtml(dto.label.trim()):null,
      completionPercentage:pct,
      status:(pct>=100?'COMPLETED':pct>0?'IN_PROGRESS':'NOT_STARTED') as 'NOT_STARTED'|'IN_PROGRESS'|'COMPLETED',
      updatedAt:new Date().toISOString(),
    };
    this.store.floors.push(floor);
    this.store.persistFloor(floor);
    this.store.recalculateProject(tower.projectId);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Added Floor ${floorNumber}${floor.label?` (${floor.label})`:''} to ${tower.name}`,
      towerName:tower.name,
      floorNumber,
      status:'CREATED',
    });
    this.realtime.publish('project.changed',`Added Floor ${floorNumber} to ${tower.name}`,{projectId:tower.projectId});
    return floor;
  }

  updateFloorDetails(floorId:string,dto:UpdateFloorDto,actor:AuthUser){
    this.store.assertWritable(actor);
    const floor=this.store.floors.find((f)=>f.id===floorId);
    if(!floor) throw new NotFoundException('Floor not found');
    if(dto.label!==undefined){
      floor.label=dto.label.trim()?escapeHtml(dto.label.trim()):null;
    }
    if(dto.floorNumber!==undefined){
      floor.floorNumber=dto.floorNumber;
    }
    floor.updatedAt=new Date().toISOString();
    this.store.persistFloor(floor);
    const tower=this.store.towers.find((t)=>t.id===floor.towerId);
    if(tower){
      this.store.addActivity({
        actorEmail:actor.email,
        action:`Updated Floor ${floor.floorNumber}${floor.label?` (${floor.label})`:''} on ${tower.name}`,
        towerName:tower.name,
        floorNumber:floor.floorNumber,
        status:'UPDATED',
      });
      this.realtime.publish('project.changed',`Updated Floor ${floor.floorNumber} on ${tower.name}`,{projectId:tower.projectId});
    }
    return floor;
  }

  deleteFloor(floorId:string,actor:AuthUser){
    this.store.assertWritable(actor);
    const idx=this.store.floors.findIndex((f)=>f.id===floorId);
    if(idx===-1) throw new NotFoundException('Floor not found');
    const [removed]=this.store.floors.splice(idx,1);
    this.store.deleteFloorDb(floorId);
    const tower=this.store.towers.find((t)=>t.id===removed.towerId);
    if(tower){
      this.store.recalculateProject(tower.projectId);
      this.store.addActivity({
        actorEmail:actor.email,
        action:`Deleted Floor ${removed.floorNumber}${removed.label?` (${removed.label})`:''} from ${tower.name}`,
        towerName:tower.name,
        floorNumber:removed.floorNumber,
        status:'DELETED',
      });
      this.realtime.publish('project.changed',`Removed Floor ${removed.floorNumber} from ${tower.name}`,{projectId:tower.projectId});
    }
    return {deleted:true,id:floorId};
  }

  updateFloorProgress(floorId:string,pctRaw:number,actor:AuthUser){
    this.store.assertWritable(actor);
    if(Number.isNaN(pctRaw)||!Number.isFinite(pctRaw)){
      throw new BadRequestException('Invalid completion percentage');
    }
    const floor=this.store.floors.find((f)=>f.id===floorId);
    if(!floor) throw new NotFoundException('Floor not found');
    const pct=Math.max(0,Math.min(100,Math.round(pctRaw)));
    floor.completionPercentage=pct;
    floor.status=pct>=100?'COMPLETED':pct>0?'IN_PROGRESS':'NOT_STARTED';
    floor.updatedAt=new Date().toISOString();
    this.store.persistFloor(floor);

    const tower=this.store.towers.find((t)=>t.id===floor.towerId);
    if(tower){
      this.store.recalculateProject(tower.projectId);
      const ev:ProgressUpdatedEvent={
        projectId:tower.projectId,
        towerId:tower.id,
        towerName:tower.name,
        floorNumber:floor.floorNumber,
        completionPercentage:pct,
        actorEmail:actor.email,
      };
      this.events.emit('progress.updated',ev);
    }
    return floor;
  }

  listAllIssues(query:{status?:string;severity?:string;projectId?:string}){
    const status=String(query.status||'').trim().toUpperCase();
    const severity=String(query.severity||'').trim().toUpperCase();
    const projectId=String(query.projectId||'').trim();
    return this.store.issues
      .filter((i)=>{
        if(status&&status!=='ALL'&&i.status!==status) return false;
        if(severity&&severity!=='ALL'&&i.severity!==severity) return false;
        if(projectId&&i.projectId!==projectId) return false;
        return true;
      })
      .map((i)=>({
        ...i,
        projectName:this.store.projects.find((p)=>p.id===i.projectId)?.name||'Unknown',
      }))
      .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  }

  createIssue(projectId:string,dto:CreateIssueDto,actor:AuthUser):SiteIssueRecord{
    this.store.assertWritable(actor);
    if(!this.store.projects.some((p)=>p.id===projectId)){
      throw new NotFoundException('Project not found');
    }
    const now=new Date().toISOString();
    const issue:SiteIssueRecord={
      id:randomUUID(),
      projectId,
      towerName:dto.towerName?escapeHtml(dto.towerName.trim()):null,
      floorNumber:dto.floorNumber??null,
      title:escapeHtml(dto.title.trim()),
      description:escapeHtml(dto.description.trim()),
      severity:dto.severity,
      status:'OPEN',
      assigneeEmail:dto.assigneeEmail.trim().toLowerCase(),
      createdBy:actor.email,
      createdAt:now,
      updatedAt:now,
    };
    this.store.issues.unshift(issue);
    this.store.persistIssue(issue);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Logged ${issue.severity} snag: ${issue.title}`,
      towerName:issue.towerName,
      floorNumber:issue.floorNumber,
      status:'ISSUE_OPEN',
    });
    this.store.invalidateCache();
    this.realtime.publish('issue.changed',`New ${issue.severity} issue: ${issue.title}`,{projectId});
    return issue;
  }

  updateIssue(issueId:string,dto:UpdateIssueDto,actor:AuthUser):SiteIssueRecord{
    this.store.assertWritable(actor);
    const issue=this.store.issues.find((i)=>i.id===issueId);
    if(!issue) throw new NotFoundException('Issue not found');
    if(dto.status) issue.status=dto.status;
    if(dto.severity) issue.severity=dto.severity;
    issue.updatedAt=new Date().toISOString();
    this.store.persistIssue(issue);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Updated issue "${issue.title}" -> ${issue.status}`,
      towerName:issue.towerName,
      floorNumber:issue.floorNumber,
      status:`ISSUE_${issue.status}`,
    });
    this.store.invalidateCache();
    this.realtime.publish('issue.changed',`Issue updated: ${issue.title} (${issue.status})`,{projectId:issue.projectId});
    return issue;
  }

  deleteIssue(issueId:string,actor:AuthUser){
    this.store.assertWritable(actor);
    const idx=this.store.issues.findIndex((i)=>i.id===issueId);
    if(idx===-1) throw new NotFoundException('Issue not found');
    const [removed]=this.store.issues.splice(idx,1);
    this.store.deleteIssueDb(issueId);
    this.store.invalidateCache();
    this.realtime.publish('issue.changed',`Issue removed: ${removed.title}`);
    return {deleted:true,id:issueId};
  }

  listComments(towerId:string):FloorCommentRecord[]{
    if(!this.store.towers.some((t)=>t.id===towerId)){
      throw new NotFoundException('Tower not found');
    }
    return this.store.comments
      .filter((c)=>c.towerId===towerId)
      .sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  }

  addComment(towerId:string,dto:CreateCommentDto,actor:AuthUser):FloorCommentRecord{
    this.store.assertWritable(actor);
    const tower=this.store.towers.find((t)=>t.id===towerId);
    if(!tower) throw new NotFoundException('Tower not found');
    const comment:FloorCommentRecord={
      id:randomUUID(),
      towerId,
      floorNumber:dto.floorNumber??null,
      authorName:actor.name,
      authorEmail:actor.email,
      authorRole:actor.role,
      body:escapeHtml(dto.body.trim()),
      createdAt:new Date().toISOString(),
    };
    this.store.comments.push(comment);
    this.store.persistComment(comment);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Commented on ${tower.name}${dto.floorNumber?` F${dto.floorNumber}`:''}`,
      towerName:tower.name,
      floorNumber:dto.floorNumber??null,
      status:'COMMENT',
    });
    this.realtime.publish('comment.added',`${actor.name} commented on ${tower.name}`,{
      projectId:tower.projectId,
      towerId,
    });
    return comment;
  }

  getDashboardStats(){
    const cached=this.store.getCachedDashboard<Record<string,unknown>>();
    if(cached) return {...cached,cacheHit:true};

    const totalProjects=this.store.projects.length;
    const totalTowers=this.store.towers.length;
    const completedFloors=this.store.floors.filter((f)=>f.completionPercentage>=100).length;
    const overallProgress=this.store.floors.length
      ?Math.round(this.store.floors.reduce((a,f)=>a+f.completionPercentage,0)/this.store.floors.length)
      :0;
    const openIssues=this.store.issues.filter((i)=>i.status!=='RESOLVED').length;
    const criticalIssues=this.store.issues.filter((i)=>i.status!=='RESOLVED'&&i.severity==='CRITICAL').length;

    const planned=[12,24,36,48,60,72,84,96];
    const weeklyTrend=planned.map((p,i)=>({
      week:`Wk ${i+1}`,
      planned:p,
      actual:i===7?overallProgress:Math.max(0,Math.round((overallProgress/8)*(i+1))),
    }));

    const towerComparison=this.store.towers.map((t)=>({
      id:t.id,
      name:t.name,
      progress:t.progress,
      riskLevel:t.riskLevel,
      riskLabel:t.riskLevel===2?'Critical':t.riskLevel===1?'At Risk':'On Track',
    }));

    const stats={
      totalProjects,
      totalTowers,
      completedFloors,
      totalFloors:this.store.floors.length,
      overallProgress,
      openIssues,
      criticalIssues,
      weeklyTrend,
      towerComparison,
      cacheHit:false,
    };
    this.store.setCachedDashboard(stats);
    return stats;
  }

  getActivityLogs(query:{page?:string;limit?:string;search?:string;status?:string}){
    const search=String(query.search||'').trim().toLowerCase();
    const status=String(query.status||'').trim().toUpperCase();
    const page=Math.max(1,parseInt(query.page||'1',10)||1);
    const limit=Math.min(50,Math.max(1,parseInt(query.limit||'10',10)||10));

    const filtered=this.store.activityLogs.filter((a)=>{
      if(search&&!a.action.toLowerCase().includes(search)&&!a.actorEmail.toLowerCase().includes(search)) return false;
      if(status&&status!=='ALL'&&a.status!==status) return false;
      return true;
    });

    const total=filtered.length;
    const totalPages=Math.max(1,Math.ceil(total/limit));
    const safePage=Math.min(page,totalPages);
    const start=(safePage-1)*limit;
    return {
      items:filtered.slice(start,start+limit),
      page:safePage,
      limit,
      total,
      totalPages,
    };
  }
}

@ApiTags('projects')
@ApiBearerAuth()
@Controller()
export class ProjectsController {
  constructor(private readonly svc:ProjectsService) {}

  @Get('dashboard/stats')
  @Roles('SE')
  @ApiOperation({summary:'KPI stats, planned vs actual trend, open issues, and tower risk comparison'})
  dashboard(){
    return this.svc.getDashboardStats();
  }

  @Get('activity')
  @Roles('SE')
  @ApiOperation({summary:'Paginated & searchable audit activity trail'})
  activity(@Query() q:{page?:string;limit?:string;search?:string;status?:string}){
    return this.svc.getActivityLogs(q);
  }

  @Get('projects')
  @Roles('SE')
  @ApiOperation({summary:'List projects with search, status filter, sort, and offset pagination'})
  list(@Query() q:{search?:string;status?:string;sort?:string;order?:string;page?:string;limit?:string}){
    return this.svc.listProjects(q);
  }

  @Get('projects/export/csv')
  @Roles('SE')
  @Header('Content-Type','text/csv; charset=utf-8')
  @Header('Content-Disposition','attachment; filename="buildtrack-projects.csv"')
  @ApiOperation({summary:'Export project portfolio as formula-safe CSV'})
  exportCsv(){
    return this.svc.exportProjectsCsv();
  }

  @Get('projects/:id')
  @Roles('SE')
  @ApiOperation({summary:'Get project details with tower grid'})
  getOne(@Param('id') id:string){
    return this.svc.getProject(id);
  }

  @Post('projects')
  @Roles('PM')
  @ApiOperation({summary:'Create project (PM+ required)'})
  create(@Body() dto:CreateProjectDto,@CurrentUser() user:AuthUser){
    return this.svc.createProject(dto,user);
  }

  @Patch('projects/:id')
  @Roles('PM')
  @ApiOperation({summary:'Update project (PM+ required)'})
  update(@Param('id') id:string,@Body() dto:UpdateProjectDto,@CurrentUser() user:AuthUser){
    return this.svc.updateProject(id,dto,user);
  }

  @Delete('projects/:id')
  @Roles('PM')
  @ApiOperation({summary:'Delete project and cascade towers/floors/issues (PM+ required)'})
  remove(@Param('id') id:string,@CurrentUser() user:AuthUser){
    return this.svc.deleteProject(id,user);
  }

  @Post('projects/:id/towers')
  @Roles('PM')
  @ApiOperation({summary:'Add tower to project (PM+ required)'})
  createTower(@Param('id') id:string,@Body() dto:CreateTowerDto,@CurrentUser() user:AuthUser){
    return this.svc.createTower(id,dto,user);
  }

  @Get('towers/:towerId')
  @Roles('SE')
  @ApiOperation({summary:'Get tower detail with floor-by-floor progress'})
  getTower(@Param('towerId') towerId:string){
    return this.svc.getTower(towerId);
  }

  @Patch('towers/:towerId')
  @Roles('PM')
  @ApiOperation({summary:'Rename tower (PM+ required)'})
  updateTower(@Param('towerId') towerId:string,@Body() dto:UpdateTowerDto,@CurrentUser() user:AuthUser){
    return this.svc.updateTower(towerId,dto,user);
  }

  @Delete('towers/:towerId')
  @Roles('PM')
  @ApiOperation({summary:'Delete tower and its floors/comments (PM+ required)'})
  deleteTower(@Param('towerId') towerId:string,@CurrentUser() user:AuthUser){
    return this.svc.deleteTower(towerId,user);
  }

  @Post('towers/:towerId/floors')
  @Roles('PM')
  @ApiOperation({summary:'Add a floor with optional custom label to a tower (PM+ required)'})
  addFloor(@Param('towerId') towerId:string,@Body() dto:AddFloorDto,@CurrentUser() user:AuthUser){
    return this.svc.addFloor(towerId,dto,user);
  }

  @Patch('floors/:floorId')
  @Roles('PM')
  @ApiOperation({summary:'Rename/update floor label or number (PM+ required)'})
  updateFloorDetails(@Param('floorId') floorId:string,@Body() dto:UpdateFloorDto,@CurrentUser() user:AuthUser){
    return this.svc.updateFloorDetails(floorId,dto,user);
  }

  @Delete('floors/:floorId')
  @Roles('PM')
  @ApiOperation({summary:'Remove a floor from a tower and recalculate progress (PM+ required)'})
  deleteFloor(@Param('floorId') floorId:string,@CurrentUser() user:AuthUser){
    return this.svc.deleteFloor(floorId,user);
  }

  @Get('towers/:towerId/comments')
  @Roles('SE')
  @ApiOperation({summary:'List discussion comments for a tower'})
  listComments(@Param('towerId') towerId:string){
    return this.svc.listComments(towerId);
  }

  @Post('towers/:towerId/comments')
  @Roles('SE')
  @ApiOperation({summary:'Add an XSS-safe site comment to a tower'})
  addComment(@Param('towerId') towerId:string,@Body() dto:CreateCommentDto,@CurrentUser() user:AuthUser){
    return this.svc.addComment(towerId,dto,user);
  }

  @Patch('floors/:floorId/progress')
  @Roles('SE')
  @ApiOperation({summary:'Update floor completion % (SE+ required) and recalculate tower/project'})
  updateFloor(
    @Param('floorId') floorId:string,
    @Body() dto:UpdateFloorProgressDto,
    @CurrentUser() user:AuthUser,
  ){
    return this.svc.updateFloorProgress(floorId,dto.completionPercentage,user);
  }

  @Get('issues')
  @Roles('SE')
  @ApiOperation({summary:'List site issues / snags across projects'})
  listIssues(@Query() q:{status?:string;severity?:string;projectId?:string}){
    return this.svc.listAllIssues(q);
  }

  @Get('projects/:id/issues')
  @Roles('SE')
  @ApiOperation({summary:'List site issues / snags for one project'})
  listProjectIssues(@Param('id') id:string){
    return this.svc.listAllIssues({projectId:id});
  }

  @Post('projects/:id/issues')
  @Roles('SE')
  @ApiOperation({summary:'Report a new site snag / issue'})
  createIssue(@Param('id') id:string,@Body() dto:CreateIssueDto,@CurrentUser() user:AuthUser){
    return this.svc.createIssue(id,dto,user);
  }

  @Patch('issues/:issueId')
  @Roles('SE')
  @ApiOperation({summary:'Update snag status or severity'})
  updateIssue(@Param('issueId') issueId:string,@Body() dto:UpdateIssueDto,@CurrentUser() user:AuthUser){
    return this.svc.updateIssue(issueId,dto,user);
  }

  @Delete('issues/:issueId')
  @Roles('PM')
  @ApiOperation({summary:'Delete a snag (PM+ required)'})
  deleteIssue(@Param('issueId') issueId:string,@CurrentUser() user:AuthUser){
    return this.svc.deleteIssue(issueId,user);
  }
}

@Module({
  controllers:[ProjectsController],
  providers:[ProjectsService,NotificationListener],
  exports:[ProjectsService],
})
export class ProjectsModule {}
