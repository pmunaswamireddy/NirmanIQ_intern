import {describe,it,expect,beforeEach} from 'vitest';
import {useUiStore} from '@/stores/ui.store';

describe('useUiStore',()=>{
  beforeEach(()=>{
    useUiStore.setState({
      compactMode:false,
      lastSearch:'',
      theme:'dark',
      liveConnected:false,
      maintenanceMode:false,
      maintenanceMessage:'',
      paletteOpen:false,
      notifications:[],
    });
  });

  it('toggles theme, palette, and maintenance banner safely',()=>{
    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('light');

    useUiStore.getState().setPaletteOpen(true);
    expect(useUiStore.getState().paletteOpen).toBe(true);

    useUiStore.getState().setMaintenance(true,'Upgrade in progress');
    expect(useUiStore.getState().maintenanceMode).toBe(true);
    expect(useUiStore.getState().maintenanceMessage).toBe('Upgrade in progress');
  });

  it('manages live notifications (caps at 20, marks read, clears)',()=>{
    for (let i=0;i<25;i++){
      useUiStore.getState().addNotification({
        type:'progress.updated',
        message:`Event ${i}`,
        timestamp:new Date().toISOString(),
      });
    }
    expect(useUiStore.getState().notifications).toHaveLength(20);
    expect(useUiStore.getState().notifications[0].read).toBe(false);

    useUiStore.getState().markAllRead();
    expect(useUiStore.getState().notifications.every((n)=>n.read)).toBe(true);

    useUiStore.getState().clearNotifications();
    expect(useUiStore.getState().notifications).toHaveLength(0);
  });
});
