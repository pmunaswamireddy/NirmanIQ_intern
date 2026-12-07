import { Module, Injectable, Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, NotFoundException, ParseUUIDPipe, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule, InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsString, IsOptional, MinLength, MaxLength } from 'class-validator';
import { ProjectEntity, TowerEntity, FloorEntity } from '../entities';
import { JwtAuthGuard, RolesGuard, Roles, Role } from '../auth/auth.guard';

export class CreateProjectDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  name?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

@Injectable()
export class ProjectsService implements OnModuleInit {
  constructor(
    @InjectRepository(ProjectEntity) private readonly projects: Repository<ProjectEntity>,
    @InjectRepository(TowerEntity) private readonly towers: Repository<TowerEntity>,
    @InjectRepository(FloorEntity) private readonly floors: Repository<FloorEntity>,
  ) {}

  async onModuleInit() {
    const count = await this.projects.count();
    if (count > 0) return;

    const project = await this.projects.save(
      this.projects.create({ name: 'Skyline Heights', location: 'Hyderabad', status: 'ACTIVE', progress: 33 }),
    );
    const towerA = await this.towers.save(this.towers.create({ name: 'Tower A', projectId: project.id, riskLevel: 0 }));
    const towerB = await this.towers.save(this.towers.create({ name: 'Tower B', projectId: project.id, riskLevel: 1 }));

    await this.floors.save([
      this.floors.create({ towerId: towerA.id, floorNumber: 1, completionPercentage: 100, status: 'COMPLETED' }),
      this.floors.create({ towerId: towerA.id, floorNumber: 2, completionPercentage: 50, status: 'IN_PROGRESS' }),
      this.floors.create({ towerId: towerA.id, floorNumber: 3, completionPercentage: 0, status: 'NOT_STARTED' }),
      this.floors.create({ towerId: towerB.id, floorNumber: 1, completionPercentage: 50, status: 'IN_PROGRESS' }),
      this.floors.create({ towerId: towerB.id, floorNumber: 2, completionPercentage: 0, status: 'NOT_STARTED' }),
      this.floors.create({ towerId: towerB.id, floorNumber: 3, completionPercentage: 0, status: 'NOT_STARTED' }),
    ]);
  }

  async findAll(status?: string, search?: string) {
    const query = this.projects
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.towers', 't')
      .orderBy('p.createdAt', 'DESC');

    if (status && status !== 'ALL') {
      query.andWhere('p.status = :status', { status });
    }
    if (search) {
      query.andWhere('(LOWER(p.name) LIKE :q OR LOWER(p.location) LIKE :q)', { q: `%${search.toLowerCase()}%` });
    }
    return query.getMany();
  }

  async findOne(id: string) {
    const project = await this.projects.findOne({
      where: { id },
      relations: ['towers', 'towers.floors'],
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return project;
  }

  create(dto: CreateProjectDto) {
    const project = this.projects.create({
      name: dto.name,
      location: dto.location || 'Hyderabad',
      status: dto.status || 'ACTIVE',
      progress: 0,
    });
    return this.projects.save(project);
  }

  async update(id: string, dto: UpdateProjectDto) {
    const project = await this.findOne(id);
    Object.assign(project, dto);
    return this.projects.save(project);
  }

  async remove(id: string) {
    const result = await this.projects.delete(id);
    if (!result.affected) {
      throw new NotFoundException('Project not found');
    }
    return { success: true };
  }
}

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  findAll(@Query('status') status?: string, @Query('search') search?: string) {
    return this.projectsService.findAll(status, search);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.findOne(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  create(@Body() dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.PM)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.remove(id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ProjectEntity, TowerEntity, FloorEntity])],
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
