// Записує відео-демо MedBook (Playwright). Запуск: бекенд на :4000 після `npm run seed`, фронтенд на :5173,
// потім `node docs/demo/record-demo.js`; файл .webm з'явиться в docs/demo/raw, далі ffmpeg -> medbook-demo.mp4.
const { chromium } = require('playwright');
const B = 'http://localhost:5173';
const W = 1440, H = 900;

const CURSOR = `
(() => {
  const add = () => {
    if (document.getElementById('__cur')) return;
    const c = document.createElement('div'); c.id = '__cur';
    c.style.cssText = 'position:fixed;z-index:2147483647;width:22px;height:22px;left:-50px;top:-50px;pointer-events:none;' +
      'border-radius:50%;background:rgba(193,18,31,.35);border:2px solid rgba(193,18,31,.9);transform:translate(-50%,-50%);transition:width .12s,height .12s';
    document.documentElement.appendChild(c);
    addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { c.style.width = c.style.height = '14px'; }, true);
    addEventListener('mouseup', () => { c.style.width = c.style.height = '22px'; }, true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add();
})();`;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: require('path').join(__dirname, 'raw'), size: { width: W, height: H } } });
  await ctx.addInitScript(CURSOR);
  const p = await ctx.newPage();
  let mx = W / 2, my = H / 2;
  const wait = (ms) => p.waitForTimeout(ms);
  const moveTo = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const bb = await loc.boundingBox();
    const tx = bb.x + bb.width / 2, ty = bb.y + bb.height / 2;
    await p.mouse.move(tx, ty, { steps: 25 }); mx = tx; my = ty;
    await wait(250);
  };
  const click = async (loc) => { await moveTo(loc); await loc.click(); await wait(500); };
  const type = async (loc, text) => { await click(loc); await loc.pressSequentially(text, { delay: 45 }); await wait(300); };
  const scroll = async (dy, steps = 12) => { for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await wait(40); } await wait(500); };
  const login = async (email, pass) => {
    await type(p.locator('input[type=email]'), email);
    await type(p.locator('input[type=password]'), pass);
    await click(p.locator('form .btn-primary'));
  };
  const logout = async () => { await p.evaluate(() => localStorage.clear()); };

  // 1. Гість: головна і каталог
  await p.goto(B + '/'); await p.waitForSelector('.spec-card'); await wait(3500);
  await scroll(700); await wait(1200);
  await click(p.locator('.spec-card').nth(1)); await p.waitForSelector('.doctor-card'); await wait(1800);
  await click(p.locator('a', { hasText: 'Лікарі' }).first()); await p.waitForSelector('.doctor-card'); await wait(1500);

  // 2. Пацієнт: вхід і запис
  await p.goto(B + '/login?next=/doctors/1'); await wait(800);
  await login('patient@medbook.ua', 'patient123');
  await p.waitForURL('**/doctors/1'); await p.waitForSelector('.slot:not([disabled])'); await wait(1500);
  await click(p.locator('.slot:not([disabled])').nth(2));
  await type(p.locator('textarea'), 'Профілактичний огляд');
  await click(p.locator('.booking-bar .btn')); await p.waitForSelector('.success-box'); await wait(2500);
  await p.goto(B + '/my/appointments'); await p.waitForSelector('.appt'); await wait(2500);
  await click(p.locator('.tabs button').nth(1)); await wait(2000);
  await p.goto(B + '/my/notifications'); await p.waitForSelector('.notification'); await wait(2500);

  // 3. Лікар: розклад і історія пацієнта
  await logout(); await p.goto(B + '/login'); await wait(600);
  await login('doctor@medbook.ua', 'doctor123');
  await p.waitForURL('**/doctor'); await p.waitForSelector('.table tbody tr'); await wait(2500);
  await click(p.locator('.table tbody button.link').first()); await p.waitForSelector('.modal .table'); await wait(3000);
  await p.keyboard.press('Escape'); await wait(800);

  // 4. Адміністратор: дашборд, звіти, лікарі
  await logout(); await p.goto(B + '/login'); await wait(600);
  await login('admin@medbook.ua', 'admin123');
  await p.waitForURL('**/admin'); await p.waitForSelector('.recharts-surface'); await wait(2500);
  await scroll(600); await wait(2000); await scroll(-600, 8);
  await p.goto(B + '/admin/reports'); await p.waitForSelector('.recharts-surface'); await wait(2500);
  await click(p.locator('.tabs button', { hasText: 'Завантаженість' })); await wait(2500);
  await p.goto(B + '/admin/doctors'); await p.waitForSelector('.table tbody tr'); await wait(2500);
  await p.goto(B + '/admin/appointments'); await p.waitForSelector('.table tbody tr'); await wait(2500);

  await p.goto(B + '/'); await p.waitForSelector('.spec-card'); await wait(2500);
  const path = await p.video().path();
  await ctx.close(); await b.close();
  console.log(path);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
