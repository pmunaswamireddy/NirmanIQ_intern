import {Entity,PrimaryGeneratedColumn,Column,ManyToOne,OneToMany,JoinColumn,CreateDateColumn,UpdateDateColumn} from 'typeorm';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'varchar',length:150,unique:true})
  email!:string;

  @Column({type:'varchar',name:'password_hash'})
  passwordHash!:string;

  @Column({type:'varchar',length:20,default:'SE'})
  role!:string;
}

@Entity('projects')
export class ProjectEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'varchar',length:100})
  name!:string;

  @Column({type:'varchar',length:150,default:'Hyderabad'})
  location!:string;

  @Column({type:'varchar',length:20,default:'ACTIVE'})
  status!:string;

  @Column({type:'int',default:0})
  progress!:number;

  @OneToMany(()=>TowerEntity,(t)=>t.project)
  towers!:TowerEntity[];

  @CreateDateColumn({type:'timestamptz',name:'created_at'})
  createdAt!:Date;

  @UpdateDateColumn({type:'timestamptz',name:'updated_at',nullable:true})
  updatedAt!:Date;
}

@Entity('towers')
export class TowerEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'varchar',length:50})
  name!:string;

  @Column({type:'int',name:'risk_level',default:0})
  riskLevel!:number;

  @Column({type:'uuid',name:'project_id'})
  projectId!:string;

  @ManyToOne(()=>ProjectEntity,(p)=>p.towers,{onDelete:'CASCADE'})
  @JoinColumn({name:'project_id'})
  project!:ProjectEntity;

  @OneToMany(()=>FloorEntity,(f)=>f.tower)
  floors!:FloorEntity[];
}

@Entity('floors')
export class FloorEntity {
  @PrimaryGeneratedColumn('uuid')
  id!:string;

  @Column({type:'int',name:'floor_number'})
  floorNumber!:number;

  @Column({type:'numeric',precision:5,scale:2,name:'completion_percentage',default:0})
  completionPercentage!:number;

  @Column({type:'varchar',length:20,default:'NOT_STARTED'})
  status!:string;

  @Column({type:'uuid',name:'tower_id'})
  towerId!:string;

  @ManyToOne(()=>TowerEntity,(t)=>t.floors,{onDelete:'CASCADE'})
  @JoinColumn({name:'tower_id'})
  tower!:TowerEntity;
}
