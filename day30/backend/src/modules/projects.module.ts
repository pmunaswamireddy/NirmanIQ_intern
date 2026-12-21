import {
  Module,Injectable,Controller,Get,Post,Patch,Delete,
  Body,Param,Query,NotFoundException,BadRequestException,
} from '@nestjs/common';
import {EventEmitter2,OnEvent} from '@nestjs/event-emitter';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {
  IsString,MinLength,MaxLength,IsOptional,IsIn,IsInt,Min,Max,IsNumber,
} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import {StoreService,ProjectRecord,TowerRecord} from './store.service';
import {Roles,CurrentUser,AuthUser} from '../common/security';
import {escapeHtml} from '../common/http-infra';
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

export interface ProgressUpdatedEvent {
  projectId:string;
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
    this.logger.log(`Event evidence.uploaded: ${ev.filename} by ${ev.actorEmail}`,'NotificationListener');
  }
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly store:StoreService,
    private readonly events:EventEmitter2,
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

  getProject(id:string){
    const project=this.store.projects.find((p)=>p.id===id);
    if(!project) throw new NotFoundException('Project not found');
    const towers=this.store.towers
      .filter((t)=>t.projectId===id)
      .map((t)=>({
        ...t,
        floorCount:this.store.floors.filter((f)=>f.towerId===t.id).length,
      }));
    return {...project,towers};
  }

  createProject(dto:CreateProjectDto,actor:AuthUser){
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

    const initial=dto.initialTowers||0;
    for (let i=0;i<initial;i++){
      this.createTower(project.id,{name:`Tower ${String.fromCharCode(65+i)}`,floorCount:4},actor);
    }

    this.store.addActivity({
      actorEmail:actor.email,
      action:`Created project ${project.name}`,
      towerName:null,
      floorNumber:null,
      status:'CREATED',
    });
    this.store.invalidateCache();
    return project;
  }

  updateProject(id:string,dto:UpdateProjectDto,actor:AuthUser){
    const project=this.store.projects.find((p)=>p.id===id);
    if(!project) throw new NotFoundException('Project not found');
    if(dto.name!==undefined) project.name=escapeHtml(dto.name.trim());
    if(dto.location!==undefined) project.location=escapeHtml(dto.location.trim());
    if(dto.status!==undefined) project.status=dto.status;
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Updated project ${project.name}`,
      towerName:null,
      floorNumber:null,
      status:project.status,
    });
    this.store.invalidateCache();
    return project;
  }

  deleteProject(id:string,actor:AuthUser){
    const idx=this.store.projects.findIndex((p)=>p.id===id);
    if(idx===-1) throw new NotFoundException('Project not found');
    const [removed]=this.store.projects.splice(idx,1);
    const towerIds=new Set(this.store.towers.filter((t)=>t.projectId===id).map((t)=>t.id));
    this.store.towers=this.store.towers.filter((t)=>t.projectId!==id);
    this.store.floors=this.store.floors.filter((f)=>!towerIds.has(f.towerId));
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Deleted project ${removed.name}`,
      towerName:null,
      floorNumber:null,
      status:'DELETED',
    });
    this.store.invalidateCache();
    return {deleted:true,id};
  }

  createTower(projectId:string,dto:CreateTowerDto,actor:AuthUser){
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
    const count=dto.floorCount||4;
    for (let i=1;i<=count;i++){
      this.store.floors.push({
        id:randomUUID(),
        towerId:tower.id,
        floorNumber:i,
        completionPercentage:0,
        status:'NOT_STARTED',
        updatedAt:new Date().toISOString(),
      });
    }
    this.store.recalculateProject(projectId);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Added ${tower.name} (${count} floors)`,
      towerName:tower.name,
      floorNumber:null,
      status:'CREATED',
    });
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

  updateFloorProgress(floorId:string,pctRaw:number,actor:AuthUser){
    if(Number.isNaN(pctRaw)||!Number.isFinite(pctRaw)){
      throw new BadRequestException('Invalid completion percentage');
    }
    const floor=this.store.floors.find((f)=>f.id===floorId);
    if(!floor) throw new NotFoundException('Floor not found');
    const pct=Math.max(0,Math.min(100,Math.round(pctRaw)));
    floor.completionPercentage=pct;
    floor.status=pct>=100?'COMPLETED':pct>0?'IN_PROGRESS':'NOT_STARTED';
    floor.updatedAt=new Date().toISOString();

    const tower=this.store.towers.find((t)=>t.id===floor.towerId);
    if(tower){
      this.store.recalculateProject(tower.projectId);
      const ev:ProgressUpdatedEvent={
        projectId:tower.projectId,
        towerName:tower.name,
        floorNumber:floor.floorNumber,
        completionPercentage:pct,
        actorEmail:actor.email,
      };
      this.events.emit('progress.updated',ev);
    }
    return floor;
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
      weeklyTrend,
      towerComparison,
      cacheHit:false,
    };
    this.store.setCachedDashboard(stats);
    return stats;
  }

  getActivityLogs(query:{page?:string;limit?:string}){
    const page=Math.max(1,parseInt(query.page||'1',10)||1);
    const limit=Math.min(50,Math.max(1,parseInt(query.limit||'10',10)||10));
    const total=this.store.activityLogs.length;
    const totalPages=Math.max(1,Math.ceil(total/limit));
    const safePage=Math.min(page,totalPages);
    const start=(safePage-1)*limit;
    return {
      items:this.store.activityLogs.slice(start,start+limit),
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
  @ApiOperation({summary:'KPI stats, planned vs actual trend, and tower risk comparison (TTL cached)'})
  dashboard(){
    return this.svc.getDashboardStats();
  }

  @Get('activity')
  @Roles('SE')
  @ApiOperation({summary:'Paginated audit activity trail'})
  activity(@Query() q:{page?:string;limit?:string}){
    return this.svc.getActivityLogs(q);
  }

  @Get('projects')
  @Roles('SE')
  @ApiOperation({summary:'List projects with search, status filter, sort, and offset pagination'})
  list(@Query() q:{search?:string;status?:string;sort?:string;order?:string;page?:string;limit?:string}){
    return this.svc.listProjects(q);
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
  @ApiOperation({summary:'Delete project and cascade towers/floors (PM+ required)'})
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
}

@Module({
  controllers:[ProjectsController],
  providers:[ProjectsService,NotificationListener],
  exports:[ProjectsService],
})
export class ProjectsModule {}
