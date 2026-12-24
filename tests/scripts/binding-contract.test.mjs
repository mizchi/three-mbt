import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as statics from '../../js/static-methods.js';
import { bindings } from '../../bindings/api.mjs';

test('core forwarding methods exist in the pinned three.js runtime', () => {
  // These classes install methods on instances and require browser state.
  const instanceMethods = new Set(['WebGLRenderer', 'LoadingManager']);
  for (const binding of bindings) {
    const runtime = THREE[binding.facadeFor ?? binding.type];
    if (!runtime || instanceMethods.has(binding.type)) continue;
    const names = new Set();
    for (const method of binding.methods) {
      assert.ok(!names.has(method.name), `Duplicate ${binding.type}::${method.name}`);
      names.add(method.name);
      if (!method.js) continue;
      const owner = method.static ? runtime : runtime.prototype;
      assert.equal(typeof owner?.[method.js], 'function', `${binding.type}.${method.js}`);
    }
  }
});

test('static module exports match the contract', () => {
  for (const binding of bindings) for (const method of binding.methods.filter(m => m.static && !m.module)) {
    assert.equal(typeof statics[`${binding.type}_${method.name}`], 'function');
  }
});

test('property getters return the declared types on new core objects', () => {
  const { BoxGeometry, InterleavedBuffer, MeshBasicMaterial, Object3D, PropertyBinding, WebGLCubeRenderTarget } = THREE;
  const material = new MeshBasicMaterial();
  const parameters = {
    BatchedMesh: [1, 24, 36, material],
    BufferAttribute: [new Float32Array(6), 3],
    CubeCamera: [0.1, 10, new WebGLCubeRenderTarget(1)],
    GLBufferAttribute: [{}, 5126, 3, 4, 2],
    InstancedMesh: [new BoxGeometry(), material, 1],
    InterleavedBuffer: [new Float32Array(6), 3],
    InterleavedBufferAttribute: [new InterleavedBuffer(new Float32Array(6), 3), 3, 0],
    PropertyMixer: [new PropertyBinding(new Object3D(), '.visible'), 'bool', 1],
  };
  // The other constructors that need arguments, and those that need a browser.
  const skipped = new Set(['WebGLRenderer', 'VideoTexture', 'CompressedCubeTexture', 'AnimationAction', 'PropertyBinding']);
  const primitives = { Double: 'number', Int: 'number', Bool: 'boolean', String: 'string' };
  const errors = [];
  for (const { type, facadeFor, methods } of bindings) {
    const Class = THREE[facadeFor ?? type];
    if (typeof Class !== 'function' || skipped.has(type) || /(KeyframeTrack|Interpolant)$/.test(type) || (type.endsWith('Helper') && Class.length > 0)) continue;
    const instance = new Class(...(parameters[type] ?? []));
    for (const { name, args, expression, returns, nullable } of methods) {
      if (args || nullable || !/^self(\.\w+)+$/.test(expression ?? '')) continue;
      const value = expression.split('.').slice(1).reduce((object, key) => object?.[key], instance);
      const expected = primitives[returns];
      if (value === undefined || value === null || (expected && typeof value !== expected)) errors.push(`${type}::${name}: ${value} is not ${returns}`);
    }
    instance.dispose?.();
  }
  assert.deepEqual(errors, []);
});

test('generated add-on modules load without a DOM and export every method that uses them', async () => {
  const { exports, files } = JSON.parse(readFileSync(new URL('../../js/package.json', import.meta.url), 'utf8'));
  const missing = [];
  for (const { type, methods } of bindings) for (const { name, module } of methods.filter(method => method.module)) {
    assert.ok(files.includes(`${module}.js`), module);
    const companion = await import(new URL(exports[`./${module}`], new URL('../../js/', import.meta.url)));
    if (typeof companion[`${type}_${name}`] !== 'function') missing.push(`${type}::${name} (${module})`);
  }
  assert.deepEqual(missing, []);
});

test('every generated factory resolves to an export of its companion module', async () => {
  const { exports } = JSON.parse(readFileSync(new URL('../../js/package.json', import.meta.url), 'utf8'));
  const missing = [];
  for(const {type,factory,factories=[]} of bindings) for(const item of [factory,...factories].filter(Boolean)) {
    const entry = item.module ?? 'constructors';
    const module = await import(new URL(exports[`./${entry}`], new URL('../../js/', import.meta.url)));
    if(typeof module[item.js] !== 'function') missing.push(`${type}::${item.name} (${entry}.${item.js})`);
  }
  assert.deepEqual(missing,[]);
});
