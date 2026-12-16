import {test,expect} from '@playwright/test';
import {DashboardPage} from './pages/DashboardPage';

test.describe('@P0 Tower Progress Tracker Critical Path',()=>{
  let dashboard:DashboardPage;

  test.beforeEach(async({page})=>{
    dashboard=new DashboardPage(page);
    await dashboard.goto();
    await dashboard.login('pm@example.com','Password123!');
  });

  test('should verify login redirects to dashboard with user name in header',async({page})=>{
    await expect(page).toHaveURL(/#dashboard/);
    await expect(dashboard.headerUsername).toHaveText('Alex Dev');
  });

  test('should create, edit, and delete a project with confirmation',async()=>{
    await dashboard.createProject('Metro Plaza');
    await dashboard.editProject('Metro Plaza');
    await dashboard.deleteProject('Metro Plaza Updated');
  });

  test('should update floor progress on tower page and update chart',async({page})=>{
    await dashboard.openTower('Skyline Heights');
    await dashboard.updateFloorProgress(90);

    await page.getByRole('button',{name:'Back to Dashboard'}).click();
    await expect(page.getByTestId('proj-pct-p1')).toHaveText('90%');
  });
});
