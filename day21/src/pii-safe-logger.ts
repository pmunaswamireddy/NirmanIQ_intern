import {Injectable,LoggerService} from '@nestjs/common';

// ADR-051: Mask emails, phone numbers, and labeled names in all logs
export function maskPii(input:string):string{
  let out=input;
  // Mask email -> a****@domain.com
  out=out.replace(/\b([a-zA-Z0-9])[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,'$1****@$2');
  // Mask phone numbers -> ****1234
  out=out.replace(/(?:\+?\d[\d\s-]{5,}\d)/g,(m)=>{
    const digits=m.replace(/\D/g,'');
    if(digits.length<7) return m;
    return `****${digits.slice(-4)}`;
  });
  // Mask labeled person names (name=Alex Dev or user: Priya Sharma)
  out=out.replace(/\b(name\s*[:=]\s*)([A-Za-z])[A-Za-z]+(?:\s+([A-Za-z])[A-Za-z]+)?/gi,(_all,prefix,f,l)=>{
    return l?`${prefix}${f}**** ${l}****`:`${prefix}${f}****`;
  });
  return out;
}

@Injectable()
export class PiiSafeLogger implements LoggerService {
  private format(msg:unknown):string{
    if(msg instanceof Error) return msg.message;
    if(typeof msg==='string') return msg;
    return JSON.stringify(msg);
  }

  private write(level:string,message:unknown,context?:string,correlationId?:string){
    const safe=maskPii(this.format(message));
    const cid=correlationId?` [cid:${correlationId}]`:'';
    const ctx=context?` [${context}]`:'';
    process.stdout.write(`[${level}]${ctx}${cid} ${safe}\n`);
  }

  log(message:unknown,context?:string,correlationId?:string){
    this.write('LOG',message,context,correlationId);
  }

  warn(message:unknown,context?:string,correlationId?:string){
    this.write('WARN',message,context,correlationId);
  }

  error(message:unknown,trace?:string,context?:string,correlationId?:string){
    const ctx=trace&&!trace.includes('\n')&&!context?trace:context;
    const stack=trace&&trace.includes('\n')?` | ${maskPii(trace.split('\n')[0])}`:'';
    this.write('ERROR',`${this.format(message)}${stack}`,ctx,correlationId);
  }
}
