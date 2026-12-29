import {
  Global,Module,Injectable,Controller,Post,Sse,Query,
  UnauthorizedException,ForbiddenException,MessageEvent,
} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {ApiTags,ApiBearerAuth,ApiOperation} from '@nestjs/swagger';
import {randomUUID} from 'node:crypto';
import {Observable,Subject} from 'rxjs';
import {filter,finalize,map} from 'rxjs/operators';
import {Public,CurrentUser,AuthUser} from '../common/security';
import {StoreService} from './store.service';

export interface RealtimeEvent {
  type:
    |'progress.updated'
    |'project.changed'
    |'issue.changed'
    |'comment.added'
    |'evidence.uploaded'
    |'evidence.processed'
    |'settings.updated'
    |'user.updated'
    |'session.revoked'
    |'role.changed';
  message:string;
  payload?:Record<string,unknown>;
  timestamp:string;
}

@Injectable()
export class RealtimeService {
  private readonly stream$=new Subject<RealtimeEvent>();
  private readonly usedTickets=new Set<string>();
  private subscribers=0;

  markTicketUsed(jti:string):boolean{
    if(this.usedTickets.has(jti)) return false;
    this.usedTickets.add(jti);
    // Keep memory bounded by expiring ticket IDs slightly past the 2m ticket TTL
    setTimeout(()=>this.usedTickets.delete(jti),150000).unref?.();
    return true;
  }

  publish(type:RealtimeEvent['type'],message:string,payload?:Record<string,unknown>){
    this.stream$.next({type,message,payload,timestamp:new Date().toISOString()});
  }

  getSubscriberCount():number{
    return this.subscribers;
  }

  subscribe(userId:string,role:string):Observable<MessageEvent>{
    this.subscribers++;
    return this.stream$.asObservable().pipe(
      // Scope targeted account events to the target user and user.updated strictly to SA
      filter((ev)=>{
        if(ev.type==='session.revoked'||ev.type==='role.changed'){
          return String(ev.payload?.targetUserId||'')===userId;
        }
        if(ev.type==='user.updated'){
          return role==='SA';
        }
        return true;
      }),
      // NestJS @Sse() serializes MessageEvent.data to JSON automatically — do not double-stringify
      map((ev)=>({data:ev} as MessageEvent)),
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
    private readonly store:StoreService,
  ) {}

  @ApiBearerAuth()
  @Post('ticket')
  @ApiOperation({summary:'Issue a single-use, short-lived SSE ticket (no long-lived JWTs in URLs)'})
  issueTicket(@CurrentUser() user:AuthUser){
    const jti=randomUUID();
    const ticket=this.jwtService.sign(
      {sub:user.id,role:user.role,jti,type:'sse'},
      {expiresIn:'2m'},
    );
    return {ticket,expiresInSeconds:120};
  }

  @Public()
  @Sse('stream')
  @ApiOperation({summary:'Real-time Server-Sent Events stream with single-use ticket & live session check'})
  stream(@Query('ticket') ticket:string):Observable<MessageEvent>{
    if(!ticket){
      throw new UnauthorizedException('SSE ticket required');
    }
    let payload:{type?:string;sub?:string;jti?:string};
    try{
      payload=this.jwtService.verify(ticket) as {type?:string;sub?:string;jti?:string};
    }catch(e){
      throw new UnauthorizedException('Invalid or expired SSE ticket');
    }
    if(payload.type!=='sse'||!payload.sub||!payload.jti){
      throw new UnauthorizedException('Invalid SSE ticket');
    }
    if(!this.realtime.markTicketUsed(payload.jti)){
      throw new UnauthorizedException('SSE ticket has already been used');
    }
    const live=this.store.users.find((u)=>u.id===payload.sub);
    if(!live||!live.active){
      throw new ForbiddenException('Account is inactive or suspended');
    }
    if(!live.activeRefreshJti){
      throw new UnauthorizedException('Session has been revoked');
    }
    return this.realtime.subscribe(live.id,live.role);
  }
}

@Global()
@Module({
  controllers:[RealtimeController],
  providers:[RealtimeService],
  exports:[RealtimeService],
})
export class RealtimeModule {}
