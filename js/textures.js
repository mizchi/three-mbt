export const video = url => {
  const element = document.createElement('video');
  element.crossOrigin = 'anonymous'; element.muted = true; element.playsInline = true;
  element.preload = 'auto'; element.src = url;
  return element;
};
function waitFor(video, event, ready, start) {
  return new Promise((resolve, reject) => {
    if (video.error) { reject(new Error(video.error.message || 'Video loading failed')); return; }
    if (ready()) { resolve(); return; }
    const cleanup = () => { video.removeEventListener(event, done); video.removeEventListener('error', failed); };
    const done = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error(video.error?.message || 'Video loading failed')); };
    video.addEventListener(event, done); video.addEventListener('error', failed);
    try { start?.(); } catch (error) { cleanup(); reject(error); }
  });
}
export const videoReady = video => waitFor(video, 'loadeddata', () => video.readyState >= 2);
// Browsers may fire "seeked" shortly before WebGL can read the new frame. Until then,
// an upload still gets the old one. Frame callbacks tell when the new frame is there.
function watchFrames(video) {
  const start = performance.now();
  let id = 0, timer, resolve;
  const presented = new Promise(done => { resolve = done; });
  // The first callback can still report a frame from before the seek.
  const watch = () => {
    id = video.requestVideoFrameCallback((now, frame) => { if (frame.presentationTime < start) watch(); else resolve(); });
  };
  if (video.requestVideoFrameCallback) watch(); else resolve();
  return {
    // Hidden pages get no frame callbacks, so the wait is limited.
    presented: () => { timer = setTimeout(resolve, 500); return presented; },
    stop: () => { clearTimeout(timer); video.cancelVideoFrameCallback?.(id); },
  };
}
export const videoSeek = async (video, time) => {
  await videoReady(video);
  if (!Number.isFinite(time) || time < 0 || time > video.duration) throw new Error('Seek time is outside the video duration');
  if (!video.seeking && video.currentTime === time) return;
  const frames = watchFrames(video);
  try {
    await waitFor(video, 'seeked', () => false, () => { video.currentTime = time; });
    await frames.presented();
  } finally { frames.stop(); }
};
