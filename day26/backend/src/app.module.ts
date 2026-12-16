import {
  Module,Controller,Get,Post,Put,Param,Body,Query,Headers,
  UnauthorizedException,InternalServerErrorException,NotFoundException,UseGuards,CanActivate,ExecutionContext,Injectable,
} from '@nestjs/common';
import {JwtModule,JwtService} from '@nestjs/jwt';

const SECRET='day26-integration-secret';

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt:JwtService) {}

  canActivate(ctx:ExecutionContext):boolean{
    const req=ctx.switchToHttp().getRequest();
    const header=req.headers?.authorization||'';
    if(!header.startsWith('Bearer ')) throw new UnauthorizedException('Missing access token');
    try{
      req.user=this.jwt.verify(header.slice(7));
      return true;
    }catch(e){
      throw new UnauthorizedException('Access token expired or invalid');
    }
  }
}

@Controller()
export class ApiController {
  private projects=[
    {id:'p1',name:'Skyline Heights',location:'Hyderabad',status:'ACTIVE',progress:72,towerCount:3},
    {id:'p2',name:'Metro Plaza',location:'Pune',status:'ACTIVE',progress:48,towerCount:2},
    {id:'p3',name:'Harbor View',location:'Chennai',status:'COMPLETED',progress:100,towerCount:4},
  ];
  private validRefreshTokens=new Set<string>();

  constructor(private readonly jwt:JwtService) {}

  @Post('auth/login')
  login(@Body() body:{email:string;password:string}){
    if(!['pm@example.com','se@example.com'].includes(body.email)||body.password!=='Password123!'){
      throw new UnauthorizedException('Invalid credentials');
    }
    const role=body.email==='pm@example.com'?'PM':'SE';
    const user={id:`u-${role.toLowerCase()}`,name:role==='PM'?'Alex PM':'Priya SE',email:body.email,role};
    const accessToken=this.jwt.sign(user,{expiresIn:'15m'});
    const refreshToken=this.jwt.sign({sub:user.id,email:user.email,role,type:'refresh'},{expiresIn:'7d'});
    this.validRefreshTokens.add(refreshToken);
    return {accessToken,refreshToken,user};
  }

  @Post('auth/refresh')
  refresh(@Body() body:{refreshToken:string}){
    if(!body.refreshToken||!this.validRefreshTokens.has(body.refreshToken)){
      throw new UnauthorizedException('Refresh token invalid');
    }
    try{
      const p=this.jwt.verify(body.refreshToken);
      const user={id:p.sub,name:p.role==='PM'?'Alex PM':'Priya SE',email:p.email,role:p.role};
      const accessToken=this.jwt.sign(user,{expiresIn:'15m'});
      return {accessToken,refreshToken:body.refreshToken,user};
    }catch(e){
      throw new UnauthorizedException('Refresh token expired');
    }
  }

  @Get('dashboard/stats')
  @UseGuards(JwtGuard)
  stats(){
    const totalProjects=this.projects.length;
    const totalTowers=this.projects.reduce((s,p)=>s+p.towerCount,0);
    const avgProgress=totalProjects?Math.round(this.projects.reduce((s,p)=>s+p.progress,0)/totalProjects):0;
    return {totalProjects,totalTowers,avgProgress};
  }

  @Get('projects')
  @UseGuards(JwtGuard)
  list(@Query('page') page='1',@Query('limit') limit='6',@Query('search') search=''){
    let rows=[...this.projects];
    if(search){
      const q=search.toLowerCase();
      rows=rows.filter((p)=>p.name.toLowerCase().includes(q)||p.location.toLowerCase().includes(q));
    }
    const p=Math.max(1,Number(page)||1);
    const l=Math.max(1,Number(limit)||6);
    const start=(p-1)*l;
    return {data:rows.slice(start,start+l),pagination:{total:rows.length,page:p,limit:l,totalPages:Math.ceil(rows.length/l)||1}};
  }

  @Get('projects/:id')
  @UseGuards(JwtGuard)
  getOne(@Param('id') id:string){
    const item=this.projects.find((p)=>p.id===id);
    if(!item) throw new NotFoundException('Project not found');
    return item;
  }

  @Post('projects')
  @UseGuards(JwtGuard)
  create(@Body() body:{name:string;location:string;towerCount?:number}){
    const item={id:`p-${Date.now()}`,name:body.name,location:body.location||'Hyderabad',status:'ACTIVE',progress:0,towerCount:Number(body.towerCount)||1};
    this.projects.unshift(item);
    return item;
  }

  @Put('projects/:id')
  @UseGuards(JwtGuard)
  update(@Param('id') id:string,@Body() body:{name?:string;status?:string;progress?:number}){
    const item=this.projects.find((p)=>p.id===id);
    if(!item) throw new NotFoundException('Project not found');
    Object.assign(item,body);
    return item;
  }

  @Get('simulate-500')
  simulate500(@Headers('x-test') _h?:string){
    throw new InternalServerErrorException('Simulated 500 server error');
  }
}

@Module({
  imports:[JwtModule.register({secret:SECRET,signOptions:{expiresIn:'15m'}})],
  controllers:[ApiController],
  providers:[JwtGuard],
})
export class AppModule {}
