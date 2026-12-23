import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { resolve } from 'node:path';
// Full Chromium supports Pointer Lock; headless shell rejects it.
test.use({ channel: 'chromium' });
let moduleUrl;
test.beforeAll(async () => {
  const { outputFiles } = await build({ entryPoints: [resolve('_build/js/release/build/mizchi/three-viewer/advanced/advanced.js')], bundle: true, platform: 'browser', format: 'esm', write: false });
  moduleUrl = `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`;
});
test('scissor clips MSAA rendering and async readback reports bounds errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type() === 'error') errors.push(m.text()); });
  const result = await page.evaluate(async url => Array.from(await (await import(url)).render_regions()), moduleUrl);
  expect(result.slice(0, 4)).toEqual([255, 0, 1, 2]);
  expect(result[4]).toBeGreaterThan(0);
  expect(result[5]).toBe(1);
  expect(errors).toEqual([]);
});

test('controls constrain zoom, attach gizmos, and lock/unlock the pointer', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('http://controls.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.goto('http://controls.test/');
  await page.evaluate(async url => {
    const api = await import(url);
    window.advanced = api;
    api.setup_controls();
  }, moduleUrl);
  await page.locator('canvas').hover();
  await page.mouse.wheel(0, 1000);
  await expect.poll(() => page.evaluate(() => Array.from(window.advanced.controls_state())[0])).toBe(4);
  const state = await page.evaluate(() => Array.from(window.advanced.controls_state()));
  expect(state[1]).toBe(1);
  expect(state[2]).toBeGreaterThan(0);
  await page.evaluate(() => document.querySelector('canvas').addEventListener('click', () => window.advanced.lock_pointer(), { once: true }));
  await page.locator('canvas').click();
  await expect.poll(() => page.evaluate(() => Array.from(window.advanced.controls_state())[3])).toBe(1);
  await page.evaluate(() => window.advanced.unlock_pointer());
  await expect.poll(() => page.evaluate(() => Array.from(window.advanced.controls_state())[3])).toBe(0);
  await page.evaluate(() => window.advanced.dispose_controls());
  expect(errors).toEqual([]);
});

test('composer adds bloom outside geometry and outlines selected objects', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type() === 'error') errors.push(m.text()); });
  const result = await page.evaluate(async url => Array.from((await import(url)).render_effects()), moduleUrl);
  expect(result[0]).toBe(0);
  expect(result[1]).toBeGreaterThan(0);
  expect(result[2]).toBeGreaterThan(0);
  expect(result[3]).toBe(3);
  expect(errors).toEqual([]);
});

test('partial buffer updates change already uploaded geometry', async ({ page }) => {
  const result = await page.evaluate(async url => Array.from((await import(url)).render_dynamic()), moduleUrl);
  expect(result).toEqual([255, 0]);
});

test('GLB and glTF exports round-trip animation, metadata and visibility', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const result = await page.evaluate(async url => Array.from(await (await import(url)).export_roundtrip()), moduleUrl);
  expect(result.slice(0, 4)).toEqual([103, 108, 84, 70]);
  expect(result.slice(4)).toEqual([1, 1, 1, 1, 1, 1]);
  expect(errors).toEqual([]);
});

test('renderer sorting, override materials and partial clears change real pixels', async ({ page }) => {
  const result = await page.evaluate(async url => Array.from((await import(url)).render_order()), moduleUrl);
  const [red, blue, green] = [0xff0000, 0x0000ff, 0x00ff00];
  // Creation order gives red the lower material id; the scene graph lists blue first.
  expect(result).toEqual([blue, red, blue, red, green, green, 0]);
});

test('renderer settings, capabilities and manual updates follow native state', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type() === 'error') errors.push(m.text()); });
  const result = await page.evaluate(async url => {
    const api = await import(url);
    return { settings: Array.from(api.renderer_settings()), updates: Array.from(api.renderer_updates()), composer: Array.from(api.composer_state()) };
  }, moduleUrl);
  expect(result.settings).toEqual(Array(8).fill(true));
  expect(result.updates).toEqual([0, 1, 1, 2, 2]);
  expect(result.composer).toEqual(Array(5).fill(true));
  expect(errors).toEqual([]);
});

const watch = page => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) errors.push(m.text()); });
  return errors;
};
const [red, green, blue] = [0xff0000, 0x00ff00, 0x0000ff];

test('compressed 2D and cube textures render, and export after texture utilities are set', async ({ page }) => {
  const errors = watch(page);
  const result = await page.evaluate(async url => Array.from(await (await import(url)).compressed_textures()), moduleUrl);
  expect(result.slice(0, 4)).toEqual([1, red, blue, 1]);
  expect(result[4]).toBeGreaterThan(100);
  expect(result[5]).toBe(0);
  expect(errors).toEqual([]);
});

test('caller-owned GL buffers draw with float and byte components', async ({ page }) => {
  const errors = watch(page);
  const result = await page.evaluate(async url => Array.from((await import(url)).gl_buffers()), moduleUrl);
  expect(result).toEqual([red, green, 1, 1, 0]);
  expect(errors).toEqual([]);
});

test('video frames, canvases, images, bitmaps and shared GPU textures reach the shader', async ({ page }) => {
  const errors = watch(page);
  await page.route('http://127.0.0.1:4999/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.goto('http://127.0.0.1:4999/');
  const result = await page.evaluate(async url => {
    const paint = color => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 8;
      const context = canvas.getContext('2d');
      context.fillStyle = color;
      context.fillRect(0, 0, 8, 8);
      return canvas;
    };
    return Array.from(await (await import(url)).image_sources(paint('#00ff00'), paint('#0000ff').toDataURL()));
  }, moduleUrl);
  expect(result).toEqual([green, 8, green, green, green, blue, 42, blue, 1, 6]);
  expect(errors).toEqual([]);
});

test('custom passes run in the composer and as renderer effects', async ({ page }) => {
  const errors = watch(page);
  const { composer, effects, plain } = await page.evaluate(async url => {
    const api = await import(url);
    const draw = enabled => {
      const canvas = document.createElement('canvas');
      const contract = Array.from(api.renderer_effects(canvas, enabled));
      const copy = document.createElement('canvas');
      copy.width = copy.height = 8;
      const context = copy.getContext('2d');
      context.drawImage(canvas, 0, 0);
      return { contract, pixel: Array.from(context.getImageData(4, 4, 1, 1).data) };
    };
    return { composer: Array.from(api.custom_pass()), effects: draw(true), plain: draw(false) };
  }, moduleUrl);
  expect(composer).toEqual([0, 0, 255, 16, 12]);
  expect(effects.pixel).toEqual([0, 0, 255, 255]);
  expect(plain.pixel).toEqual([255, 0, 0, 255]);
  expect(effects.contract).toEqual(Array(6).fill(true));
  expect(errors).toEqual([]);
});

test('shader failures reach the callback with logs and source', async ({ page }) => {
  const result = await page.evaluate(async url => Array.from((await import(url)).shader_errors()), moduleUrl);
  expect(result).toEqual([1, 1, 1]);
});

test('custom batch sorting and direct draws change real pixels', async ({ page }) => {
  const errors = watch(page);
  const result = await page.evaluate(async url => Array.from((await import(url)).draw_order()), moduleUrl);
  // Without depth testing, the instance drawn last stays visible.
  expect(result).toEqual([blue, red, blue, 12, green]);
  expect(errors).toEqual([]);
});

test('base controls reconnect and the gizmo follows programmatic pointers', async ({ page }) => {
  const errors = watch(page);
  const result = await page.evaluate(async url => Array.from((await import(url)).base_controls()), moduleUrl);
  expect(result).toEqual(Array(10).fill(true));
  expect(errors).toEqual([]);
});

test('HTML textures bind an element and release it without the experimental API', async ({ page }) => {
  const errors = watch(page);
  const result = await page.evaluate(async url => {
    document.body.innerHTML = '<div id="label">Text</div>';
    return Array.from((await import(url)).html_texture('label'));
  }, moduleUrl);
  expect(result).toEqual([true, true, true]);
  expect(errors).toEqual([]);
});
