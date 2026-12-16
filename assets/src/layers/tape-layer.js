import { BaseLayer, LayerState } from "./base-layer.js";

export class TapeLayer extends BaseLayer {
  constructor(config = {}, emitEvent = () => {}) {
    super({ ...config, type: "tape" }, emitEvent);
    this.peelAngleTolerance = config.peelAngleTolerance ?? 0.65; // radianes de margen suave
    this.residuePoints = []; // Tramos donde la cinta se rompió o dejó adhesivo
    this.snagCooldownMs = 0;
  }

  onGesture(gesture) {
    const { speed = 0, jerk = 0, deltaX = 0, deltaY = 0, dt = 16 } = gesture;

    if (this.snagCooldownMs > 0) {
      this.snagCooldownMs = Math.max(0, this.snagCooldownMs - dt);
    }

    const distance = Math.hypot(deltaX, deltaY);
    if (distance === 0) {
      this.relax(dt);
      return;
    }

    const isFast = speed > this.speedThreshold;
    const isJerky = jerk > 0.6;

    // Despegue lento y controlado: despega parejo con baja tensión
    if (!isFast && !isJerky) {
      this.state = LayerState.WORKING;
      this.tension = Math.max(0, this.tension - dt * 0.0035);
      const step = (distance * 0.0024) / this.resistance;
      this.advanceProgress(step);
      return;
    }

    // Tirón rápido o brusco: estira la cinta y puede provocar un enganche o corte seco
    const speedRatio = speed / Math.max(0.01, this.speedThreshold);
    this.tension += ((speedRatio - 0.85) * 0.02 + jerk * 0.16) / this.resistance;

    if (this.tension >= 1.0 && this.snagCooldownMs === 0) {
      this.snagCooldownMs = 240;
      const angle = Math.atan2(deltaY, deltaX);
      const isSharpAngle = Math.abs(Math.sin(angle)) > this.peelAngleTolerance;

      this.triggerStumble(isSharpAngle ? "adhesive_snag" : "tape_snap", Math.min(1.5, speedRatio));
      this.residuePoints.push({
        atProgress: this.progress,
        angle,
        leftResidue: isSharpAngle,
      });

      // Un tirón brusco salta un tramo, pero deja resistencia acumulada
      this.advanceProgress((distance * 0.0014) / this.resistance);
      this.tension = 0.6;
      return;
    }

    if (this.state !== LayerState.STUMBLED) {
      this.state = LayerState.WORKING;
    }
    this.advanceProgress((distance * 0.0019) / this.resistance);
  }

  getSnapshot() {
    return {
      ...super.getSnapshot(),
      residueCount: this.residuePoints.length,
      residuePoints: this.residuePoints,
    };
  }
}
