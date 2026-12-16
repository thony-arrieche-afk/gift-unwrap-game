import { BaseLayer, LayerState } from "./base-layer.js";

export class RibbonLayer extends BaseLayer {
  constructor(config = {}, emitEvent = () => {}) {
    super({ ...config, type: "ribbon" }, emitEvent);
    this.knotTightness = 0.15; // 0 = suelto, 1 = muy apretado por tirones
    this.cinchCooldownMs = 0;
  }

  onGesture(gesture) {
    const { speed = 0, jerk = 0, deltaX = 0, deltaY = 0, dt = 16 } = gesture;

    if (this.cinchCooldownMs > 0) {
      this.cinchCooldownMs = Math.max(0, this.cinchCooldownMs - dt);
    }

    const distance = Math.hypot(deltaX, deltaY);
    if (distance === 0) {
      this.relax(dt);
      return;
    }

    const isFast = speed > this.speedThreshold;
    const isJerky = jerk > 0.55;

    // Movimiento lento y meticuloso: afloja el nudo y desliza con fluidez
    if (!isFast && !isJerky) {
      this.state = LayerState.WORKING;
      this.knotTightness = Math.max(0, this.knotTightness - dt * 0.0008);
      this.tension = Math.max(0, this.tension - dt * 0.004);

      const loosenBonus = 1 + (1 - this.knotTightness) * 0.35;
      const step = ((distance * 0.0023) * loosenBonus) / this.resistance;
      this.advanceProgress(step);
      return;
    }

    // Tirón rápido o torpe: aprieta el nudo y frena el deslizamiento limpio
    const speedRatio = speed / Math.max(0.01, this.speedThreshold);
    this.knotTightness = Math.min(1, this.knotTightness + (0.04 * speedRatio + jerk * 0.12));
    this.tension += ((speedRatio - 0.75) * 0.019 + jerk * 0.14) / this.resistance;

    if (this.tension >= 1.0 && this.cinchCooldownMs === 0) {
      this.cinchCooldownMs = 250;
      this.triggerStumble("knot_cinch", Math.min(1.5, speedRatio));
      // El lazo se traba un instante y avanza poco hasta aflojarlo o insistir
      this.advanceProgress((distance * 0.0008) / this.resistance);
      this.tension = 0.5;
      return;
    }

    if (this.state !== LayerState.STUMBLED) {
      this.state = LayerState.WORKING;
    }
    const tightPenalty = Math.max(0.35, 1 - this.knotTightness * 0.5);
    this.advanceProgress(((distance * 0.0017) * tightPenalty) / this.resistance);
  }

  getSnapshot() {
    return {
      ...super.getSnapshot(),
      knotTightness: this.knotTightness,
    };
  }
}
