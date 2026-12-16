export class GestureTracker {
  constructor(targetElement, options = {}) {
    this.el = targetElement;
    this.smoothing = options.smoothing ?? 0.35; // 0 = crudo, 1 = muy suavizado
    this.minDtMs = options.minDtMs ?? 4; // Evita divisiones por cero en ráfagas muy rápidas
    this.onGesture = options.onGesture ?? (() => {});

    this.activePointerId = null;
    this.lastPoint = null;
    this.lastSpeed = 0;
    this.lastAccel = 0;
    this.smoothedSpeed = 0;
    this.smoothedJerk = 0;

    this._handleDown = this._handleDown.bind(this);
    this._handleMove = this._handleMove.bind(this);
    this._handleUp = this._handleUp.bind(this);
  }

  attach() {
    // touch-action: none en CSS evita que el navegador haga scroll mientras arrastras
    this.el.addEventListener("pointerdown", this._handleDown);
    this.el.addEventListener("pointermove", this._handleMove);
    this.el.addEventListener("pointerup", this._handleUp);
    this.el.addEventListener("pointercancel", this._handleUp);
  }

  detach() {
    this.el.removeEventListener("pointerdown", this._handleDown);
    this.el.removeEventListener("pointermove", this._handleMove);
    this.el.removeEventListener("pointerup", this._handleUp);
    this.el.removeEventListener("pointercancel", this._handleUp);
  }

  _getLocalPoint(event) {
    const rect = this.el.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      time: performance.now(),
    };
  }

  _handleDown(event) {
    if (this.activePointerId !== null) return;
    this.activePointerId = event.pointerId;
    this.el.setPointerCapture?.(event.pointerId);

    this.lastPoint = this._getLocalPoint(event);
    this.lastSpeed = 0;
    this.lastAccel = 0;
    this.smoothedSpeed = 0;
    this.smoothedJerk = 0;
  }

  _handleMove(event) {
    if (event.pointerId !== this.activePointerId || !this.lastPoint) return;

    const current = this._getLocalPoint(event);
    const dt = Math.max(this.minDtMs, current.time - this.lastPoint.time);
    const deltaX = current.x - this.lastPoint.x;
    const deltaY = current.y - this.lastPoint.y;
    const distance = Math.hypot(deltaX, deltaY);

    // Velocidad instantánea en px/ms
    const rawSpeed = distance / dt;
    const accel = (rawSpeed - this.lastSpeed) / dt; // px/ms^2
    const rawJerkPxMs3 = Math.abs(accel - this.lastAccel) / dt; // px/ms^3

    // Normalizamos jerk a una escala cómoda (por ejemplo ~0.0 a 2.0+) para umbrales de capa
    const normalizedJerk = Math.min(3, rawJerkPxMs3 * 120);

    // Suavizado exponencial para evitar ruido en sensores táctiles
    const alpha = 1 - this.smoothing;
    this.smoothedSpeed = this.smoothedSpeed * this.smoothing + rawSpeed * alpha;
    this.smoothedJerk = this.smoothedJerk * this.smoothing + normalizedJerk * alpha;

    const angle = distance > 0 ? Math.atan2(deltaY, deltaX) : 0;

    const gesture = {
      x: current.x,
      y: current.y,
      deltaX,
      deltaY,
      distance,
      dt,
      speed: this.smoothedSpeed,
      rawSpeed,
      angle, // en radianes (-PI a PI)
      jerk: this.smoothedJerk,
    };

    this.lastPoint = current;
    this.lastSpeed = rawSpeed;
    this.lastAccel = accel;

    this.onGesture(gesture);
  }

  _handleUp(event) {
    if (event.pointerId !== this.activePointerId) return;
    this.el.releasePointerCapture?.(event.pointerId);
    this.activePointerId = null;
    this.lastPoint = null;

    // Emite un frame de reposo para que la capa disipe tensión gradualmente
    this.onGesture({
      deltaX: 0,
      deltaY: 0,
      distance: 0,
      dt: 16,
      speed: 0,
      rawSpeed: 0,
      angle: 0,
      jerk: 0,
    });
  }
}
