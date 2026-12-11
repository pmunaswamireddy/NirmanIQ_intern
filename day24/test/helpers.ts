import {JwtService} from '@nestjs/jwt';
import {randomUUID} from 'node:crypto';

export function createTestUser(jwtService:JwtService,role:'PM'|'SE'|'SA'='PM'){
  const user={
    id:randomUUID(),
    email:`${role.toLowerCase()}-${Date.now()}@example.com`,
    role,
  };
  const token=jwtService.sign({sub:user.id,email:user.email,role:user.role});
  return {user,token};
}
