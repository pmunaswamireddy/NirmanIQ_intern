import {DataSource} from 'typeorm';
import {UserEntity,ProjectEntity,TowerEntity,FloorEntity} from './entities';

export const AppDataSource=new DataSource({
  type:'postgres',
  host:process.env.DB_HOST||'localhost',
  port:parseInt(process.env.DB_PORT||'5432',10),
  username:process.env.DB_USER||'nirmaniq_user',
  password:process.env.DB_PASSWORD||'secretpassword',
  database:process.env.DB_NAME||'nirmaniq_training',
  synchronize:true,
  entities:[UserEntity,ProjectEntity,TowerEntity,FloorEntity],
});
