import {Test} from '@nestjs/testing';
import {NotFoundException} from '@nestjs/common';
import {ProjectService,PROJECT_REPO,ProjectRepository} from '../src/project.service';

describe('ProjectService',()=>{
  let service:ProjectService;
  let mockRepo:jest.Mocked<ProjectRepository>;

  beforeEach(async()=>{
    mockRepo={
      create:jest.fn(),
      findAll:jest.fn(),
      findOne:jest.fn(),
      update:jest.fn(),
      delete:jest.fn(),
    };

    const mod=await Test.createTestingModule({
      providers:[
        ProjectService,
        {provide:PROJECT_REPO,useValue:mockRepo},
      ],
    }).compile();

    service=mod.get(ProjectService);
  });

  it('should create project when valid DTO is provided',async()=>{
    const expected={id:'p1',name:'Skyline Heights',location:'Hyderabad'};
    mockRepo.create.mockResolvedValue(expected);

    const res=await service.create({name:' Skyline Heights ',location:'Hyderabad'});
    expect(mockRepo.create).toHaveBeenCalledWith({name:'Skyline Heights',location:'Hyderabad'});
    expect(res).toEqual(expected);
  });

  it('should return all projects when findAll is called',async()=>{
    const list=[{id:'p1',name:'Skyline Heights',location:'Hyderabad'}];
    mockRepo.findAll.mockResolvedValue(list);

    await expect(service.findAll()).resolves.toEqual(list);
  });

  it('should throw NotFoundException when project is missing on findOne',async()=>{
    mockRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne('missing-id')).rejects.toThrow(NotFoundException);
  });

  it('should update project when project exists',async()=>{
    const existing={id:'p1',name:'Skyline Heights',location:'Hyderabad'};
    const updated={id:'p1',name:'Metro Plaza',location:'Hyderabad'};
    mockRepo.findOne.mockResolvedValue(existing);
    mockRepo.update.mockResolvedValue(updated);

    const res=await service.update('p1',{name:'Metro Plaza'});
    expect(res).toEqual(updated);
  });

  it('should delete project when project exists',async()=>{
    mockRepo.findOne.mockResolvedValue({id:'p1',name:'Skyline Heights',location:'Hyderabad'});
    mockRepo.delete.mockResolvedValue(true);

    await expect(service.delete('p1')).resolves.toEqual({deleted:true});
    expect(mockRepo.delete).toHaveBeenCalledWith('p1');
  });
});
