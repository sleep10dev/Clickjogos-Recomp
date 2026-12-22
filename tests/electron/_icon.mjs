import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
await page.setContent(readFileSync('C:/tmp/icon.html', 'utf8'), { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.screenshot({ path: 'C:/Users/User/Downloads/Projetos/clickjogos-mirror/build/icon.png', omitBackground: true });
await browser.close();
console.log('icon written');
