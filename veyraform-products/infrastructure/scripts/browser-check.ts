import 'dotenv/config';
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { products } from '../../packages/shared/products.js';

const executablePath=process.env.CHROMIUM_EXECUTABLE;
const password=process.env.DEMO_PASSWORD;
if(!executablePath || !password) throw new Error('Set CHROMIUM_EXECUTABLE and DEMO_PASSWORD, then build and seed the portfolio.');
const port=process.env.BROWSER_PORT||'4180';
const origin=`http://127.0.0.1:${port}`;
const browser=await chromium.launch({executablePath,headless:true});
await mkdir('test-results',{recursive:true});
try {
  for(const product of products){
    const server=spawn(process.execPath,['dist/server/index.js'],{env:{
      ...process.env, NODE_ENV:'development', HOST:'127.0.0.1', APP_PRODUCT:product,
      APP_ORIGIN:origin, PORT:port, DEMO_MODE:'true', CONNECT_DEMO_MODE:'true'
    },stdio:['ignore','pipe','inherit'],windowsHide:true});
    try{
      for(let tries=0;;tries++){
        if(server.exitCode!==null)throw new Error(`${product} server exited early.`);
        const health=await fetch(origin+'/api/health').catch(()=>null);
        if(health?.ok)break;
        if(tries===100)throw new Error(`${product} server did not start.`);
        await new Promise(resolve=>setTimeout(resolve,200));
      }
      const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'});
      const runtimeErrors:string[]=[];
      page.on('pageerror',error=>runtimeErrors.push(error.message));
      const failedRequests:string[]=[];
      page.on('response',response=>{if(response.url().includes('/api/')&&response.status()>=400)failedRequests.push(`${response.status()} ${response.url()}`);});
      await page.goto(origin);
      await page.getByLabel('Email address').fill('admin@veyraform.demo');
      await page.getByLabel('Password',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
      await page.locator('.workspace-main').waitFor();
      await page.waitForLoadState('networkidle');
      await page.locator('main h1').first().waitFor();
      assert.equal(await page.locator('main .error').count(),0,`${product} displayed an error`);
      await page.screenshot({path:`test-results/${product}-desktop.png`,fullPage:true});
      if(product==='crm'){
        await page.getByRole('button',{name:'Leads',exact:true}).click();
        await page.getByRole('button',{name:'Add lead',exact:true}).click();
        await page.getByRole('dialog').waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({state:'hidden'});
        await page.getByRole('button',{name:'Overview',exact:true}).click();
      }
      await page.setViewportSize({width:390,height:844});
      await page.getByRole('button',{name:'Open navigation'}).click();
      await page.getByRole('button',{name:'Overview',exact:true}).click();
      await page.locator('.sidebar.open').waitFor({state:'detached'});
      await page.getByRole('button',{name:'Toggle theme'}).click();
      await page.waitForLoadState('networkidle');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`${product} overflows at 390px`);
      assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
      await page.screenshot({path:`test-results/${product}-mobile.png`,fullPage:true});
      assert.deepEqual(runtimeErrors,[]);
      assert.deepEqual(failedRequests,[]);
      await page.close();
      console.log(`${product}: sign-in, overview, desktop and mobile navigation, and dark mode passed.`);
    } finally{
      if(server.exitCode===null){server.kill();await once(server,'exit');}
    }
  }
} finally{
  await browser.close();
}
