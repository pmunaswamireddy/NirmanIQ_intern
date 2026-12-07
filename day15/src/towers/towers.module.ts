import {Module,Injectable,Controller,Get,Post,Put,Patch,Delete,Param,Body,UseGuards,NotFoundException,ParseUUIDPipe} from '@nestjs/common';
import {TypeOrmModule,InjectRepository} from '@nestjs/typeorm';
import {Repository} from 'typeorm';
import {IsString,IsInt,Min,Max,IsOptional,MinLength} from 'class-validator';
import {ProjectEntity,TowerEntity,FloorEntity} from '../entities';
import {JwtAuthGuard,RolesGuard,Roles,Role} from '../auth/auth.guard';

export class CreateTowerDto {
  @IsString()
  @MinLength(2)
  name!:string;

  @IsInt()
  @Min(1)
  @Max(100)
  floorCount!:number;
}

export class UpdateTowerDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?:string;
}

export class UpdateFloorProgressDto {
  @IsInt()
  @Min(0)
  @Max(100)
  completionPercentage!:number;
}

@Injectable()
export class TowersService {
  constructor(
    @InjectRepository(ProjectEntity) private readonly projects:Repository<ProjectEntity>,
    @InjectRepository(TowerEntity) private readonly towers:Repository<TowerEntity>,
    @InjectRepository(FloorEntity) private readonly floors:Repository<FloorEntity>,
  ) {}

  async createTower(projectId:string,dto:CreateTowerDto){
    const project=await this.projects.findOne({where:{id:projectId}});
    if(!project) throw new NotFoundException('Project not found');

    const tower=await this.towers.save(this.towers.create({name:dto.name,projectId,riskLevel:0}));
    const newFloors=Array.from({length:dto.floorCount},(_,i)=>
      this.floors.create({towerId:tower.id,floorNumber:i+1,completionPercentage:0,status:'NOT_STARTED'})
    );
    await this.floors.save(newFloors);
    await this.recalculateProjectProgress(projectId);
    return this.findTower(tower.id);
  }

  async findTower(id:string){
    const tower=await this.towers.findOne({where:{id},relations:['floors','project']});
    if(!tower) throw new NotFoundException('Tower not found');
    tower.floors?.sort((a,b)=>a.floorNumber-b.floorNumber);
    return tower;
  }

  async updateTower(id:string,dto:UpdateTowerDto){
    const tower=await this.findTower(id);
    if(dto.name) tower.name=dto.name;
    return this.towers.save(tower);
  }

  async removeTower(id:string){
    const tower=await this.findTower(id);
    await this.towers.delete(id);
    await this.recalculateProjectProgress(tower.projectId);
    return {success:true};
  }

  async updateFloorProgress(floorId:string,pct:number){
    const floor=await this.floors.findOne({where:{id:floorId},relations:['tower']});
    if(!floor) throw new NotFoundException('Floor not found');

    floor.completionPercentage=pct;
    floor.status=pct>=100?'COMPLETED':pct>0?'IN_PROGRESS':'NOT_STARTED';
    const saved=await this.floors.save(floor);

    const towerFloors=await this.floors.find({where:{towerId:floor.towerId}});
    const towerAvg=towerFloors.reduce((sum,f)=>sum+Number(f.completionPercentage),0)/towerFloors.length;
    const riskLevel=towerAvg<25?2:towerAvg<60?1:0;
    await this.towers.update(floor.towerId,{riskLevel});

    await this.recalculateProjectProgress(floor.tower.projectId);
    return saved;
  }

  private async recalculateProjectProgress(projectId:string){
    const project=await this.projects.findOne({where:{id:projectId},relations:['towers','towers.floors']});
    if(!project) return;
    const allFloors=project.towers.flatMap((t)=>t.floors||[]);
    const avg=allFloors.length===0?0:Math.round(allFloors.reduce((sum,f)=>sum+Number(f.completionPercentage),0)/allFloors.length);
    await this.projects.update(projectId,{progress:avg});
  }
}

@Controller()
@UseGuards(JwtAuthGuard)
export class TowersController {
  constructor(private readonly towersService:TowersService) {}

  @Post('projects/:id/towers')
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  create(@Param('id',ParseUUIDPipe) id:string,@Body() dto:CreateTowerDto){
    return this.towersService.createTower(id,dto);
  }

  @Get('towers/:id')
  findOne(@Param('id',ParseUUIDPipe) id:string){
    return this.towersService.findTower(id);
  }

  @Put('towers/:id')
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  update(@Param('id',ParseUUIDPipe) id:string,@Body() dto:UpdateTowerDto){
    return this.towersService.updateTower(id,dto);
  }

  @Delete('towers/:id')
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  remove(@Param('id',ParseUUIDPipe) id:string){
    return this.towersService.removeTower(id);
  }

  @Patch('floors/:id/progress')
  @UseGuards(RolesGuard)
  @Roles(Role.SE,Role.PM)
  updateProgress(@Param('id',ParseUUIDPipe) id:string,@Body() dto:UpdateFloorProgressDto){
    return this.towersService.updateFloorProgress(id,dto.completionPercentage);
  }
}

@Module({
  imports:[TypeOrmModule.forFeature([ProjectEntity,TowerEntity,FloorEntity])],
  controllers:[TowersController],
  providers:[TowersService],
})
export class TowersModule {}
