import { RibbonLayer } from "../layers/ribbon-layer.js";
import { TapeLayer } from "../layers/tape-layer.js";
import { PaperLayer } from "../layers/paper-layer.js";

export class GiftStack {
  constructor(config = {}, renderer = null, emitEvent = () => {}) {
    this.renderer = renderer;
    this.emit = emitEvent;

    // Orden de interacción: de afuera hacia adentro (lazo -> cinta -> papel)
    this.outerToInner = [
      new RibbonLayer(config.ribbon ?? { id: "outer-ribbon", resistance: 1.1, speedThreshold: 1.15 }, emitEvent),
      new TapeLayer(config.tape ?? { id: "seal-tape", resistance: 0.9, speedThreshold: 1.35 }, emitEvent),
      new PaperLayer(config.paper ?? { id: "wrapping-paper", resistance: 1.0, speedThreshold: 1.45 }, emitEvent),
    ];

    // Orden visual en canvas: de atrás hacia adelante (papel -> cinta -> lazo)
    this.innerToOuter = [...this.outerToInner].reverse();

    this.styles = {
      paper: {
        fillColor: "#d9b082",
        accentColor: "#c2925f",
        edgeColor: "#4b3523",
      },
      tape: {
        fillColor: "#f3e5c8",
        accentColor: "#e2cfa8",
        edgeColor: "#7a684b",
      },
      ribbon: {
        fillColor: "#c95b48",
        accentColor: "#a84434",
        edgeColor: "#471b14",
      },
    };
  }

  getActiveLayer() {
    return this.outerToInner.find((layer) => !layer.isCompleted()) ?? null;
  }

  isAllCompleted() {
    return this.outerToInner.every((layer) => layer.isCompleted());
  }

  applyGesture(gesture) {
    const active = this.getActiveLayer();
    if (!active) return null;
    return active.applyGesture(gesture);
  }

  relaxAll(dt) {
    for (const layer of this.outerToInner) {
      if (!layer.isCompleted()) {
        layer.relax(dt);
      }
    }
  }

  getSnapshots() {
    return this.outerToInner.map((layer) => layer.getSnapshot());
  }

  render(ctx, sprites = {}) {
    if (!ctx || !this.renderer) return;

    // Dibuja primero el papel, luego la cinta encima y al final el lazo encima de todo
    for (const layer of this.innerToOuter) {
      const snapshot = layer.getSnapshot();
      if (snapshot.progress >= 1) continue;

      const sprite = sprites[layer.type] ?? null;
      const style = this.styles[layer.type] ?? this.styles.paper;
      this.renderer.renderLayer(ctx, snapshot, sprite, style);
    }
  }
}
