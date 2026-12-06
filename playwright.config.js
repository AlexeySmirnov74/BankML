import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',timeout:30000,fullyParallel:true,workers:2,use:{baseURL:process.env.TEST_BASE_URL||'http://127.0.0.1:4173',headless:true,launchOptions:{executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'}},reporter:'list'});
