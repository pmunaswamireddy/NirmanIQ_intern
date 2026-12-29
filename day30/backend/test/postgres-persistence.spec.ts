import {Pool} from 'pg';
import {PiiSafeLogger} from '../src/common/pii-safe-logger';
import {StoreService} from '../src/modules/store.service';

describe('StoreService PostgreSQL persistence',()=>{
  const makeMockPool=(rowsByTable:Record<string,unknown[]>,userCount:number)=>{
    const queries:{sql:string;params?:unknown[]}[]=[];
    const client={
      query:jest.fn(async (sql:string,params?:unknown[])=>{
        queries.push({sql,params});
        return {rows:[]};
      }),
      release:jest.fn(),
    };
    const pool={
      connect:jest.fn(async ()=>client),
      end:jest.fn(async ()=>undefined),
      query:jest.fn(async (sql:string,params?:unknown[])=>{
        queries.push({sql,params});
        if(sql.includes('COUNT(*)')) return {rows:[{cnt:userCount}]};
        for(const [tbl,rows] of Object.entries(rowsByTable)){
          if(sql.includes(`FROM ${tbl}`)) return {rows};
        }
        return {rows:[]};
      }),
    };
    return {pool:pool as unknown as Pool,queries,client};
  };

  it('seeds only login accounts (no dummy projects/issues) when PostgreSQL is empty by default',async ()=>{
    delete process.env.SEED_DEMO_DATA;
    const logger=new PiiSafeLogger();
    const store=new StoreService(logger);
    const {pool,queries,client}=makeMockPool({},0);

    await store.attachPool(pool);
    expect(store.isDbConnected()).toBe(true);
    expect(store.users).toHaveLength(4);
    expect(store.projects).toHaveLength(0);
    expect(store.towers).toHaveLength(0);
    expect(store.issues).toHaveLength(0);
    expect(queries.some((q)=>q.sql.includes('INSERT INTO users'))).toBe(true);
    expect(queries.some((q)=>q.sql.includes('INSERT INTO projects'))).toBe(false);
    expect(queries.some((q)=>q.sql.includes('INSERT INTO platform_settings'))).toBe(true);
    expect(client.release).toHaveBeenCalledTimes(1);

    await store.onModuleDestroy();
  });

  it('seeds inside a transaction only when SEED_DEMO_DATA=true',async ()=>{
    process.env.SEED_DEMO_DATA='true';
    try{
      const logger=new PiiSafeLogger();
      const store=new StoreService(logger);
      const {pool,queries,client}=makeMockPool({},0);

      await store.attachPool(pool);
      expect(store.isDbConnected()).toBe(true);
      expect(store.users.length).toBe(4);
      expect(store.projects.length).toBe(3);

      const txSql=queries.map((q)=>q.sql.trim());
      expect(txSql.some((s)=>s==='BEGIN')).toBe(true);
      expect(txSql.some((s)=>s==='COMMIT')).toBe(true);
      expect(txSql.some((s)=>s.includes('INSERT INTO users')&&s.includes('$1'))).toBe(true);
      expect(client.release).toHaveBeenCalledTimes(1);

      await store.onModuleDestroy();
    }finally{
      delete process.env.SEED_DEMO_DATA;
    }
  });

  it('loads persisted rows on restart instead of overwriting with default seed',async ()=>{
    const logger=new PiiSafeLogger();
    const store=new StoreService(logger);
    const {pool,queries}=makeMockPool({
      users:[{
        id:'u-custom-1',
        name:'Saved Admin',
        email:'saved@example.com',
        password_hash:'$2a$10$hash',
        role:'SA',
        active:true,
        active_refresh_jti:'jti-123',
        last_login_at:'2026-12-30T10:00:00Z',
        failed_logins:0,
        locked_until:null,
        created_at:'2026-12-30T08:00:00Z',
      }],
      projects:[{
        id:'99999999-9999-4999-8999-999999999999',
        name:'Custom Saved Tower Site',
        location:'Vizag',
        status:'ACTIVE',
        progress:80,
        created_at:'2026-12-30T09:00:00Z',
      }],
      towers:[{
        id:'88888888-8888-4888-8888-888888888888',
        project_id:'99999999-9999-4999-8999-999999999999',
        name:'Tower X',
        risk_level:0,
      }],
      floors:[{
        id:'77777777-7777-4777-8777-777777777777',
        tower_id:'88888888-8888-4888-8888-888888888888',
        floor_number:1,
        completion_percentage:80,
        status:'IN_PROGRESS',
        updated_at:'2026-12-30T09:30:00Z',
      }],
      site_issues:[],
      floor_comments:[],
      evidence_uploads:[],
      activity_logs:[],
      platform_settings:[{
        maintenance_mode:true,
        maintenance_message:'Upgrading DB',
        allow_self_registration:false,
        max_upload_mb:25,
        lockout_threshold:4,
        default_risk_threshold:30,
      }],
    },1);

    await store.attachPool(pool);
    expect(store.users).toHaveLength(1);
    expect(store.users[0].email).toBe('saved@example.com');
    expect(store.projects).toHaveLength(1);
    expect(store.projects[0].name).toBe('Custom Saved Tower Site');
    expect(store.projects[0].progress).toBe(80);
    expect(store.projects[0].towerCount).toBe(1);
    expect(store.settings.maintenanceMode).toBe(true);
    expect(store.settings.allowSelfRegistration).toBe(false);
    expect(queries.some((q)=>q.sql.trim()==='BEGIN')).toBe(false);

    // Verify mutations emit parameterized SQL
    store.persistProject({
      ...store.projects[0],
      name:'Updated Site Name',
    });
    store.deleteProjectDb(store.projects[0].id);
    await store.flushWrites();

    expect(queries.some((q)=>q.sql.includes('INSERT INTO projects')&&q.params?.[1]==='Updated Site Name')).toBe(true);
    expect(queries.some((q)=>q.sql.includes('DELETE FROM projects WHERE id = $1')&&q.params?.[0]===store.projects[0].id)).toBe(true);

    await store.onModuleDestroy();
  });
});
