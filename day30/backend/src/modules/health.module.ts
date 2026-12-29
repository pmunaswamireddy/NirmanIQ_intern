import {Module,Controller,Get} from '@nestjs/common';
import {ApiTags,ApiOperation} from '@nestjs/swagger';
import * as net from 'node:net';
import {Public} from '../common/security';
import {StoreService} from './store.service';
import {RedisService} from './redis.service';
import {MinioService} from './minio.service';

function probeTcp(host:string,port:number,timeoutMs:number=250):Promise<'up'|'down'>{
  return new Promise((resolve)=>{
    const sock=net.createConnection({host,port});
    let done=false;
    const finish=(status:'up'|'down')=>{
      if(done) return;
      done=true;
      sock.destroy();
      resolve(status);
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect',()=>finish('up'));
    sock.once('error',()=>finish('down'));
    sock.once('timeout',()=>finish('down'));
  });
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly store:StoreService,
    private readonly redis:RedisService,
    private readonly minio:MinioService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({summary:'Health check with live TCP probes and actual persistence/queue/storage modes'})
  async check(){
    const [postgres,redis,minio]=await Promise.all([
      probeTcp(process.env.DB_HOST||'localhost',Number(process.env.DB_PORT||5432)),
      probeTcp(process.env.REDIS_HOST||'localhost',Number(process.env.REDIS_PORT||6379)),
      probeTcp(process.env.MINIO_HOST||'localhost',Number(process.env.MINIO_PORT||9000)),
    ]);
    const pgConnected=this.store.isDbConnected();
    const redisConnected=this.redis.isConnected();
    const minioConnected=this.minio.isConnected();
    return {
      status:'ok',
      mode:pgConnected?'connected':'in-memory-fallback',
      persistence:pgConnected?'postgresql':'in-memory',
      queue:redisConnected?'redis':'in-memory',
      storage:minioConnected?'minio':'in-memory',
      uptimeSeconds:Math.round(process.uptime()),
      version:'2.0.0',
      services:{postgres,redis,minio},
      timestamp:new Date().toISOString(),
    };
  }
}

@Module({
  controllers:[HealthController],
})
export class HealthModule {}
