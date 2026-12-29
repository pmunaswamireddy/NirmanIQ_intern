import {
  Module,Injectable,Controller,Get,Post,Patch,Body,Param,Query,
  NotFoundException,ConflictException,BadRequestException,Header,
} from '@nestjs/common';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {
  IsString,IsEmail,MinLength,MaxLength,IsIn,IsBoolean,IsOptional,IsInt,Min,Max,
} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {StoreService,UserRecord,PlatformSettings} from './store.service';
import {RedisService} from './redis.service';
import {MinioService} from './minio.service';
import {RealtimeService} from './realtime.module';
import {Roles,CurrentUser,AuthUser,RoleCode} from '../common/security';
import {escapeHtml,escapeCsvCell} from '../common/http-infra';

const ALL_ROLES:RoleCode[]=['SA','TA','PD','CXO','PM','PE','SE'];

export class AdminCreateUserDto {
  @ApiProperty({example:'Maya Director'})
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!:string;

  @ApiProperty({example:'maya@example.com'})
  @IsEmail()
  @MaxLength(120)
  email!:string;

  @ApiProperty({example:'TempPass123!'})
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!:string;

  @ApiProperty({enum:ALL_ROLES})
  @IsIn(ALL_ROLES)
  role!:RoleCode;
}

export class AdminUpdateRoleDto {
  @ApiProperty({enum:ALL_ROLES})
  @IsIn(ALL_ROLES)
  role!:RoleCode;
}

export class AdminUpdateStatusDto {
  @ApiProperty()
  @IsBoolean()
  active!:boolean;
}

export class AdminResetPasswordDto {
  @ApiProperty({example:'ResetPass123!'})
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword!:string;
}

export class UpdateSettingsDto {
  @ApiProperty({required:false})
  @IsOptional()
  @IsBoolean()
  maintenanceMode?:boolean;

  @ApiProperty({required:false})
  @IsOptional()
  @IsString()
  @MaxLength(240)
  maintenanceMessage?:string;

  @ApiProperty({required:false})
  @IsOptional()
  @IsBoolean()
  allowSelfRegistration?:boolean;

  @ApiProperty({required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(100)
  maxUploadMb?:number;

  @ApiProperty({required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(3)
  @Max(20)
  lockoutThreshold?:number;

  @ApiProperty({required:false})
  @IsOptional()
  @Type(()=>Number)
  @IsInt()
  @Min(5)
  @Max(55)
  defaultRiskThreshold?:number;
}

export interface SafeUserView {
  id:string;
  name:string;
  email:string;
  role:RoleCode;
  active:boolean;
  hasActiveSession:boolean;
  lastLoginAt:string|null;
  failedLogins:number;
  lockedUntil:string|null;
  createdAt:string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly store:StoreService,
    private readonly redis:RedisService,
    private readonly minio:MinioService,
    private readonly realtime:RealtimeService,
  ) {}

  private toSafe(u:UserRecord):SafeUserView{
    return {
      id:u.id,
      name:u.name,
      email:u.email,
      role:u.role,
      active:u.active,
      hasActiveSession:Boolean(u.activeRefreshJti),
      lastLoginAt:u.lastLoginAt,
      failedLogins:u.failedLogins,
      lockedUntil:u.lockedUntil,
      createdAt:u.createdAt,
    };
  }

  private countActiveSuperAdmins():number{
    return this.store.users.filter((u)=>u.role==='SA'&&u.active).length;
  }

  listUsers(query:{search?:string;role?:string;status?:string}):SafeUserView[]{
    const search=String(query.search||'').trim().toLowerCase();
    const role=String(query.role||'').trim().toUpperCase();
    const status=String(query.status||'').trim().toUpperCase();
    return this.store.users
      .filter((u)=>{
        if(search&&!u.name.toLowerCase().includes(search)&&!u.email.toLowerCase().includes(search)) return false;
        if(role&&role!=='ALL'&&u.role!==role) return false;
        if(status==='ACTIVE'&&!u.active) return false;
        if(status==='SUSPENDED'&&u.active) return false;
        if(status==='LOCKED'&&!(u.lockedUntil&&new Date(u.lockedUntil).getTime()>Date.now())) return false;
        return true;
      })
      .map((u)=>this.toSafe(u));
  }

  async createUser(dto:AdminCreateUserDto,actor:AuthUser):Promise<SafeUserView>{
    const email=dto.email.trim().toLowerCase();
    if(this.store.users.some((u)=>u.email===email)){
      throw new ConflictException('Email is already registered');
    }
    const passwordHash=await bcrypt.hash(dto.password,10);
    const user:UserRecord={
      id:randomUUID(),
      name:escapeHtml(dto.name.trim()),
      email,
      passwordHash,
      role:dto.role,
      active:true,
      activeRefreshJti:null,
      lastLoginAt:null,
      failedLogins:0,
      lockedUntil:null,
      createdAt:new Date().toISOString(),
    };
    this.store.users.push(user);
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Provisioned user ${email} as ${dto.role}`,
      towerName:null,
      floorNumber:null,
      status:'USER_CREATED',
    });
    this.realtime.publish('user.updated',`New ${dto.role} user added: ${email}`);
    return this.toSafe(user);
  }

  updateRole(id:string,role:RoleCode,actor:AuthUser):SafeUserView{
    const user=this.store.users.find((u)=>u.id===id);
    if(!user) throw new NotFoundException('User not found');
    if(user.id===actor.id&&role!=='SA'){
      throw new BadRequestException('Super Admin cannot demote their own account');
    }
    if(user.role==='SA'&&role!=='SA'&&this.countActiveSuperAdmins()<=1){
      throw new BadRequestException('Cannot demote the last active Super Admin');
    }
    const prev=user.role;
    user.role=role;
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Changed role for ${user.email}: ${prev} -> ${role}`,
      towerName:null,
      floorNumber:null,
      status:'ROLE_CHANGED',
    });
    this.realtime.publish('role.changed',`Your role was updated to ${role} by Super Admin`,{
      targetUserId:user.id,
      newRole:role,
    });
    this.realtime.publish('user.updated',`Role updated for ${user.email} (${role})`);
    return this.toSafe(user);
  }

  updateStatus(id:string,active:boolean,actor:AuthUser):SafeUserView{
    const user=this.store.users.find((u)=>u.id===id);
    if(!user) throw new NotFoundException('User not found');
    if(user.id===actor.id&&!active){
      throw new BadRequestException('Super Admin cannot suspend their own account');
    }
    if(user.role==='SA'&&!active&&this.countActiveSuperAdmins()<=1){
      throw new BadRequestException('Cannot suspend the last active Super Admin');
    }
    user.active=active;
    if(!active){
      user.activeRefreshJti=null;
      this.realtime.publish('session.revoked','Your account was suspended by Super Admin.',{
        targetUserId:user.id,
        reason:'Your account was suspended by Super Admin.',
      });
    }
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`${active?'Activated':'Suspended'} account ${user.email}`,
      towerName:null,
      floorNumber:null,
      status:active?'USER_ACTIVATED':'USER_SUSPENDED',
    });
    this.realtime.publish('user.updated',`Account ${active?'activated':'suspended'}: ${user.email}`);
    return this.toSafe(user);
  }

  async resetPassword(id:string,newPassword:string,actor:AuthUser){
    const user=this.store.users.find((u)=>u.id===id);
    if(!user) throw new NotFoundException('User not found');
    user.passwordHash=await bcrypt.hash(newPassword,10);
    user.activeRefreshJti=null;
    user.failedLogins=0;
    user.lockedUntil=null;
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Reset password and revoked sessions for ${user.email}`,
      towerName:null,
      floorNumber:null,
      status:'PASSWORD_RESET',
    });
    this.realtime.publish('session.revoked','Your password was reset by Super Admin. Please sign in again.',{
      targetUserId:user.id,
      reason:'Your password was reset by Super Admin. Please sign in again.',
    });
    this.realtime.publish('user.updated',`Password reset for ${user.email}`);
    return {reset:true,user:this.toSafe(user)};
  }

  unlockUser(id:string,actor:AuthUser):SafeUserView{
    const user=this.store.users.find((u)=>u.id===id);
    if(!user) throw new NotFoundException('User not found');
    user.failedLogins=0;
    user.lockedUntil=null;
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Unlocked account ${user.email}`,
      towerName:null,
      floorNumber:null,
      status:'USER_UNLOCKED',
    });
    return this.toSafe(user);
  }

  revokeSessions(id:string,actor:AuthUser):SafeUserView{
    const user=this.store.users.find((u)=>u.id===id);
    if(!user) throw new NotFoundException('User not found');
    user.activeRefreshJti=null;
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Revoked active sessions for ${user.email}`,
      towerName:null,
      floorNumber:null,
      status:'SESSION_REVOKED',
    });
    this.realtime.publish('session.revoked','You were signed out remotely by Super Admin.',{
      targetUserId:user.id,
      reason:'You were signed out remotely by Super Admin.',
    });
    this.realtime.publish('user.updated',`Sessions revoked for ${user.email}`);
    return this.toSafe(user);
  }

  getSettings():PlatformSettings{
    return {...this.store.settings};
  }

  updateSettings(dto:UpdateSettingsDto,actor:AuthUser):PlatformSettings{
    if(dto.maintenanceMode!==undefined) this.store.settings.maintenanceMode=dto.maintenanceMode;
    if(dto.maintenanceMessage!==undefined) this.store.settings.maintenanceMessage=escapeHtml(dto.maintenanceMessage.trim());
    if(dto.allowSelfRegistration!==undefined) this.store.settings.allowSelfRegistration=dto.allowSelfRegistration;
    if(dto.maxUploadMb!==undefined) this.store.settings.maxUploadMb=dto.maxUploadMb;
    if(dto.lockoutThreshold!==undefined) this.store.settings.lockoutThreshold=dto.lockoutThreshold;
    if(dto.defaultRiskThreshold!==undefined){
      this.store.settings.defaultRiskThreshold=dto.defaultRiskThreshold;
      this.store.recalculateAllProjects();
    }
    this.store.persistSettings();
    this.store.addActivity({
      actorEmail:actor.email,
      action:`Updated platform settings (maintenance=${this.store.settings.maintenanceMode})`,
      towerName:null,
      floorNumber:null,
      status:'SETTINGS_UPDATED',
    });
    this.realtime.publish('settings.updated','Platform settings updated by Super Admin',{
      maintenanceMode:this.store.settings.maintenanceMode,
      maintenanceMessage:this.store.settings.maintenanceMessage,
      allowSelfRegistration:this.store.settings.allowSelfRegistration,
    });
    return {...this.store.settings};
  }

  getActiveSessions(){
    const active=this.store.users.filter((u)=>Boolean(u.activeRefreshJti)).map((u)=>this.toSafe(u));
    return {activeCount:active.length,sessions:active};
  }

  async getSystemHealth(){
    const mem=process.memoryUsage();
    const [pendingJobs,processedRaw]=this.redis.isConnected()
      ?await Promise.all([this.redis.llen('queue:file-processing'),this.redis.get('jobs:processed')])
      :[0,null];
    return {
      nodeVersion:process.version,
      uptimeSeconds:Math.round(process.uptime()),
      memoryHeapMb:Math.round((mem.heapUsed/1024/1024)*10)/10,
      memoryRssMb:Math.round((mem.rss/1024/1024)*10)/10,
      dashboardCacheWarm:this.store.hasValidCache(),
      sseSubscribers:this.realtime.getSubscriberCount(),
      infrastructure:{
        persistence:this.store.isDbConnected()?'postgresql':'in-memory',
        queue:this.redis.isConnected()?'redis':'in-memory',
        storage:this.minio.isConnected()?'minio':'in-memory',
      },
      queueStats:{
        pendingJobs,
        processedJobs:processedRaw?parseInt(processedRaw,10)||0:0,
      },
      counts:{
        users:this.store.users.length,
        activeUsers:this.store.users.filter((u)=>u.active).length,
        projects:this.store.projects.length,
        towers:this.store.towers.length,
        floors:this.store.floors.length,
        issues:this.store.issues.length,
        openIssues:this.store.issues.filter((i)=>i.status!=='RESOLVED').length,
        comments:this.store.comments.length,
        uploads:this.store.uploads.size,
        auditLogs:this.store.activityLogs.length,
      },
      timestamp:new Date().toISOString(),
    };
  }

  exportAuditCsv():string{
    const header='id,timestamp,actorEmail,status,towerName,floorNumber,action';
    const rows=this.store.activityLogs.map((a)=>[
      a.id,
      a.createdAt,
      a.actorEmail,
      a.status,
      a.towerName||'',
      a.floorNumber??'',
      a.action,
    ].map(escapeCsvCell).join(','));
    return [header,...rows].join('\n');
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('SA')
@Controller('admin')
export class AdminController {
  constructor(private readonly svc:AdminService) {}

  @Get('users')
  @ApiOperation({summary:'List all platform users (Super Admin only)'})
  listUsers(@Query() q:{search?:string;role?:string;status?:string}){
    return this.svc.listUsers(q);
  }

  @Post('users')
  @ApiOperation({summary:'Provision a new user with any role (Super Admin only)'})
  createUser(@Body() dto:AdminCreateUserDto,@CurrentUser() actor:AuthUser){
    return this.svc.createUser(dto,actor);
  }

  @Patch('users/:id/role')
  @ApiOperation({summary:'Change user role (Super Admin only)'})
  updateRole(@Param('id') id:string,@Body() dto:AdminUpdateRoleDto,@CurrentUser() actor:AuthUser){
    return this.svc.updateRole(id,dto.role,actor);
  }

  @Patch('users/:id/status')
  @ApiOperation({summary:'Activate or suspend a user account immediately (Super Admin only)'})
  updateStatus(@Param('id') id:string,@Body() dto:AdminUpdateStatusDto,@CurrentUser() actor:AuthUser){
    return this.svc.updateStatus(id,dto.active,actor);
  }

  @Post('users/:id/reset-password')
  @ApiOperation({summary:'Reset user password and revoke sessions (Super Admin only)'})
  resetPassword(@Param('id') id:string,@Body() dto:AdminResetPasswordDto,@CurrentUser() actor:AuthUser){
    return this.svc.resetPassword(id,dto.newPassword,actor);
  }

  @Post('users/:id/unlock')
  @ApiOperation({summary:'Unlock brute-force-locked user account (Super Admin only)'})
  unlock(@Param('id') id:string,@CurrentUser() actor:AuthUser){
    return this.svc.unlockUser(id,actor);
  }

  @Post('users/:id/revoke-sessions')
  @ApiOperation({summary:'Force sign-out a user across devices (Super Admin only)'})
  revoke(@Param('id') id:string,@CurrentUser() actor:AuthUser){
    return this.svc.revokeSessions(id,actor);
  }

  @Get('settings')
  @ApiOperation({summary:'Get platform feature flags and security settings'})
  getSettings(){
    return this.svc.getSettings();
  }

  @Patch('settings')
  @ApiOperation({summary:'Update feature flags, upload limit, lockout policy, or maintenance mode'})
  updateSettings(@Body() dto:UpdateSettingsDto,@CurrentUser() actor:AuthUser){
    return this.svc.updateSettings(dto,actor);
  }

  @Get('sessions')
  @ApiOperation({summary:'List active refresh-token sessions'})
  sessions(){
    return this.svc.getActiveSessions();
  }

  @Get('system')
  @ApiOperation({summary:'Runtime memory, uptime, SSE subscriber, and entity telemetry'})
  system(){
    return this.svc.getSystemHealth();
  }

  @Get('audit/export')
  @Header('Content-Type','text/csv; charset=utf-8')
  @Header('Content-Disposition','attachment; filename="buildtrack-audit-log.csv"')
  @ApiOperation({summary:'Export audit log as formula-safe CSV'})
  exportAudit(){
    return this.svc.exportAuditCsv();
  }
}

@Module({
  controllers:[AdminController],
  providers:[AdminService],
  exports:[AdminService],
})
export class AdminModule {}
