import { TreeScene } from "./tree-scene.js";
import { PhotoGallery } from "./photos.js";
import { GestureController } from "./gestures.js";

const status = document.querySelector("#status");
let statusTimer;
function notify(message) {
  clearTimeout(statusTimer);
  status.textContent = message;
  status.classList.add("visible");
  statusTimer = setTimeout(() => status.classList.remove("visible"), 6000);
}
let scene;
try {
  scene = new TreeScene(document.querySelector("#scene"));
} catch (error) {
  notify("当前浏览器未能启动 WebGL，请使用支持 WebGL 2 的浏览器。");
  throw error;
}
const photos = new PhotoGallery(scene, notify);
const sceneModeButton = document.querySelector("#scene-mode");
function syncSceneModeButton() {
  sceneModeButton.textContent = scene.mode === "tree" ? "照片爱心" : "恢复树形";
  sceneModeButton.setAttribute("aria-pressed", String(scene.mode === "heart"));
}
function setSceneMode(mode) {
  scene.setMode(mode);
  syncSceneModeButton();
}
let themeVersion = 0;
async function changeTheme(name) {
  const version = ++themeVersion;
  photos.resetViewer();
  document.body.classList.remove("ready");
  scene.setTheme(name);
  syncSceneModeButton();
  document.body.dataset.theme = name;
  document
    .querySelectorAll(".theme-picker button")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.theme === name)),
    );
  const url = new URL(location.href);
  url.searchParams.set("theme", name);
  history.replaceState(null, "", url);
  await photos.load(name);
  if (version === themeVersion)
    setTimeout(
      () => {
        if (version === themeVersion) document.body.classList.add("ready");
      },
      scene.reducedMotion ? 0 : 4500,
    );
}
document.querySelectorAll(".theme-picker button").forEach((b) =>
  b.addEventListener("click", () => {
    if (b.dataset.theme !== scene.name) changeTheme(b.dataset.theme);
  }),
);
sceneModeButton.addEventListener("click", async () => {
  sceneModeButton.disabled = true;
  try {
    if (photos.isOpen) await photos.close();
    setSceneMode(scene.mode === "tree" ? "heart" : "tree");
  } finally {
    sceneModeButton.disabled = false;
  }
});

const hud = document.querySelector("#hud");
const hideHudButton = document.querySelector("#hide-hud");
const showHudButton = document.querySelector("#show-hud");
function setHudVisible(visible) {
  hud.hidden = !visible;
  showHudButton.hidden = visible;
  (visible ? hideHudButton : showHudButton).focus({ preventScroll: true });
}
hideHudButton.addEventListener("click", () => setHudVisible(false));
showHudButton.addEventListener("click", () => setHudVisible(true));

const gestureGuide = document.querySelector("#gesture-guide");
document.querySelectorAll(".gesture-help-trigger").forEach((button) =>
  button.addEventListener("click", () => gestureGuide.showModal()),
);
document.querySelector("#close-gesture-guide").addEventListener("click", () =>
  gestureGuide.close(),
);
gestureGuide.addEventListener("click", (event) => {
  // Only clicks outside the dialog's visible bounds dismiss the backdrop.
  if (event.target !== gestureGuide) return;
  const bounds = gestureGuide.getBoundingClientRect();
  if (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  )
    gestureGuide.close();
});

const files = document.querySelector("#photo-files");
const uploadButton = document.querySelector("#upload");
const resetPhotosButton = document.querySelector("#reset-photos");
const importProgress = document.querySelector("#photo-import-progress");
function syncPhotoPicker() {
  const count = photos.customPhotos?.length || 0;
  uploadButton.textContent = count ? `照片 · ${count} 张` : "选择照片";
  uploadButton.setAttribute(
    "aria-label",
    count ? `更换照片，当前 ${count} 张` : "选择照片",
  );
  resetPhotosButton.hidden = !count;
}
document
  .querySelector("#upload")
  .addEventListener("click", () => files.click());
files.addEventListener("change", async () => {
  const selected = Array.from(files.files);
  files.value = "";
  if (!selected.length) return;
  uploadButton.disabled = true;
  resetPhotosButton.disabled = true;
  importProgress.hidden = false;
  try {
    await photos.replace(selected, ({ completed, total }) => {
      importProgress.textContent = `正在处理照片 ${completed + 1} / ${total}…`;
    });
  } catch {
    notify("照片处理未能完成，请减少数量或选择较小的图片后重试。");
  } finally {
    uploadButton.disabled = false;
    resetPhotosButton.disabled = false;
    importProgress.hidden = true;
    syncPhotoPicker();
    scene.resize();
  }
});
resetPhotosButton.addEventListener("click", async () => {
  resetPhotosButton.disabled = true;
  uploadButton.disabled = true;
  try {
    await photos.restoreDefaults();
  } catch {
    notify("示例照片未能加载，请稍后重试。");
  } finally {
    resetPhotosButton.disabled = false;
    uploadButton.disabled = false;
    syncPhotoPicker();
    scene.resize();
  }
});
document.querySelector("#fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify("当前浏览器不支持系统全屏，仍可正常查看。");
  }
});
const gestures = new GestureController({
  notify,
  onPose: async (pose) => {
    if (gestureGuide.open) return;
    if (pose === "fist") {
      if (photos.isOpen) await photos.close();
      setSceneMode("tree");
    }
    if (pose === "pinch") photos.openNearest();
    if (pose === "open") {
      if (photos.isOpen) await photos.close();
      else setSceneMode("scatter");
    }
  },
  onMove: (delta) => {
    if (!gestureGuide.open && !photos.isOpen) scene.rotation -= delta * 2.5;
  },
});

// Pointer rotation and picking share the same scene state as gestures.
const canvas = document.querySelector("#scene");
let dragging = null;
canvas.addEventListener("pointerdown", (e) => {
  dragging = { id: e.pointerId, x: e.clientX, lastX: e.clientX, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging || photos.isOpen) return;
  const delta = e.clientX - dragging.lastX;
  if (Math.abs(e.clientX - dragging.x) > 4) dragging.moved = true;
  if (dragging.moved) scene.rotation += delta * 0.007;
  dragging.lastX = e.clientX;
});
canvas.addEventListener("pointerup", () => (dragging = null));
canvas.addEventListener("pointercancel", () => (dragging = null));
window.addEventListener("resize", () => scene.resize());
document.addEventListener("visibilitychange", () => {
  lastFrame = performance.now();
  if (document.hidden) gestures.stop();
});
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  cancelAnimationFrame(frameId);
  gestures.stop();
  notify("图形上下文已中断，请刷新页面恢复。");
});
window.addEventListener("pagehide", (event) => {
  cancelAnimationFrame(frameId);
  frameId = null;
  gestures.stop();
  // A cached page will be restored with its existing scene and local photos.
  // Only permanently departing pages should release those resources.
  if (event.persisted) {
    photos.resetViewer();
    return;
  }
  photos.dispose();
  scene.dispose();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted && frameId === null) {
    lastFrame = performance.now();
    frameId = requestAnimationFrame(tick);
  }
});

let frameId,
  lastFrame = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!document.hidden) {
    scene.update(dt);
    photos.update();
  }
  frameId = requestAnimationFrame(tick);
}
frameId = requestAnimationFrame(tick);
const initial =
  new URLSearchParams(location.search).get("theme") === "lavender"
    ? "lavender"
    : "pink";
changeTheme(initial);

// Read-only diagnostics for browser QA and performance inspection.
window.christmasTree = {
  getState: () => ({
    theme: scene.name,
    mode: scene.mode,
    time: scene.time,
    age: scene.time - scene.born,
    photoCount: photos.entries.filter((e) => e.ready).length,
    photoPhase: photos.phase,
    selectedPhoto: photos.current,
    renderer: "Three.js WebGL",
    particles: scene.data.particles.length,
    drawCalls: scene.renderer.info.render.calls,
    textures: scene.renderer.info.memory.textures,
    geometries: scene.renderer.info.memory.geometries,
    cameraActive: gestures.enabled,
  }),
};
