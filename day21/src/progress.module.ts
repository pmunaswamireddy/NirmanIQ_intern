import {Module,Injectable,Controller,Post,Get,Body,UseGuards} from '@nestjs/common';
import {EventEmitter2,OnEvent} from '@nestjs/event-emitter';
import {PiiSafeLogger} from './pii-safe-logger';
import {Roles,RolesGuard,Public,CurrentUser,CurrentTenant} from './auth-rbac';

export interface ProgressCreatedEvent {
  towerName:string;
  floorNumber:number;
  percentage:number;
  engineerEmail:string;
}

@Injectable()
export class NotificationListener {
  constructor(private readonly logger:PiiSafeLogger) {}

  @OnEvent('progress.created')
  handleProgressCreated(event:ProgressCreatedEvent){
    this.logger.log(
      `PE notified about new progress on ${event.towerName}, Floor ${event.floorNumber} (${event.percentage}%) by ${event.engineerEmail}`,
      'NotificationListener',
    );
  }
}

@Injectable()
export class ProgressService {
  constructor(
    private readonly events:EventEmitter2,
    private readonly logger:PiiSafeLogger,
  ) {}

  createEntry(towerName:string,floorNumber:number,percentage:number,engineerEmail:string){
    const entry={id:`prog-${Date.now()}`,towerName,floorNumber,percentage};
    this.logger.log(`Progress recorded by ${engineerEmail} on ${towerName} Floor ${floorNumber}`,'ProgressService');
    this.events.emit('progress.created',{towerName,floorNumber,percentage,engineerEmail});
    return entry;
  }
}

@Controller('progress')
@UseGuards(RolesGuard)
export class ProgressController {
  constructor(private readonly progressService:ProgressService) {}

  @Public()
  @Get('health')
  health(){
    return {status:'ok'};
  }

  @Roles('SE')
  @Post()
  create(
    @Body() body:{towerName:string;floorNumber:number;percentage:number},
    @CurrentUser() user:{email?:string},
    @CurrentTenant() tenantId:string,
  ){
    const entry=this.progressService.createEntry(
      body.towerName,
      body.floorNumber,
      body.percentage,
      user?.email||'se@example.com',
    );
    return {...entry,tenantId};
  }

  @Roles('PM')
  @Get('admin-summary')
  adminSummary(@CurrentUser() user:{role:string},@CurrentTenant() tenantId:string){
    return {viewerRole:user?.role,tenantId,message:'Accessible to PM and above (PD, CXO, TA, SA)'};
  }
}

@Module({
  controllers:[ProgressController],
  providers:[ProgressService,NotificationListener,PiiSafeLogger],
})
export class ProgressModule {}
