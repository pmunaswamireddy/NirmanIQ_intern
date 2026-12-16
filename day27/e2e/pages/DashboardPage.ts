import {Page,Locator,expect} from '@playwright/test';

export class DashboardPage {
  readonly page:Page;
  readonly headerUsername:Locator;
  readonly projectNameInput:Locator;
  readonly addProjectBtn:Locator;

  constructor(page:Page){
    this.page=page;
    this.headerUsername=page.getByTestId('header-username');
    this.projectNameInput=page.getByLabel('Project Name');
    this.addProjectBtn=page.getByRole('button',{name:'Add Project'});
  }

  async goto(){
    await this.page.goto('/');
  }

  async login(email:string,password:string){
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button',{name:'Sign In'}).click();
    await expect(this.page).toHaveURL(/#dashboard/);
    await expect(this.headerUsername).toHaveText('Alex Dev');
  }

  async createProject(name:string){
    await this.projectNameInput.fill(name);
    await this.addProjectBtn.click();
    await expect(this.page.getByText(name)).toBeVisible();
  }

  async editProject(currentName:string){
    const row=this.page.locator('#projects-list > div',{hasText:currentName});
    await row.getByRole('button',{name:'Edit'}).click();
    await expect(this.page.getByText(`${currentName} Updated`)).toBeVisible();
  }

  async deleteProject(name:string){
    const row=this.page.locator('#projects-list > div',{hasText:name});
    await row.getByRole('button',{name:'Delete'}).click();
    await expect(this.page.getByRole('dialog')).toBeVisible();
    await this.page.getByRole('button',{name:'Confirm Delete'}).click();
    await expect(this.page.getByText(name)).not.toBeVisible();
  }

  async openTower(projectName:string){
    const row=this.page.locator('#projects-list > div',{hasText:projectName});
    await row.getByRole('button',{name:'Open Tower'}).click();
    await expect(this.page).toHaveURL(/#tower/);
  }

  async updateFloorProgress(pct:number){
    await this.page.getByLabel('Floor Completion').fill(String(pct));
    await this.page.getByRole('button',{name:'Update Progress'}).click();
    await expect(this.page.getByTestId('tower-chart-value')).toHaveText(`${pct}%`);
  }
}
