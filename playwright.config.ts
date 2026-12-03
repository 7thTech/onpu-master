import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.ONPU_BASE_URL ?? 'http://127.0.0.1:4173'
export default defineConfig({
  testDir:'./e2e', timeout:60000, workers:2, fullyParallel:true, reporter:'list',
  use:{baseURL,trace:'retain-on-failure'},
  projects:[
    {name:'desktop-chromium',use:{...devices['Desktop Chrome']}},
    {name:'android-chromium',use:{...devices['Pixel 7']}},
    {name:'iphone-webkit',use:{...devices['iPhone 13']}},
  ],
  webServer:process.env.ONPU_BASE_URL ? undefined : {
    command:'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url:baseURL,reuseExistingServer:true,timeout:120000,
  },
})
