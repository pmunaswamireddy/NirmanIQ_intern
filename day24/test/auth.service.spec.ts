import {Test} from '@nestjs/testing';
import {JwtModule,JwtService} from '@nestjs/jwt';
import {ConflictException,UnauthorizedException} from '@nestjs/common';
import {AuthService,InMemoryUserRepo} from '../src/auth.service';

describe('AuthService',()=>{
  let auth:AuthService;
  let jwt:JwtService;

  beforeEach(async()=>{
    const mod=await Test.createTestingModule({
      imports:[JwtModule.register({secret:'unit-test-secret',signOptions:{expiresIn:'1h'}})],
      providers:[AuthService,InMemoryUserRepo],
    }).compile();

    auth=mod.get(AuthService);
    jwt=mod.get(JwtService);
  });

  it('should hash password and issue tokens when registering a new user',async()=>{
    const res=await auth.register('alex@example.com','Password123!','PM');
    expect(res.accessToken).toBeDefined();
    expect(res.refreshToken).toBeDefined();
    expect(res.user.email).toBe('alex@example.com');

    await expect(auth.register('alex@example.com','Password123!','PM')).rejects.toThrow(ConflictException);
  });

  it('should reject unknown email or wrong password and accept valid login',async()=>{
    await auth.register('se@example.com','Password123!','SE');

    await expect(auth.login('nobody@example.com','Password123!')).rejects.toThrow(UnauthorizedException);
    await expect(auth.login('se@example.com','WrongPass!')).rejects.toThrow(UnauthorizedException);

    const res=await auth.login('se@example.com','Password123!');
    expect(res.user.role).toBe('SE');
    expect(res.accessToken).toBeTruthy();
  });

  it('should rotate valid refresh token, reject expired token, and detect token reuse',async()=>{
    const initial=await auth.register('pm@example.com','Password123!','PM');

    // Valid rotation
    const rotated=await auth.refreshToken(initial.refreshToken);
    expect(rotated.accessToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);

    // Reuse detection: replaying the already-rotated old refresh token must fail and revoke session
    await expect(auth.refreshToken(initial.refreshToken)).rejects.toThrow(/reuse detected/);
    await expect(auth.refreshToken(rotated.refreshToken)).rejects.toThrow(UnauthorizedException);

    // Expired token rejection
    const expiredToken=jwt.sign({sub:'u1',email:'pm@example.com',role:'PM',jti:'old'},{expiresIn:'-10s'});
    await expect(auth.refreshToken(expiredToken)).rejects.toThrow(/invalid or expired/);
  });
});
