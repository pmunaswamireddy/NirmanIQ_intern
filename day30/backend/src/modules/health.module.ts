import {Module,Controller,Get} from '@nestjs/common';
import {ApiTags,ApiOperation} from '@nestjs/swagger';
import * as net from 'node:net';
import {Public} from '../common/security';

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
  @Public()
  @Get()
  @ApiOperation({summary:'Health check with live TCP probes for Postgres, Redis, and MinIO'})
  async check(){
    const [postgres,redis,minio]=await Promise.all([
      probeTcp(process.env.DB_HOST||'localhost',Number(process.env.DB_PORT||5432)),
      probeTcp(process.env.REDIS_HOST||'localhost',Number(process.env.REDIS_PORT||6379)),
      probeTcp(process.env.MINIO_HOST||'localhost',Number(process.env.MINIO_PORT||9000)),
    ]);
    return {
      status:'ok',
      mode:postgres==='up'?'connected':'in-memory-fallback',
      uptimeSeconds:Math.round(process.uptime()),
      version:'1.0.0',
      services:{postgres,redis,minio},
      timestamp:new Date().toISOString(),
    };
  }
}

@Module({
  controllers:[HealthController],
})
export class HealthModule {}
