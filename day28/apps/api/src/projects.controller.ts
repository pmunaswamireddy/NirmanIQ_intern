import {Controller,Get,Post,Param,Body,NotFoundException} from '@nestjs/common';
import {ApiTags,ApiBearerAuth,ApiOperation,ApiResponse,ApiProperty} from '@nestjs/swagger';
import {IsString,MinLength,IsOptional,IsIn} from 'class-validator';
import {ProjectDto,ProjectStatus,CreateProjectInput,PaginatedResponse} from '@training/types';

export class CreateProjectDto implements CreateProjectInput {
  @ApiProperty({example:'Skyline Heights',minLength:3})
  @IsString()
  @MinLength(3)
  name!:string;

  @ApiProperty({example:'Hyderabad'})
  @IsString()
  location!:string;

  @ApiProperty({enum:['PLANNING','ACTIVE','COMPLETED','ON_HOLD'],required:false,default:'ACTIVE'})
  @IsOptional()
  @IsIn(['PLANNING','ACTIVE','COMPLETED','ON_HOLD'])
  status?:ProjectStatus;
}

export class ProjectResponseDto implements ProjectDto {
  @ApiProperty({example:'p1'})
  id!:string;

  @ApiProperty({example:'Skyline Heights'})
  name!:string;

  @ApiProperty({example:'Hyderabad'})
  location!:string;

  @ApiProperty({enum:['PLANNING','ACTIVE','COMPLETED','ON_HOLD']})
  status!:ProjectStatus;

  @ApiProperty({example:75})
  progress!:number;
}

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  private items:ProjectDto[]=[
    {id:'p1',name:'Skyline Heights',location:'Hyderabad',status:'ACTIVE',progress:75},
  ];

  @Get()
  @ApiOperation({summary:'List all projects'})
  @ApiResponse({status:200,description:'Paginated project list',type:[ProjectResponseDto]})
  findAll():PaginatedResponse<ProjectDto>{
    return {data:this.items,total:this.items.length,page:1,limit:10};
  }

  @Get(':id')
  @ApiOperation({summary:'Get project by ID'})
  @ApiResponse({status:200,type:ProjectResponseDto})
  @ApiResponse({status:404,description:'Project not found'})
  findOne(@Param('id') id:string):ProjectDto{
    const found=this.items.find((p)=>p.id===id);
    if(!found) throw new NotFoundException('Project not found');
    return found;
  }

  @Post()
  @ApiOperation({summary:'Create a new project (PM role)'})
  @ApiResponse({status:201,type:ProjectResponseDto})
  create(@Body() dto:CreateProjectDto):ProjectDto{
    const item:ProjectDto={
      id:`p-${Date.now()}`,
      name:dto.name,
      location:dto.location,
      status:dto.status||'ACTIVE',
      progress:0,
    };
    this.items.push(item);
    return item;
  }
}
