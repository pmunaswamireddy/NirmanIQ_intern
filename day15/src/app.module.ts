import {Module} from '@nestjs/common';
import {TypeOrmModule} from '@nestjs/typeorm';
import {AppDataSource} from './data-source';
import {AuthModule} from './auth/auth.module';
import {ProjectsModule} from './projects/projects.module';
import {TowersModule} from './towers/towers.module';

@Module({
  imports:[
    TypeOrmModule.forRoot({...AppDataSource.options,autoLoadEntities:true}),
    AuthModule,
    ProjectsModule,
    TowersModule,
  ],
})
export class AppModule {}
