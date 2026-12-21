import {Test} from '@nestjs/testing';
import {JwtModule} from '@nestjs/jwt';
import {ConflictException,UnauthorizedException} from '@nestjs/common';
import {randomBytes} from 'node:crypto';
import {maskPii,PiiSafeLogger} from '../src/common/pii-safe-logger';
import {escapeHtml,sanitizeFilename,envValidationSchema} from '../src/common/http-infra';
import {StoreService} from '../src/modules/store.service';
import {AuthService} from '../src/modules/auth.module';

describe('Security helpers & PiiSafeLogger',()=>{
  it('masks emails, phones, bearer tokens, passwords, and labeled names',()=>{
    const raw='Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc.def email=pm@example.com phone=+91-9876543210 password=Secret123! name=Alex PM';
    const masked=maskPii(raw);
    expect(masked).not.toContain('pm@example.com');
    expect(masked).not.toContain('987654');
    expect(masked).not.toContain('eyJhbGci');
    expect(masked).not.toContain('Secret123!');
    expect(masked).toContain('Bearer ****');
    expect(masked).toContain('password=****');
    expect(masked).toContain('****3210');
    expect(masked).toContain('A**** P****');
  });

  it('logs Error instances without crashing or producing {}',()=>{
    const logger=new PiiSafeLogger();
    const spy=jest.spyOn(process.stdout,'write').mockImplementation(()=>true);
    logger.error(new Error('failed for se@example.com'),'Error: failed\n  at test.ts:1:1','Ctx');
    logger.log({token:'abc',email:'pm@example.com'},'Ctx','cid-12345678');
    logger.warn('simple warn');
    expect(spy).toHaveBeenCalled();
    const out=spy.mock.calls.map((c)=>String(c[0])).join('');
    expect(out).toContain('s****@example.com');
    expect(out).not.toContain('se@example.com');
    spy.mockRestore();
  });

  it('escapes HTML payloads to neutralize stored XSS',()=>{
    const safe=escapeHtml('<script>alert("xss")</script>');
    expect(safe).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('sanitizes filenames against path traversal and null bytes',()=>{
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('..\\..\\win\\evil\0.jpg')).toBe('evil.jpg');
    expect(sanitizeFilename('floor 3..pour!.png')).toBe('floor_3.pour_.png');
    expect(sanitizeFilename('')).toBe('upload.bin');
  });

  it('requires JWT_SECRET in production env schema',()=>{
    const prodBad=envValidationSchema.validate({NODE_ENV:'production'});
    expect(prodBad.error).toBeDefined();
    const devOk=envValidationSchema.validate({NODE_ENV:'test'});
    expect(devOk.error).toBeUndefined();
  });
});

describe('AuthService',()=>{
  let store:StoreService;
  let auth:AuthService;

  beforeEach(async ()=>{
    const secret=randomBytes(32).toString('hex');
    const mod=await Test.createTestingModule({
      imports:[JwtModule.register({secret,signOptions:{expiresIn:'1h'}})],
      providers:[StoreService,PiiSafeLogger,AuthService],
    }).compile();
    store=mod.get(StoreService);
    await store.seedIfEmpty();
    auth=mod.get(AuthService);
  });

  it('registers a new SE user and rejects duplicate email',async ()=>{
    const res=await auth.register({name:'New Eng',email:'new@example.com',password:'StrongPass1!'});
    expect(res.user.role).toBe('SE');
    expect(res.accessToken).toBeTruthy();
    await expect(auth.register({name:'Dup',email:'new@example.com',password:'StrongPass1!'})).rejects.toThrow(ConflictException);
  });

  it('logs in seeded PM and rejects wrong password or unknown email',async ()=>{
    const ok=await auth.login({email:'pm@example.com',password:'Password123!'});
    expect(ok.user.role).toBe('PM');
    expect(auth.me(ok.user.id).email).toBe('pm@example.com');
    await expect(auth.login({email:'pm@example.com',password:'wrong'})).rejects.toThrow(UnauthorizedException);
    await expect(auth.login({email:'nobody@example.com',password:'Password123!'})).rejects.toThrow(UnauthorizedException);
  });

  it('rotates refresh token and revokes session on reuse attack',async ()=>{
    const login=await auth.login({email:'se@example.com',password:'Password123!'});
    const rotated=auth.refresh({refreshToken:login.refreshToken});
    expect(rotated.refreshToken).not.toBe(login.refreshToken);

    // Replaying the old refresh token triggers reuse detection
    expect(()=>auth.refresh({refreshToken:login.refreshToken})).toThrow(UnauthorizedException);
    // And the rotated token is also revoked now
    expect(()=>auth.refresh({refreshToken:rotated.refreshToken})).toThrow(UnauthorizedException);
  });

  it('rejects access token used on refresh endpoint and handles logout',async ()=>{
    const login=await auth.login({email:'se@example.com',password:'Password123!'});
    expect(()=>auth.refresh({refreshToken:login.accessToken})).toThrow(UnauthorizedException);
    expect(()=>auth.refresh({refreshToken:'not-a-jwt'})).toThrow(UnauthorizedException);
    expect(auth.logout(login.user.id)).toEqual({loggedOut:true});
    expect(()=>auth.refresh({refreshToken:login.refreshToken})).toThrow(UnauthorizedException);
    expect(()=>auth.me('missing-id')).toThrow(UnauthorizedException);
  });
});
