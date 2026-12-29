import {Injectable,OnModuleInit} from '@nestjs/common';
import {createHash,createHmac} from 'node:crypto';
import {PiiSafeLogger} from '../common/pii-safe-logger';

function sha256Hex(data:Buffer|string):string{
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key:Buffer|string,data:string):Buffer{
  return createHmac('sha256',key).update(data,'utf8').digest();
}

export function buildSigV4Headers(params:{
  method:string;
  hostHeader:string;
  canonicalUri:string;
  payload:Buffer;
  accessKey:string;
  secretKey:string;
  region:string;
  contentType?:string;
  now?:Date;
}):Record<string,string>{
  const now=params.now||new Date();
  const amzDate=now.toISOString().replace(/[:-]|\.\d{3}/g,'');
  const dateStamp=amzDate.slice(0,8);
  const payloadHash=sha256Hex(params.payload);

  const canonicalHeaders:string[]=[
    `host:${params.hostHeader}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
  ];
  const signedHeadersList=['host','x-amz-content-sha256','x-amz-date'];
  if(params.contentType){
    canonicalHeaders.unshift(`content-type:${params.contentType}`);
    signedHeadersList.unshift('content-type');
  }
  const signedHeaders=signedHeadersList.join(';');
  const canonicalReq=[
    params.method.toUpperCase(),
    params.canonicalUri,
    '',
    canonicalHeaders.join('\n')+'\n',
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope=`${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign=['AWS4-HMAC-SHA256',amzDate,scope,sha256Hex(canonicalReq)].join('\n');

  const kDate=hmac(`AWS4${params.secretKey}`,dateStamp);
  const kRegion=hmac(kDate,params.region);
  const kService=hmac(kRegion,'s3');
  const kSigning=hmac(kService,'aws4_request');
  const signature=createHmac('sha256',kSigning).update(stringToSign,'utf8').digest('hex');

  const headers:Record<string,string>={
    'x-amz-content-sha256':payloadHash,
    'x-amz-date':amzDate,
    Authorization:`AWS4-HMAC-SHA256 Credential=${params.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if(params.contentType) headers['Content-Type']=params.contentType;
  return headers;
}

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly host:string;
  private readonly port:number;
  private readonly accessKey:string;
  private readonly secretKey:string;
  private readonly region='us-east-1';
  readonly bucket:string;
  private connected=false;

  // Fallback memory object store used only when MinIO isn't running (tests / local dev)
  private fallback=new Map<string,{buffer:Buffer;contentType:string}>();

  constructor(private readonly logger:PiiSafeLogger) {
    this.host=process.env.MINIO_HOST||'localhost';
    this.port=Number(process.env.MINIO_PORT||9000);
    this.accessKey=process.env.MINIO_USER||'';
    this.secretKey=process.env.MINIO_PASSWORD||'';
    this.bucket=process.env.MINIO_BUCKET||'construction-evidence';
  }

  isConnected():boolean{
    return this.connected;
  }

  private endpoint(key?:string):{url:string;canonicalUri:string;hostHeader:string}{
    const hostHeader=`${this.host}:${this.port}`;
    const safeKey=key?key.split('/').map(encodeURIComponent).join('/'):'';
    const canonicalUri=key?`/${this.bucket}/${safeKey}`:`/${this.bucket}`;
    return {url:`http://${hostHeader}${canonicalUri}`,canonicalUri,hostHeader};
  }

  async onModuleInit(){
    if(process.env.NODE_ENV==='test'||!this.accessKey||!this.secretKey){
      return;
    }
    await this.ensureBucket();
  }

  async ensureBucket():Promise<boolean>{
    if(!this.accessKey||!this.secretKey) return false;
    try{
      const target=this.endpoint();
      const headHeaders=buildSigV4Headers({
        method:'HEAD',
        hostHeader:target.hostHeader,
        canonicalUri:target.canonicalUri,
        payload:Buffer.alloc(0),
        accessKey:this.accessKey,
        secretKey:this.secretKey,
        region:this.region,
      });
      const head=await fetch(target.url,{method:'HEAD',headers:headHeaders});
      if(head.ok){
        this.connected=true;
        this.logger.log(`Connected to MinIO bucket '${this.bucket}'`,'MinioService');
        return true;
      }
      if(head.status===404){
        const putHeaders=buildSigV4Headers({
          method:'PUT',
          hostHeader:target.hostHeader,
          canonicalUri:target.canonicalUri,
          payload:Buffer.alloc(0),
          accessKey:this.accessKey,
          secretKey:this.secretKey,
          region:this.region,
        });
        const created=await fetch(target.url,{method:'PUT',headers:putHeaders});
        if(created.ok||created.status===409){
          this.connected=true;
          this.logger.log(`Created MinIO bucket '${this.bucket}'`,'MinioService');
          return true;
        }
      }
      this.logger.warn(`MinIO bucket check returned HTTP ${head.status}; using fallback store`,'MinioService');
    }catch(err){
      this.logger.warn(
        `MinIO unreachable (${err instanceof Error?err.message:String(err)}); using fallback store`,
        'MinioService',
      );
    }
    return false;
  }

  async putObject(objectKey:string,buffer:Buffer,contentType:string):Promise<boolean>{
    if(this.connected){
      try{
        const target=this.endpoint(objectKey);
        const headers=buildSigV4Headers({
          method:'PUT',
          hostHeader:target.hostHeader,
          canonicalUri:target.canonicalUri,
          payload:buffer,
          accessKey:this.accessKey,
          secretKey:this.secretKey,
          region:this.region,
          contentType,
        });
        const res=await fetch(target.url,{
          method:'PUT',
          headers,
          body:new Uint8Array(buffer),
        });
        if(res.ok) return true;
        this.logger.error(`MinIO PUT failed (${res.status}) for ${objectKey}`,undefined,'MinioService');
      }catch(err){
        this.logger.error(
          `MinIO PUT error for ${objectKey}: ${err instanceof Error?err.message:String(err)}`,
          undefined,
          'MinioService',
        );
      }
    }
    this.fallback.set(objectKey,{buffer,contentType});
    return false;
  }

  async getObject(objectKey:string):Promise<{buffer:Buffer;contentType:string}|null>{
    if(this.connected){
      try{
        const target=this.endpoint(objectKey);
        const headers=buildSigV4Headers({
          method:'GET',
          hostHeader:target.hostHeader,
          canonicalUri:target.canonicalUri,
          payload:Buffer.alloc(0),
          accessKey:this.accessKey,
          secretKey:this.secretKey,
          region:this.region,
        });
        const res=await fetch(target.url,{method:'GET',headers});
        if(res.ok){
          const ab=await res.arrayBuffer();
          return {
            buffer:Buffer.from(ab),
            contentType:res.headers.get('content-type')||'application/octet-stream',
          };
        }
      }catch(err){
        this.logger.error(
          `MinIO GET error for ${objectKey}: ${err instanceof Error?err.message:String(err)}`,
          undefined,
          'MinioService',
        );
      }
    }
    return this.fallback.get(objectKey)||null;
  }

  async deleteObject(objectKey:string):Promise<void>{
    this.fallback.delete(objectKey);
    if(!this.connected) return;
    try{
      const target=this.endpoint(objectKey);
      const headers=buildSigV4Headers({
        method:'DELETE',
        hostHeader:target.hostHeader,
        canonicalUri:target.canonicalUri,
        payload:Buffer.alloc(0),
        accessKey:this.accessKey,
        secretKey:this.secretKey,
        region:this.region,
      });
      await fetch(target.url,{method:'DELETE',headers});
    }catch(e){
      // ignore delete cleanup errors
    }
  }
}
