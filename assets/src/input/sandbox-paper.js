import { GestureTracker } from "../input/gesture-tracker.js";
import { LayerRenderer25D } from "../render/layer-renderer-25d.js";
import { GiftQueue } from "../core/gift-queue.js";
import { TactileFeedback } from "../feedback/tactile-feedback.js";

const pad = document.getElementById("pad");
const canvas = document.getElementById("gift-canvas");
const ctx = canvas.getContext("2d");
const hint = document.getElementById("hint");
const resetBtn = document.getElementById("reset-btn");

const elState = document.getElementById("m-state");
const elProgress = document.getElementById("m-progress");
const elTension = document.getElementById("m-tension");
const elSpeed = document.getElementById("m-speed");
const elJerk = document.getElementById("m-jerk");
const elStumbles = document.getElementById("m-stumbles");

const renderer = new LayerRenderer25D({
  width: canvas.width,
  height: canvas.height,
  slices: 24,
  shadowOffset: { x: 6, y: 10 },
});
// agregagamos la nueva feat que importa sonidos y efectos visuales basicos
const feedback = new TactileFeedback({ enabled: true });

const TWO_GIFTS_CONFIG = [
  {
    title: "Regalo 1: Paquete Kraft",
    layers: {
      ribbon: { id: "g1-ribbon", resistance: 1.0, speedThreshold: 1.25 },
      tape: { id: "g1-tape", resistance: 0.85, speedThreshold: 1.4 },
      paper: { id: "g1-paper", resistance: 0.95, speedThreshold: 1.5 },
    },
    styles: {
      paper: { fillColor: "#d9b082", accentColor: "#c2925f", edgeColor: "#4b3523" },
      tape: { fillColor: "#f3e5c8", accentColor: "#e2cfa8", edgeColor: "#7a684b" },
      ribbon: { fillColor: "#c95b48", accentColor: "#a84434", edgeColor: "#471b14" },
    },
  },
  {
    title: "Regalo 2: Caja Delicada",
    layers: {
      ribbon: { id: "g2-ribbon", resistance: 1.25, speedThreshold: 1.05 },
      tape: { id: "g2-tape", resistance: 1.1, speedThreshold: 1.2 },
      paper: { id: "g2-paper", resistance: 1.15, speedThreshold: 1.25 },
    },
    styles: {
      paper: { fillColor: "#9eb8a8", accentColor: "#819e8c", edgeColor: "#2d3d33" },
      tape: { fillColor: "#f5efe2", accentColor: "#dfd5c0", edgeColor: "#6e6554" },
      ribbon: { fillColor: "#d99b52", accentColor: "#b87c37", edgeColor: "#4a3012" },
    },
  },
];

let stumbleCount = 0;
let lastGesture = null;
let isDragging = false;

function handleQueueEvent(eventName, payload) {
  feedback.handleEvent(eventName, payload)
  if (eventName === "layer:stumble") {
    stumbleCount += 1;
    hint.textContent = `[${payload.giftTitle}] ¡Tropiezo en ${payload.type} (${payload.reason})!`;
    feedback.handleEvent(eventName, payload);
  } else if (eventName === "gift:completed" && payload.hasNext) {
    hint.textContent = "¡Primer regalo abierto! Pasando al segundo regalo...";
    feedback.handleEvent(eventName, payload);
  } else if (eventName === "queue:completed") {
    hint.textContent = "¡Completaste los 2 regalos! Pulsa reiniciar para repetir la secuencia.";
    feedback.handleEvent(eventName, payload);
  }
}

const queue = new GiftQueue(TWO_GIFTS_CONFIG, renderer, handleQueueEvent);

function updateHud(gesture = lastGesture) {
  const activeGift = queue.getActiveGift();
  if (!activeGift) return;

  const info = queue.getProgressInfo();
  const activeLayer = activeGift.getActiveLayer();
  const snapshots = activeGift.getSnapshots();
  const snapshot = activeLayer ? activeLayer.getSnapshot() : snapshots[snapshots.length - 1];

  const currentGiftProgress =
    snapshots.reduce((acc, item) => acc + item.progress, 0) / Math.max(1, snapshots.length);

  elState.textContent = `[${info.current}/${info.total}] ${snapshot.type} (${snapshot.state})`;
  elProgress.textContent = `${(snapshot.progress * 100).toFixed(1)}% (Regalo: ${(currentGiftProgress * 100).toFixed(1)}%)`;
  elTension.textContent = snapshot.tension.toFixed(2);
  elSpeed.textContent = (gesture?.speed ?? 0).toFixed(2);
  elJerk.textContent = (gesture?.jerk ?? 0).toFixed(2);
  elStumbles.textContent = String(stumbleCount);
  pad.classList.toggle("stumbled", snapshot.state === "stumbled");
}

pad.addEventListener("pointerdown", () => {
  isDragging = true;
  feedback.unlock();
});

window.addEventListener("pointerup", () => {
  isDragging = false;
  lastGesture = null;
  updateHud(null);
});

const tracker = new GestureTracker(pad, {
  smoothing: 0.35,
  onGesture: (gesture) => {
    lastGesture = gesture;
    queue.applyGesture(gesture);
    updateHud(gesture);
  },
});

tracker.attach();

resetBtn.addEventListener("click", () => {
  stumbleCount = 0;
  lastGesture = null;
  feedback.unlock();
  queue.reset();
  hint.textContent = "Arrastra lento para abrir con cuidado o rápido/brusco para provocar tropiezos.";
  updateHud(null);
});

let lastFrameTime = performance.now();

function loop(now) {
  const dt = Math.min(50, now - lastFrameTime);
  lastFrameTime = now;

  if (!isDragging && !queue.isQueueCompleted()) {
    queue.relaxAll(dt);
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#2c241d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  queue.render(ctx);
  updateHud(isDragging ? lastGesture : null);
  requestAnimationFrame(loop);
}

updateHud(null);
requestAnimationFrame(loop);
