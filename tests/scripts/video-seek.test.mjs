import assert from 'node:assert/strict';
import test from 'node:test';
import { videoSeek } from '../../js/textures.js';

// A loaded, paused video whose events and frames the test controls.
class FakeVideo extends EventTarget {
  readyState = 4; duration = 2; seeking = false; error = null; #time = 0; #callbacks = new Map(); #id = 0;
  get currentTime() { return this.#time; }
  set currentTime(value) { this.#time = value; this.seeking = true; }
  get pending() { return this.#callbacks.size; }
  finishSeek() { this.seeking = false; this.dispatchEvent(new Event('seeked')); }
  requestVideoFrameCallback(callback) { this.#callbacks.set(++this.#id, callback); return this.#id; }
  cancelVideoFrameCallback(id) { this.#callbacks.delete(id); }
  present(presentationTime = performance.now()) { const callbacks = [...this.#callbacks.values()]; this.#callbacks.clear(); for (const callback of callbacks) callback(0, { presentationTime }); }
}
const settle = () => new Promise(resolve => setImmediate(resolve));
async function start(video) {
  const state = { done: false };
  state.promise = videoSeek(video, 1.5).then(() => { state.done = true; });
  await settle();
  return state;
}

test('seek waits until the frame at the new time is presented', async () => {
  const video = new FakeVideo(), before = performance.now() - 1, seek = await start(video);
  // This frame still belongs to the old position.
  video.present(before);
  video.finishSeek();
  await settle();
  assert.equal(seek.done, false);
  video.present();
  await seek.promise;
  assert.equal(video.pending, 0);
});

test('seek accepts a new frame that arrives before the seeked event', async () => {
  const video = new FakeVideo(), seek = await start(video);
  video.present();
  video.finishSeek();
  await settle();
  assert.equal(seek.done, true);
});

test('seek completes when no frame callback arrives, as on hidden pages', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const video = new FakeVideo(), seek = await start(video);
  video.finishSeek();
  await settle();
  assert.equal(seek.done, false);
  t.mock.timers.tick(500);
  await seek.promise;
  assert.equal(video.pending, 0);
});

test('seek completes on seeked without frame callback support', async () => {
  const video = new FakeVideo();
  video.requestVideoFrameCallback = undefined;
  const seek = await start(video);
  video.finishSeek();
  await seek.promise;
});

test('a failed seek rejects and leaves no frame callback', async () => {
  const video = new FakeVideo(), seek = videoSeek(video, 1.5);
  await settle();
  video.error = { message: 'decode failed' };
  video.dispatchEvent(new Event('error'));
  await assert.rejects(seek, /decode failed/);
  assert.equal(video.pending, 0);
});
