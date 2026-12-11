import {Injectable,Inject,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {IsString,MinLength,IsOptional} from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @MinLength(3)
  name!:string;

  @IsOptional()
  @IsString()
  location?:string;
}

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  name?:string;

  @IsOptional()
  @IsString()
  location?:string;
}

export interface ProjectRecord {
  id:string;
  name:string;
  location:string;
}

export const PROJECT_REPO='PROJECT_REPO';

export interface ProjectRepository {
  create(data:{name:string;location:string}):Promise<ProjectRecord>;
  findAll():Promise<ProjectRecord[]>;
  findOne(id:string):Promise<ProjectRecord|null>;
  update(id:string,data:Partial<ProjectRecord>):Promise<ProjectRecord>;
  delete(id:string):Promise<boolean>;
}

@Injectable()
export class InMemoryProjectRepo implements ProjectRepository {
  private items=new Map<string,ProjectRecord>();

  async create(data:{name:string;location:string}){
    const rec:ProjectRecord={id:randomUUID(),...data};
    this.items.set(rec.id,rec);
    return rec;
  }

  async findAll(){
    return Array.from(this.items.values());
  }

  async findOne(id:string){
    return this.items.get(id)||null;
  }

  async update(id:string,data:Partial<ProjectRecord>){
    const existing=this.items.get(id)!;
    const updated={...existing,...data};
    this.items.set(id,updated);
    return updated;
  }

  async delete(id:string){
    return this.items.delete(id);
  }
}

@Injectable()
export class ProjectService {
  constructor(@Inject(PROJECT_REPO) private readonly repo:ProjectRepository) {}

  create(dto:CreateProjectDto){
    return this.repo.create({name:dto.name.trim(),location:dto.location||'Hyderabad'});
  }

  findAll(){
    return this.repo.findAll();
  }

  async findOne(id:string){
    const item=await this.repo.findOne(id);
    if(!item) throw new NotFoundException(`Project ${id} not found`);
    return item;
  }

  async update(id:string,dto:UpdateProjectDto){
    await this.findOne(id);
    return this.repo.update(id,dto);
  }

  async delete(id:string){
    await this.findOne(id);
    await this.repo.delete(id);
    return {deleted:true};
  }
}
