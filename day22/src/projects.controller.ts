import {Controller,Get,Post,Param,Body,Query} from '@nestjs/common';
import {DashboardService} from './dashboard.service';

@Controller()
export class ProjectsController {
  constructor(private readonly dashboard:DashboardService) {}

  @Get('projects/summary')
  getSummary(@Query('tenantId') tenantId:string='t-acme'){
    return this.dashboard.getTenantSummaries(tenantId);
  }

  @Get('dashboard/stats')
  getStats(@Query('tenantId') tenantId:string='t-acme'){
    return this.dashboard.getDashboardStats(tenantId);
  }

  @Post('progress')
  addProgress(@Body() body:{tenantId?:string;towerId:string;percentage:number}){
    return this.dashboard.recordProgress(body.tenantId||'t-acme',body.towerId,body.percentage);
  }

  @Post('projects/:id/transfer')
  transfer(@Param('id') id:string,@Body() body:{newPeId:string}){
    return this.dashboard.transferProject(id,body.newPeId);
  }
}
