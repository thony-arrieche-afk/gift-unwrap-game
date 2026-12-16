// Interfaz común (resistencia, progreso, estado, desgarro)
export const LayerState = Object.freeze({
  IDLE: "idle",
  WORKING: "working",
  STUMBLED: "stumbled",
  COMPLETED: "completed",
});

export class BaseLayer {
  constructor(config = {}, emitEvent = () => {}) {
    this.id = config.id ?? "layer";
    this.type = config.type ?? "generic";
    this.resistance = config.resistance ?? 1.0;
    this.speedThreshold = config.speedThreshold ?? 1.4; // px/ms o unidades normalizadas
    this.progress = 0; // 0.0 -> 1.0
    this.tension = 0; // 0.0 -> 1.0+
    this.state = LayerState.IDLE;
    this.emit = emitEvent;
  }

  /**
   * Recibe métricas del gesto en el frame actual:
   * { speed, deltaX, deltaY, jerk, dt }
   */
  applyGesture(gesture) {
    if (this.state === LayerState.COMPLETED) return this.getSnapshot();

    if (!gesture || gesture.dt <= 0) {
      this.relax(gesture?.dt ?? 16);
      return this.getSnapshot();
    }

    this.onGesture(gesture);
    this.checkCompletion();
    return this.getSnapshot();
  }

  // Sobrescribir en cada capa concreta
  onGesture(_gesture) {
    throw new Error("onGesture() debe implementarse en la subclase");
  }

  // Disipación natural de tensión cuando el jugador pausa o reduce el ritmo
  relax(dt) {
    const decay = Math.min(1, dt * 0.0025);
    this.tension = Math.max(0, this.tension - decay);
    if (this.state === LayerState.STUMBLED && this.tension < 0.25) {
      this.state = LayerState.WORKING;
    }
  }

  advanceProgress(amount) {
    this.progress = Math.max(0, Math.min(1, this.progress + amount));
    this.emit("layer:progress", {
      layerId: this.id,
      type: this.type,
      progress: this.progress,
      tension: this.tension,
      state: this.state,
    });
  }

  triggerStumble(reason, intensity = 1) {
    this.state = LayerState.STUMBLED;
    this.tension = Math.min(1.5, this.tension + 0.35 * intensity);
    this.emit("layer:stumble", {
      layerId: this.id,
      type: this.type,
      reason,
      intensity,
      tension: this.tension,
    });
  }

  checkCompletion() {
    if (this.progress >= 1 && this.state !== LayerState.COMPLETED) {
      this.progress = 1;
      this.tension = 0;
      this.state = LayerState.COMPLETED;
      this.emit("layer:completed", {
        layerId: this.id,
        type: this.type,
      });
    }
  }

  isCompleted() {
    return this.state === LayerState.COMPLETED;
  }

  getSnapshot() {
    return {
      id: this.id,
      type: this.type,
      progress: this.progress,
      tension: this.tension,
      state: this.state,
    };
  }
}
