import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { strToU8, zipSync } from 'three/addons/libs/fflate.module.js';
import { bindings } from '../../../../bindings/api.mjs';
import { collada } from '../../../../tests/fixtures/migration.mjs';

// Served from a routed origin: a data URL would fill every stack trace.
const origin = 'http://addons.test';
let source;
test.beforeAll(async () => {
  const { outputFiles } = await build({
    stdin: { contents: `export * from './_build/js/release/build/mizchi/three-viewer/addons/addons.js'; export * as shaders from './js/addon-shaders.js'; export * as THREE from 'three'; export { contractErrors } from './examples/viewer/tests/browser/addon-contract.mjs';`, resolveDir: resolve('.') },
    bundle: true, platform: 'browser', format: 'esm', write: false,
  });
  source = outputFiles[0].text;
});
test.beforeEach(async ({ page }) => {
  await page.route(`${origin}/`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body { margin: 0; }</style><body></body>' }));
  await page.route(`${origin}/addons.js`, route => route.fulfill({ contentType: 'text/javascript', body: source }));
  await page.goto(`${origin}/`);
});

function collectErrors(page, ignored = /^$/) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !ignored.test(message.text())) errors.push(message.text()); });
  return errors;
}

test('every add-on class constructs and has the members that its bindings use', async ({ page }) => {
  const errors = collectErrors(page);
  const report = await page.evaluate(async () => { const module = await import('/addons.js'); module.publish_catalog(); return module.contractErrors(globalThis.addonCatalog); });
  expect(report.errors).toEqual([]);
  const constructed = bindings.filter(({ factory, factories = [] }) => [factory, ...factories].some(item => item?.build)).map(({ type }) => type);
  expect(constructed.filter(type => !report.seen.includes(type))).toEqual([]);
  expect(errors).toEqual([]);
});

const side = 64;
const pixel = (frame, x, y) => [...frame.slice((y * side + x) * 4, (y * side + x) * 4 + 3)];
const colors = frame => new Set(Array.from({ length: side * side }, (_, index) => pixel(frame, index % side, Math.floor(index / side)).join()));
const isGray = frame => [...colors(frame)].every(color => { const [r, g, b] = color.split(',').map(Number); return Math.max(r, g, b) - Math.min(r, g, b) <= 2; });
const differences = (left, right) => { let count = 0; for (let index = 0; index < side * side; index++) count += [0, 1, 2].some(channel => Math.abs(left[index * 4 + channel] - right[index * 4 + channel]) > 2); return count; };
const call = async (page, name, ...args) => page.evaluate(async ([name, args]) => {
  const module = await import('/addons.js');
  const plain = value => value instanceof Uint8Array ? Array.from(value) : Array.isArray(value) ? value.map(plain) : value !== null && typeof value === 'object' ? Object.values(value).map(plain) : value;
  return plain(await module[name](...args));
}, [name, args]);
const center = frame => pixel(frame, side / 2, side / 2);
const corner = frame => pixel(frame, 2, 2);

test('library shaders compile and link', async ({ page }) => {
  const errors = collectErrors(page);
  const report = await page.evaluate(async () => {
    const { shaders, THREE } = await import('/addons.js');
    const renderer = new THREE.WebGLRenderer();
    const failures = [];
    let current;
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => failures.push([current, gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].join(' '));
    const materials = Object.entries(shaders).filter(([name]) => !name.includes('configure'));
    for (const [name, create] of materials) {
      current = name;
      const material = create(3, 4);
      // Not rendered: a few shaders have array uniforms that the application fills.
      renderer.compile(new THREE.Mesh(new THREE.PlaneGeometry(), material), new THREE.PerspectiveCamera());
      for (const program of renderer.info.programs) program.getUniforms();
      material.dispose();
    }
    return { count: materials.length, failures };
  });
  expect(report.failures).toEqual([]);
  expect(report.count).toBeGreaterThan(60);
  expect(errors).toEqual([]);
});

const orange = [255, 55, 0], blue = [4, 13, 30], green = [0, 255, 0];
const row = frame => Array.from({ length: side }, (_, x) => pixel(frame, x, side / 2));

test('filter passes change the frame of a RenderPass', async ({ page }) => {
  const errors = collectErrors(page);
  const run = name => call(page, 'filtered_frame', name);
  const plain = await run('none');
  expect([center(plain), corner(plain), colors(plain).size]).toEqual([orange, blue, 2]);
  const trail = await run('AfterimagePass');
  expect(center(trail)[0]).toBeGreaterThan(200);
  expect(corner(trail)).toEqual(blue);
  const bloom = await run('BloomPass');
  expect(center(bloom)[1]).toBeGreaterThan(orange[1]);
  expect(corner(bloom)[2]).toBeGreaterThan(blue[2]);
  expect(colors(await run('ClearPass'))).toEqual(new Set(['255,0,0']));
  expect(colors(await run('TexturePass'))).toEqual(new Set(['0,255,0']));
  for (const name of ['DotScreenPass', 'FilmPass', 'HalftonePass']) {
    const frame = await run(name);
    expect(isGray(frame), name).toBe(true);
    expect(colors(frame).size, name).toBeGreaterThan(20);
  }
  const smooth = await run('FXAAPass');
  expect(center(smooth)).toEqual(orange);
  expect(colors(smooth).size).toBeGreaterThan(2);
  expect(differences(plain, await run('GlitchPass'))).toBeGreaterThan(100);
  const inverted = await run('LUTPass');
  center(inverted).forEach((value, channel) => expect(Math.abs(value - (255 - orange[channel]))).toBeLessThanOrEqual(1));
  // The normal of a surface that faces the camera.
  for (const name of ['SAOPass', 'SSAOPass', 'SSRPass']) expect(center(await run(name)), name).toEqual([128, 128, 255]);
  expect(errors).toEqual([]);
});

test('scene passes render, blend, mask and save', async ({ page }) => {
  const errors = collectErrors(page);
  const run = name => call(page, 'scene_pass_frame', name);
  expect(colors(await run('none')).size).toBe(2);
  for (const name of ['SSAARenderPass', 'TAARenderPass']) {
    const frame = await run(name);
    expect(colors(frame).size, name).toBeGreaterThan(8);
    expect(center(frame)[0], name).toBeGreaterThan(245);
  }
  const blocks = await run('RenderPixelatedPass');
  for (let y = 0; y < side; y += 8) for (let x = 0; x < side; x += 8) expect(pixel(blocks, x + 7, y + 7)).toEqual(pixel(blocks, x, y));
  expect(center(await run('RenderTransitionPass'))).toEqual([128, 155, 0]);
  const sky = await run('CubeTexturePass');
  expect([center(sky), corner(sky)]).toEqual([green, green]);
  const [inside, outside] = await call(page, 'masked_frames');
  expect([center(inside), corner(inside), center(outside), corner(outside)]).toEqual([green, blue, orange, green]);
  const saved = await call(page, 'saved_frame');
  expect([center(saved), corner(saved)]).toEqual([orange, blue]);
  expect(errors).toEqual([]);
});

test('effects split, outline and convert the frame', async ({ page }) => {
  const errors = collectErrors(page);
  const anaglyph = row(await call(page, 'effect_frame', 'AnaglyphEffect')).map(String);
  expect(new Set(anaglyph).size).toBe(4);
  const stereo = await call(page, 'effect_frame', 'StereoEffect');
  expect([16, 32, 48].map(x => pixel(stereo, x, 32))).toEqual([[255, 128, 0], [32, 64, 96], [255, 128, 0]]);
  const barrier = await call(page, 'effect_frame', 'ParallaxBarrierEffect');
  expect(center(barrier)).toEqual([255, 128, 0]);
  const outlined = row(await call(page, 'effect_frame', 'OutlineEffect')).map(String);
  expect(outlined.filter((color, x) => color !== outlined[x - 1])).toEqual(['32,64,96', '0,255,0', '255,0,0', '0,255,0', '32,64,96']);
  const text = await call(page, 'ascii_frame');
  expect(text).toMatch(/^[\s\u00a0.#]+$/);
  expect(text).toContain('....');
  expect(errors).toEqual([]);
});

const near = (actual, expected, tolerance = 2) => actual.every((value, channel) => Math.abs(value - expected[channel]) <= tolerance);
const background = [32, 64, 96];

test('mirrors, water, skies and helpers draw their content', async ({ page }) => {
  const errors = collectErrors(page);
  const run = name => call(page, 'object_frame', name);
  const inside = { Reflector: [0, 255, 0], Refractor: [255, 0, 0], TextureHelper: [0, 255, 0], MarchingCubes: [0, 255, 0], LineSegments2: [0, 255, 0], RectAreaLightHelper: [0, 255, 0], Lensflare: [32, 255, 96] };
  for (const [name, color] of Object.entries(inside)) {
    const frame = await run(name);
    expect([center(frame), corner(frame)], name).toEqual([color, background]);
  }
  // Its reflection stops at the ground plane.
  const ground = await run('ReflectorForSSRPass');
  expect([pixel(ground, 32, 28), pixel(ground, 32, 36)]).toEqual([[0, 255, 0], background]);
  for (const name of ['Water', 'Water2']) {
    const frame = await run(name);
    expect(corner(frame), name).toEqual(background);
    expect(center(frame)[1], name).toBeGreaterThan(200);
    expect(colors(frame).size, name).toBeGreaterThan(8);
  }
  expect(colors(await run('Sky')).size).toBeGreaterThan(8);
  expect(colors(await run('GroundedSkybox'))).toEqual(new Set(['0,255,0']));
  const probe = center(await run('LightProbeHelper'));
  expect(probe[0]).toBeGreaterThan(100);
  expect(probe.slice(1)).toEqual([0, 0]);
  expect(center(await run('ShadowMesh')).every((value, channel) => value < background[channel])).toBe(true);
  const gizmo = await call(page, 'view_helper');
  expect(colors(gizmo).size).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('GPU computation steps dependent variables and reports setup errors', async ({ page }) => {
  const errors = collectErrors(page);
  const [state, total] = await call(page, 'gpu_computation');
  expect(state).toEqual(Array.from({ length: 16 }, (_, index) => index * 8));
  expect(total).toEqual(Array.from({ length: 16 }, (_, index) => index * 7));
  expect(await call(page, 'gpu_computation_errors')).toEqual(['RangeError: Expected 16 values', 'Variable dependency not found. Variable=own, dependency=foreign']);
  expect(errors).toEqual([]);
});

test('baked probes and light maps store light', async ({ page }) => {
  const errors = collectErrors(page);
  const [dark, baked, probes] = await call(page, 'baked_probes');
  expect(center(dark)).toEqual([0, 0, 0]);
  expect(near(center(baked), [255, 0, 0])).toBe(true);
  expect(near(center(probes), [255, 0, 0])).toBe(true);
  const map = await call(page, 'progressive_light_map');
  expect(map.length).toBe(32 * 32 * 4);
  expect(Math.max(...map.filter((_, index) => index % 4 < 3))).toBeGreaterThan(0.5);
  expect(errors).toEqual([]);
});

test('cascades cast shadows', async ({ page }) => {
  const errors = collectErrors(page);
  const [shadowed, lit] = await call(page, 'cascaded_shadows');
  expect([center(shadowed), pixel(shadowed, 20, 32), center(lit)]).toEqual([[0, 0, 0], [250, 250, 250], [250, 250, 250]]);
  expect(errors).toEqual([]);
});

test('volume slices draw and repaint after a window change', async ({ page }) => {
  const errors = collectErrors(page);
  const [full, clipped] = (await call(page, 'volume_slice')).map(pixels => [0, 1, 2, 3].map(x => pixels[x * 4]));
  expect(full).toEqual([0, 85, 170, 255]);
  expect(clipped).toEqual([0, 255, 255, 255]);
  expect(errors).toEqual([]);
});

// The exported functions return closures over their scene; keep them in the page.
const start = (page, name, ...args) => page.evaluate(async ([name, args]) => { globalThis.step = (await import('/addons.js'))[name](...args); }, [name, args]);
const step = (page, ...args) => page.evaluate(args => {
  const plain = value => Array.isArray(value) ? value.map(plain) : value !== null && typeof value === 'object' ? Object.values(value).map(plain) : value;
  return plain(globalThis.step(...args));
}, args);

test('DragControls reports hovering and moves the object', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'drag_controls');
  await page.mouse.move(10, 10);
  await page.mouse.move(128, 128);
  await page.mouse.down();
  await page.mouse.move(160, 128, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(10, 10);
  const [events, [x, y, z]] = await step(page);
  expect(events).toEqual(['hoveron', 'dragstart', 'drag', 'dragend', 'hoveroff']);
  // 32 of 256 pixels at distance 3 with a field of view of 45 degrees.
  expect(x).toBeCloseTo(2 * 3 * Math.tan(Math.PI / 8) / 8, 1);
  expect([y, z]).toEqual([0, 0]);
  expect(errors).toEqual([]);
});

for (const name of ['FlyControls', 'FirstPersonControls']) test(`${name} moves forward with the keyboard`, async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'camera_controls', name);
  await page.mouse.move(128, 128);
  await page.keyboard.down('w');
  const [x, y, z] = await step(page, 0.5);
  await page.keyboard.up('w');
  const stopped = await step(page, 0.5);
  expect([x, y]).toEqual([0, 0]);
  expect(z).toBeCloseTo(2, 2);
  expect(stopped[2]).toBe(z);
  expect(errors).toEqual([]);
});

for (const name of ['TrackballControls', 'ArcballControls']) test(`${name} orbits the target`, async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'camera_controls', name);
  await page.mouse.move(128, 128);
  await page.mouse.down();
  await page.mouse.move(150, 128, { steps: 4 });
  const [x, , z, directionX, , , changes] = await step(page, 0);
  await page.mouse.up();
  expect(x).toBeLessThan(-0.1);
  expect(directionX).toBeGreaterThan(0.05);
  expect(Math.hypot(x, z)).toBeCloseTo(3, 1);
  expect(changes).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('DOM renderers place HTML and SVG', async ({ page }) => {
  const errors = collectErrors(page);
  await call(page, 'dom_renderers');
  const root = async id => (await page.locator(id).boundingBox());
  const flat = await root('#css2d');
  const tag = await page.locator('#css2d div', { hasText: 'label' }).boundingBox();
  // The top right corner of the square.
  const scale = 128 / (3 * Math.tan(Math.PI / 8));
  expect(tag.x - flat.x).toBeCloseTo(128 + scale / 2, 0);
  expect(tag.y - flat.y).toBeCloseTo(128 - scale / 2, 0);
  await expect(page.locator('#css2d div', { hasText: 'behind' })).toBeHidden();
  const spatial = await root('#css3d');
  const panel = page.locator('#css3d div', { hasText: 'panel' }).last();
  expect(await panel.evaluate(element => element.style.transform)).toContain('matrix3d');
  const box = await panel.boundingBox();
  expect(box.x + box.width / 2 - spatial.x).toBeCloseTo(128, -1);
  expect(box.width).toBeGreaterThan(30);
  expect(await page.locator('#svg path').count()).toBeGreaterThan(0);
  expect(await page.locator('#svg path').first().getAttribute('style')).toContain('rgb(255,128,0)');
  await expect(page.locator('#svg circle')).toHaveAttribute('transform', 'translate(0,0)');
  expect(errors).toEqual([]);
});

test('HTMLMesh draws an element and forwards clicks from the scene', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'html_panel');
  await page.waitForTimeout(50);
  await page.mouse.click(128, 128);
  const [color, clicks, clicked] = await step(page);
  expect(color).toEqual([0, 255, 0]);
  expect(clicks.map(value => Math.round(value * 10) / 10)).toEqual([0.5, 0.5]);
  expect(clicked).toBe('element');
  expect(errors).toEqual([]);
});

const parseDocument = (page, format, bytes) => page.evaluate(async ([format, bytes]) => (await import('/addons.js')).parse_document(format, new Uint8Array(bytes)), [format, [...bytes]]);

test('XML based loaders read plain and zipped documents', async ({ page }) => {
  const amf = strToU8('<?xml version="1.0"?><amf unit="millimeter"><object id="0"><mesh><vertices>'
    + ['0 0 0', '1 0 0', '0 1 0'].map(point => { const [x, y, z] = point.split(' '); return `<vertex><coordinates><x>${x}</x><y>${y}</y><z>${z}</z></coordinates></vertex>`; }).join('')
    + '</vertices><volume><triangle><v1>0</v1><v2>1</v2><v3>2</v3></triangle></volume></mesh></object></amf>');
  expect(await parseDocument(page, 'amf', amf)).toBe(3);
  expect(await parseDocument(page, 'amf', zipSync({ 'part.amf': amf }))).toBe(3);
  expect(await parseDocument(page, 'amf', strToU8('<other/>'))).toBe(-1);
  const kml = strToU8('<kml><Placemark><Model><Link><href>part.dae</href></Link></Model></Placemark></kml>');
  expect(await parseDocument(page, 'kmz', zipSync({ 'doc.kml': kml, 'part.dae': strToU8(collada) }))).toBe(3);
  expect(await parseDocument(page, 'kmz', strToU8('not a zip'))).toBe(-1);
  const vtp = strToU8(`<?xml version="1.0"?>\n<VTKFile type="PolyData" version="0.1" byte_order="LittleEndian"><PolyData><Piece NumberOfPoints="3" NumberOfVerts="0" NumberOfLines="0" NumberOfStrips="0" NumberOfPolys="1">
    <PointData></PointData><CellData></CellData><Points><DataArray type="Float32" Name="Points" NumberOfComponents="3" format="ascii">0 0 0 1 0 0 0 1 0</DataArray></Points>
    <Polys><DataArray type="Int32" Name="connectivity" format="ascii">0 1 2</DataArray><DataArray type="Int32" Name="offsets" format="ascii">3</DataArray></Polys></Piece></PolyData></VTKFile>\n`);
  expect(await parseDocument(page, 'vtp', vtp)).toBe(3);
});

const u16 = (...values) => values.flatMap(value => [value & 255, value >> 8 & 255]);
const u32 = (...values) => values.flatMap(value => [...u16(value), ...u16(value >> 16)]);
const f32 = (...values) => [...new Uint8Array(new Float32Array(values).buffer)];
const md2 = () => {
  const frameSize = 40 + 3 * 4;
  const frame = index => [...f32(1, 1, 1, index, 0, 0), ...strToU8(`run${index}`), ...Array(12).fill(0), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0];
  return [...u32(844121161, 8, 1, 1, frameSize, 0, 3, 3, 1, 0, 2, 68, 68, 80, 92, 92 + 2 * frameSize, 92 + 2 * frameSize), ...u16(0, 0, 1, 0, 0, 1), ...u16(0, 1, 2, 0, 1, 2), ...frame(1), ...frame(2)];
};

test('loaders fetch URLs and report missing files', async ({ page }) => {
  const errors = collectErrors(page, /404/);
  const files = {
    'image.tga': [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 1, 0, 24, 0x20, 1, 2, 3, 4, 5, 6],
    'table.cube': [...strToU8('LUT_3D_SIZE 2\n' + '0 0 0\n'.repeat(8))],
    // Flat RGBE texels: (128, 0, 0) * 2^(129 - 136) = (1, 0, 0).
    'face.hdr': [...strToU8('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 1\n'), 128, 0, 0, 129],
    'md2/body.md2': md2(), 'md2/weapon.md2': md2(),
    'md2/skins/skin.png': [...Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')],
  };
  await page.route(`${origin}/files/**`, route => {
    const bytes = files[new URL(route.request().url()).pathname.slice('/files/'.length)];
    return bytes ? route.fulfill({ contentType: 'application/octet-stream', body: Buffer.from(bytes) }) : route.fulfill({ status: 404, body: '' });
  });
  expect(await call(page, 'load_texture', 'tga', '/files/image.tga')).toBe('2x1');
  expect(await call(page, 'load_texture', 'cube', '/files/table.cube')).toBe('2x2');
  for (const format of ['tga', 'cube']) expect(await call(page, 'load_texture', format, '/files/missing')).toContain('LoadError:');
  expect(center(await call(page, 'hdr_cube', '/files/face.hdr'))).toEqual([255, 0, 0]);
  expect(await page.evaluate(async () => { const { md2_character } = await import('/addons.js'); return new Promise(resolve => md2_character('/files/md2/', resolve)); })).toEqual(['run', '0', 'true', '0.05']);
  expect(errors).toEqual([]);
});
