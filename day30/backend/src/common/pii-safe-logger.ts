import {Injectable,LoggerService} from '@nestjs/common';

// ADR-051: mask emails, phone numbers, bearer tokens, passwords, and labeled names
export function maskPii(input:string):string{
  let out=input;
  out=out.replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi,'Bearer ****');
  out=out.replace(/([?&]ticket=)[A-Za-z0-9\-_.]+/gi,'$1****');
  out=out.replace(/"?(password|refreshToken|accessToken|secret)"?\s*[:=]\s*"?[^",\s}]+"?/gi,'$1=****');
  out=out.replace(/\b([a-zA-Z0-9])[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,'$1****@$2');
  out=out.replace(/(?:\+?\d[\d\s-]{5,}\d)/g,(m)=>{
    const digits=m.replace(/\D/g,'');
    return digits.length<7?m:`****${digits.slice(-4)}`;
  });
  out=out.replace(/\b(name\s*[:=]\s*)([A-Za-z])[A-Za-z]+(?:\s+([A-Za-z])[A-Za-z]+)?/gi,(_all,p,f,l)=>{
    return l?`${p}${f}**** ${l}****`:`${p}${f}****`;
  });
  return out;
}

@Injectable()
export class PiiSafeLogger implements LoggerService {
  private format(msg:unknown):string{
    if(msg instanceof Error) return msg.message;
    if(typeof msg==='string') return msg;
    try{return JSON.stringify(msg);}catch(e){return String(msg);}
  }

  private write(level:string,message:unknown,context?:string,cid?:string){
    const safe=maskPii(this.format(message));
    const ctx=context?` [${context}]`:'';
    const trace=cid?` [cid:${cid}]`:'';
    process.stdout.write(`[${level}]${ctx}${trace} ${safe}\n`);
  }

  log(message:unknown,context?:string,cid?:string){this.write('LOG',message,context,cid);}
  warn(message:unknown,context?:string,cid?:string){this.write('WARN',message,context,cid);}
  error(message:unknown,trace?:string,context?:string,cid?:string){
    const ctx=trace&&!trace.includes('\n')&&!context?trace:context;
    const line=trace&&trace.includes('\n')?` | ${maskPii(trace.split('\n')[0])}`:'';
    this.write('ERROR',`${this.format(message)}${line}`,ctx,cid);
  }
}
