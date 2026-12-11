import {Injectable,Controller,Get} from '@nestjs/common';
import * as net from 'node:net';

export type DependencyStatus='up'|'down';

export function probeTcp(host:string,port:number,timeoutMs:number=400):Promise<DependencyStatus>{
  return new Promise((resolve)=>{
    const socket=new net.Socket();
    let settled=false;
    const done=(status:DependencyStatus)=>{
      if(!settled){
        settled=true;
        socket.destroy();
        resolve(status);
      }
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect',()=>done('up'));
    socket.once('timeout',()=>done('down'));
    socket.once('error',()=>done('down'));
    socket.connect(port,host);
  });
}

@Injectable()
export class HealthService {
  async check(){
    const dbHost=process.env.DB_HOST||'localhost';
    const dbPort=Number(process.env.DB_PORT||5432);
    const redisHost=process.env.REDIS_HOST||'localhost';
    const redisPort=Number(process.env.REDIS_PORT||6379);
    const minioHost=process.env.MINIO_HOST||'localhost';
    const minioPort=Number(process.env.MINIO_PORT||9000);

    const [database,redis,minio]=await Promise.all([
      probeTcp(dbHost,dbPort),
      probeTcp(redisHost,redisPort),
      probeTcp(minioHost,minioPort),
    ]);

    const allUp=database==='up'&&redis==='up'&&minio==='up';
    return {
      status:allUp?'healthy':'degraded',
      services:{database,redis,minio},
      uptimeSeconds:Number(process.uptime().toFixed(2)),
      version:process.env.APP_VERSION||'1.0.0',
      timestamp:new Date().toISOString(),
    };
  }
}

@Controller('health')
export class HealthController {
  constructor(private readonly health:HealthService) {}

  @Get()
  getHealth(){
    return this.health.check();
  }
}
