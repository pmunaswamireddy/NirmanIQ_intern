import {Injectable,OnModuleInit,OnModuleDestroy} from '@nestjs/common';
import * as net from 'node:net';
import {PiiSafeLogger} from '../common/pii-safe-logger';

type RespValue=string|number|null|RespValue[];

export function encodeRespCommand(args:string[]):Buffer{
  const parts:Buffer[]=[Buffer.from(`*${args.length}\r\n`)];
  for(const arg of args){
    const buf=Buffer.from(String(arg),'utf8');
    parts.push(Buffer.from(`$${buf.length}\r\n`));
    parts.push(buf);
    parts.push(Buffer.from('\r\n'));
  }
  return Buffer.concat(parts);
}

// Parses one complete RESP2 reply from buffer; returns null when more bytes are needed
export function parseRespReply(buf:Buffer,offset:number=0):{value:RespValue;nextOffset:number}|null{
  if(offset>=buf.length) return null;
  const prefix=String.fromCharCode(buf[offset]);
  const lineEnd=buf.indexOf('\r\n',offset+1);
  if(lineEnd===-1) return null;
  const header=buf.slice(offset+1,lineEnd).toString('utf8');

  if(prefix==='+'||prefix==='-'){
    return {value:header,nextOffset:lineEnd+2};
  }
  if(prefix===':'){
    return {value:parseInt(header,10),nextOffset:lineEnd+2};
  }
  if(prefix==='$'){
    const len=parseInt(header,10);
    if(len<0) return {value:null,nextOffset:lineEnd+2};
    const start=lineEnd+2;
    const end=start+len;
    if(buf.length<end+2) return null;
    return {value:buf.slice(start,end).toString('utf8'),nextOffset:end+2};
  }
  if(prefix==='*'){
    const count=parseInt(header,10);
    if(count<0) return {value:null,nextOffset:lineEnd+2};
    const items:RespValue[]=[];
    let pos=lineEnd+2;
    for (let i=0;i<count;i++){
      const res=parseRespReply(buf,pos);
      if(!res) return null;
      items.push(res.value);
      pos=res.nextOffset;
    }
    return {value:items,nextOffset:pos};
  }
  return null;
}

@Injectable()
export class RedisService implements OnModuleInit,OnModuleDestroy {
  private socket:net.Socket|null=null;
  private buffer:Buffer=Buffer.alloc(0);
  private pending:{resolve:(v:RespValue)=>void;reject:(e:Error)=>void}[]=[];
  private connected=false;

  constructor(private readonly logger:PiiSafeLogger) {}

  isConnected():boolean{
    return this.connected;
  }

  async onModuleInit(){
    if(process.env.NODE_ENV==='test'||!process.env.REDIS_HOST){
      return;
    }
    await this.connect();
  }

  async onModuleDestroy(){
    if(this.socket){
      this.socket.destroy();
      this.socket=null;
    }
    this.connected=false;
    for(const p of this.pending){
      p.reject(new Error('Redis connection closed'));
    }
    this.pending=[];
  }

  private async connect():Promise<boolean>{
    const host=process.env.REDIS_HOST||'localhost';
    const port=Number(process.env.REDIS_PORT||6379);

    for (let attempt=1;attempt<=3;attempt++){
      const ok=await new Promise<boolean>((resolve)=>{
        const sock=net.createConnection({host,port});
        let settled=false;
        const done=(res:boolean)=>{
          if(settled) return;
          settled=true;
          resolve(res);
        };
        sock.setTimeout(1500);
        sock.once('connect',()=>{
          sock.setTimeout(0);
          this.socket=sock;
          this.buffer=Buffer.alloc(0);
          this.connected=true;
          this.attachListeners(sock);
          done(true);
        });
        sock.once('error',()=>{
          sock.destroy();
          done(false);
        });
        sock.once('timeout',()=>{
          sock.destroy();
          done(false);
        });
      });
      if(ok){
        try{
          const pong=await this.send(['PING']);
          if(pong==='PONG'){
            this.logger.log(`Connected to Redis at ${host}:${port}`,'RedisService');
            return true;
          }
        }catch(e){
          this.connected=false;
        }
      }
      if(attempt<3) await new Promise((r)=>setTimeout(r,400));
    }
    this.logger.warn('Redis unreachable; falling back to in-memory cache/queue','RedisService');
    return false;
  }

  private attachListeners(sock:net.Socket){
    sock.on('data',(chunk:Buffer)=>{
      this.buffer=Buffer.concat([this.buffer,chunk]);
      while(this.pending.length>0){
        const parsed=parseRespReply(this.buffer,0);
        if(!parsed) break;
        this.buffer=this.buffer.slice(parsed.nextOffset);
        const waiter=this.pending.shift();
        waiter?.resolve(parsed.value);
      }
    });
    sock.on('error',()=>{
      this.connected=false;
    });
    sock.on('close',()=>{
      this.connected=false;
      this.socket=null;
      while(this.pending.length>0){
        this.pending.shift()?.reject(new Error('Redis disconnected'));
      }
    });
  }

  private send(args:string[]):Promise<RespValue>{
    if(!this.socket||!this.connected){
      return Promise.reject(new Error('Redis not connected'));
    }
    return new Promise((resolve,reject)=>{
      this.pending.push({resolve,reject});
      this.socket!.write(encodeRespCommand(args),(err)=>{
        if(err){
          const idx=this.pending.findIndex((p)=>p.resolve===resolve);
          if(idx>=0) this.pending.splice(idx,1);
          reject(err);
        }
      });
    });
  }

  async lpush(key:string,value:string):Promise<boolean>{
    if(!this.connected) return false;
    try{
      await this.send(['LPUSH',key,value]);
      return true;
    }catch(e){
      return false;
    }
  }

  async rpop(key:string):Promise<string|null>{
    if(!this.connected) return null;
    try{
      const res=await this.send(['RPOP',key]);
      return typeof res==='string'?res:null;
    }catch(e){
      return null;
    }
  }

  async llen(key:string):Promise<number>{
    if(!this.connected) return 0;
    try{
      const res=await this.send(['LLEN',key]);
      return typeof res==='number'?res:0;
    }catch(e){
      return 0;
    }
  }

  async incr(key:string):Promise<number>{
    if(!this.connected) return 0;
    try{
      const res=await this.send(['INCR',key]);
      return typeof res==='number'?res:0;
    }catch(e){
      return 0;
    }
  }

  async get(key:string):Promise<string|null>{
    if(!this.connected) return null;
    try{
      const res=await this.send(['GET',key]);
      return typeof res==='string'?res:null;
    }catch(e){
      return null;
    }
  }

  async setEx(key:string,ttlSec:number,value:string):Promise<boolean>{
    if(!this.connected) return false;
    try{
      await this.send(['SET',key,value,'EX',String(Math.max(1,Math.floor(ttlSec)))]);
      return true;
    }catch(e){
      return false;
    }
  }

  async del(key:string):Promise<void>{
    if(!this.connected) return;
    try{
      await this.send(['DEL',key]);
    }catch(e){
      // ignore cache delete error
    }
  }
}
