/* PaperLayer modela dos comportamientos contrastantes:
Ritmo controlado (speed <= speedThreshold): avanza de forma limpia y estable, reduciendo la tensión.
Ritmo apresurado o brusco (speed > speedThreshold o jerk alto): sube la tensión del papel; si supera el límite, provoca un tropiezo (un tirón torpe o enganche que frena el avance y genera un desgarro irregular).
*/
import { BaseLayer, LayerState } from "./base-layer.js";

export class PaperLayer extends BaseLayer {
  constructor(config = {}, emitEvent = () => {}) {
    super({ ...config, type: "paper" }, emitEvent);
    this.tearPoints = []; // Guarda posiciones/angulos de rasgado para render 2.5D
    this.stumbleCooldownMs = 0;
  }

  onGesture(gesture) {
    const { speed = 0, jerk = 0, deltaX = 0, deltaY = 0, dt = 16 } = gesture;

    if (this.stumbleCooldownMs > 0) {
      this.stumbleCooldownMs = Math.max(0, this.stumbleCooldownMs - dt);
    }

    const distance = Math.hypot(deltaX, deltaY);
    if (distance === 0) {
      this.relax(dt);
      return;
    }

    const isFast = speed > this.speedThreshold;
    const isJerky = jerk > 0.65;

    if (!isFast && !isJerky) {
      // Apertura lenta y meticulosa: avance limpio y baja tensión
      this.state = LayerState.WORKING;
      this.tension = Math.max(0, this.tension - dt * 0.003);
      const step = (distance * 0.0022) / this.resistance;
      this.advanceProgress(step);
      return;
    }

    // Gesto rápido o tropezado: acumula tensión y puede provocar un tropiezo
    const speedRatio = speed / Math.max(0.01, this.speedThreshold);
    this.tension += ((speedRatio - 0.8) * 0.018 + jerk * 0.15) / this.resistance;

    if (this.tension >= 1.0 && this.stumbleCooldownMs === 0) {
      this.stumbleCooldownMs = 260; // Breve bloqueo tras el tirón torpe
      this.triggerStumble("snag_or_rip", Math.min(1.5, speedRatio));
      this.tearPoints.push({
        atProgress: this.progress,
        angle: Math.atan2(deltaY, deltaX),
        roughness: Math.min(1, speedRatio * 0.5),
      });
      // Un tirón brusco avanza irregularmente: algo cede, pero parte se frena
      this.advanceProgress((distance * 0.0012) / this.resistance);
      this.tension = 0.55;
      return;
    }

    if (this.state !== LayerState.STUMBLED) {
      this.state = LayerState.WORKING;
    }
    this.advanceProgress((distance * 0.0018) / this.resistance);
  }

  getSnapshot() {
    return {
      ...super.getSnapshot(),
      tearCount: this.tearPoints.length,
      lastTear: this.tearPoints[this.tearPoints.length - 1] ?? null,
    };
  }
}
