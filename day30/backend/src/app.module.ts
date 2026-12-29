import {Module} from '@nestjs/common';
import {APP_GUARD} from '@nestjs/core';
import {ConfigModule} from '@nestjs/config';
import {EventEmitterModule} from '@nestjs/event-emitter';
import {JwtModule} from '@nestjs/jwt';
import {ThrottlerModule,ThrottlerGuard} from '@nestjs/throttler';
import {randomBytes} from 'node:crypto';
import {CoreModule} from './modules/store.module';
import {RealtimeModule} from './modules/realtime.module';
import {AuthModule} from './modules/auth.module';
import {AdminModule} from './modules/admin.module';
import {ProjectsModule} from './modules/projects.module';
import {UploadsModule} from './modules/uploads.module';
import {HealthModule} from './modules/health.module';
import {envValidationSchema} from './common/http-infra';
import {JwtAuthGuard,RolesGuard} from './common/security';

// Never use a hardcoded fallback secret; generate a per-process random key outside production
const devEphemeralSecret=randomBytes(32).toString('hex');

@Module({
  imports:[
    ConfigModule.forRoot({
      isGlobal:true,
      validationSchema:envValidationSchema,
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([
      {name:'default',ttl:60000,limit:100},
    ]),
    JwtModule.registerAsync({
      global:true,
      useFactory:()=>({
        secret:process.env.JWT_SECRET||devEphemeralSecret,
        signOptions:{expiresIn:'1h'},
      }),
    }),
    CoreModule,
    RealtimeModule,
    AuthModule,
    AdminModule,
    ProjectsModule,
    UploadsModule,
    HealthModule,
  ],
  providers:[
    {provide:APP_GUARD,useClass:ThrottlerGuard},
    {provide:APP_GUARD,useClass:JwtAuthGuard},
    {provide:APP_GUARD,useClass:RolesGuard},
  ],
})
export class AppModule {}
