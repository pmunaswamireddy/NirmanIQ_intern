import {ProjectDto,CreateProjectInput,PaginatedResponse} from '@training/types';

export function formatProjectCard(project:ProjectDto):string{
  return `${project.name} (${project.location}) [${project.status}] - ${project.progress}%`;
}

export function buildCreatePayload(name:string,location:string):CreateProjectInput{
  return {name,location,status:'ACTIVE'};
}

export function extractItems(res:PaginatedResponse<ProjectDto>):ProjectDto[]{
  return res.data;
}
