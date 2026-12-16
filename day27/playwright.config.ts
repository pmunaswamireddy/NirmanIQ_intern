import {defineConfig,devices} from '@playwright/test';

const isCI=Boolean(process.env.CI);

export default defineConfig({
  testDir:'./e2e',
  timeout:30000,
  retries:isCI?2:0,
  use:{
    baseURL:'http://127.0.0.1:3028',
    trace:'on-first-retry',
    video:'on',
  },
  projects:isCI
    ?[
        {name:'chromium',use:{...devices['Desktop Chrome']}},
        {name:'firefox',use:{...devices['Desktop Firefox']}},
        {name:'webkit',use:{...devices['Desktop Safari']}},
      ]
    :[
        {name:'chromium',use:{...devices['Desktop Chrome'],channel:'chrome'}},
      ],
  webServer:{
    command:'node server.mjs',
    url:'http://127.0.0.1:3028',
    reuseExistingServer:!isCI,
    timeout:10000,
  },
});
