import puppeteer from 'puppeteer';

const file = 'file:///Users/danielebuatti/dyad-apps/kinesiology-app/public/emotions-process-print.html';
const out = '/Users/danielebuatti/dyad-apps/kinesiology-app/emotions-process-a5.pdf';

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

const page = await browser.newPage();
await page.goto(file, { waitUntil: 'networkidle0' });

await page.pdf({
  path: out,
  width: '148mm',
  height: '210mm',
  margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
  printBackground: true,
  preferCSSPageSize: true,
});

await browser.close();
console.log('PDF written:', out);