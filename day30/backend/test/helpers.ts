import {JwtService} from '@nestjs/jwt';
import {AuthUser} from '../src/common/security';

export function createTestToken(jwt:JwtService,user:AuthUser):string{
  return jwt.sign({sub:user.id,name:user.name,email:user.email,role:user.role,type:'access'});
}
