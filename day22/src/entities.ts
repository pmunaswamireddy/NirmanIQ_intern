import {
  Entity,PrimaryGeneratedColumn,Column,Index,ManyToOne,OneToMany,ManyToMany,JoinColumn,JoinTable,CreateDateColumn,
} from 'typeorm';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'varchar',length:120})
  name!:string;

  @Column({type:'varchar',length:150,unique:true})
  email!:string;

  @Column({type:'varchar',length:20,default:'PE'})
  role!:string;

  @OneToMany(()=>ProjectEntity,(p)=>p.assignedPe)
  managedProjects!:ProjectEntity[];

  @OneToMany(()=>CommentEntity,(c)=>c.author)
  comments!:CommentEntity[];
}

@Entity('projects')
@Index(['tenantId','createdAt'])
export class ProjectEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Index()
  @Column({type:'varchar',length:64,name:'tenant_id'})
  tenantId!:string;

  @Column({type:'varchar',length:120})
  name!:string;

  @Column({type:'uuid',name:'assigned_pe_id',nullable:true})
  assignedPeId!:string|null;

  @ManyToOne(()=>UserEntity,(u)=>u.managedProjects,{nullable:true})
  @JoinColumn({name:'assigned_pe_id'})
  assignedPe!:UserEntity|null;

  @ManyToMany(()=>UserEntity)
  @JoinTable({name:'project_members'})
  members!:UserEntity[];

  @OneToMany(()=>TowerEntity,(t)=>t.project)
  towers!:TowerEntity[];

  @CreateDateColumn({type:'timestamptz',name:'created_at'})
  createdAt!:Date;
}

@Entity('towers')
@Index(['projectId'])
export class TowerEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'varchar',length:60})
  name!:string;

  @Column({type:'uuid',name:'project_id'})
  projectId!:string;

  @Column({type:'uuid',name:'assigned_pe_id',nullable:true})
  assignedPeId!:string|null;

  @ManyToOne(()=>ProjectEntity,(p)=>p.towers,{onDelete:'CASCADE'})
  @JoinColumn({name:'project_id'})
  project!:ProjectEntity;

  @OneToMany(()=>FloorEntity,(f)=>f.tower)
  floors!:FloorEntity[];

  @OneToMany(()=>ProgressEntryEntity,(e)=>e.tower)
  progressEntries!:ProgressEntryEntity[];
}

@Entity('floors')
@Index(['towerId','floorNumber'])
export class FloorEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'int',name:'floor_number'})
  floorNumber!:number;

  @Column({type:'int',default:0})
  completion!:number;

  @Column({type:'uuid',name:'tower_id'})
  towerId!:string;

  @ManyToOne(()=>TowerEntity,(t)=>t.floors,{onDelete:'CASCADE'})
  @JoinColumn({name:'tower_id'})
  tower!:TowerEntity;
}

@Entity('progress_entries')
@Index(['towerId','createdAt'])
export class ProgressEntryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'int'})
  percentage!:number;

  @Column({type:'varchar',length:250,nullable:true})
  note!:string|null;

  @Column({type:'uuid',name:'tower_id'})
  towerId!:string;

  @ManyToOne(()=>TowerEntity,(t)=>t.progressEntries,{onDelete:'CASCADE'})
  @JoinColumn({name:'tower_id'})
  tower!:TowerEntity;

  @OneToMany(()=>CommentEntity,(c)=>c.entry)
  comments!:CommentEntity[];

  @CreateDateColumn({type:'timestamptz',name:'created_at'})
  createdAt!:Date;
}

@Entity('comments')
export class CommentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'text'})
  body!:string;

  @Column({type:'uuid',name:'entry_id'})
  entryId!:string;

  @Column({type:'uuid',name:'author_id'})
  authorId!:string;

  @ManyToOne(()=>ProgressEntryEntity,(e)=>e.comments,{onDelete:'CASCADE'})
  @JoinColumn({name:'entry_id'})
  entry!:ProgressEntryEntity;

  @ManyToOne(()=>UserEntity,(u)=>u.comments,{onDelete:'CASCADE'})
  @JoinColumn({name:'author_id'})
  author!:UserEntity;

  @CreateDateColumn({type:'timestamptz',name:'created_at'})
  createdAt!:Date;
}
