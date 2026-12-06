import {defineConfig} from '@playwright/test';
const remote=process.env.TEST_BASE_URL;
const executablePath=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
export default defineConfig({testDir:'./tests/browser',timeout:30000,fullyParallel:true,workers:2,use:{baseURL:remote||'http://127.0.0.1:4173',headless:true,launchOptions:executablePath?{executablePath}:{}},reporter:'list',...(!remote?{webServer:{command:'node scripts/serve.mjs --dist',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI,timeout:15000}}:{})});
