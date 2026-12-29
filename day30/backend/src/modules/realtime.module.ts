import {
  Global,Module,Injectable,Controller,Post,Sse,Query,
  UnauthorizedException,MessageEvent,
} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {ApiTags,ApiBearerAuth,ApiOperation} from '@nestjs/swagger';
import {Observable,Subject} from 'rxjs';
import {finalize,map} from 'rxjs/operators';
import {Public,CurrentUser,AuthUser} from '../common/security';

export interface RealtimeEvent {
  type:
    |'progress.updated'
    |'project.changed'
    |'issue.changed'
    |'comment.added'
    |'evidence.uploaded'
    |'evidence.processed'
    |'settings.updated'
    |'user.updated';
  message:string;
  payload?:Record<string,unknown>;
  timestamp:string;
}

@Injectable()
export class RealtimeService {
  private readonly stream$=new Subject<RealtimeEvent>();
  private subscribers=0;

  publish(type:RealtimeEvent['type'],message:string,payload?:Record<string,unknown>){
    this.stream$.next({type,message,payload,timestamp:new Date().toISOString()});
  }

  getSubscriberCount():number{
    return this.subscribers;
  }

  subscribe():Observable<MessageEvent>{
    this.subscribers++;
    return this.stream$.asObservable().pipe(
      map((ev)=>({data:JSON.stringify(ev)} as MessageEvent)),
      finalize(()=>{
        this.subscribers=Math.max(0,this.subscribers-1);
      }),
    );
  }
}

@ApiTags('realtime')
@Controller('events')
export class RealtimeController {
  constructor(
    private readonly realtime:RealtimeService,
    private readonly jwtService:JwtService,
  ) {}

  @ApiBearerAuth()
  @Post('ticket')
  @ApiOperation({summary:'Issue a short-lived SSE ticket so long-lived JWTs never appear in URLs'})
  issueTicket(@CurrentUser() user:AuthUser){
    const ticket=this.jwtService.sign(
      {sub:user.id,role:user.role,type:'sse'},
      {expiresIn:'2m'},
    );
    return {ticket,expiresInSeconds:120};
  }

  @Public()
  @Sse('stream')
  @ApiOperation({summary:'Real-time Server-Sent Events stream for dashboard, issues, comments, and settings'})
  stream(@Query('ticket') ticket:string):Observable<MessageEvent>{
    if(!ticket){
      throw new UnauthorizedException('SSE ticket required');
    }
    try{
      const payload=this.jwtService.verify(ticket) as {type?:string;sub?:string};
      if(payload.type!=='sse'||!payload.sub){
        throw new UnauthorizedException('Invalid SSE ticket');
      }
    }catch(e){
      throw new UnauthorizedException('Invalid or expired SSE ticket');
    }
    return this.realtime.subscribe();
  }
}

@Global()
@Module({
  controllers:[RealtimeController],
  providers:[RealtimeService],
  exports:[RealtimeService],
})
export class RealtimeModule {}
