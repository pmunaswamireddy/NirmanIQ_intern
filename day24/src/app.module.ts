import {Module} from '@nestjs/common';
import {JwtModule} from '@nestjs/jwt';
import {AuthService,InMemoryUserRepo} from './auth.service';
import {ProjectService,InMemoryProjectRepo,PROJECT_REPO} from './project.service';
import {ProjectController,JwtAuthGuard,RolesGuard} from './project.controller';

@Module({
  imports:[JwtModule.register({secret:'day24-test-secret',signOptions:{expiresIn:'1h'}})],
  controllers:[ProjectController],
  providers:[
    AuthService,
    InMemoryUserRepo,
    ProjectService,
    {provide:PROJECT_REPO,useClass:InMemoryProjectRepo},
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class AppModule {}
