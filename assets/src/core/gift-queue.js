import { GiftStack } from "./gift-stack.js";

export class GiftQueue {
  constructor(giftConfigs = [], renderer = null, emitEvent = () => {}) {
    this.configs = giftConfigs;
    this.renderer = renderer;
    this.emit = emitEvent;
    this.currentIndex = 0;
    this.currentGift = null;

    if (this.configs.length > 0) {
      this.loadGift(0);
    }
  }

  loadGift(index) {
    if (index < 0 || index >= this.configs.length) return null;

    this.currentIndex = index;
    const cfg = this.configs[index];

    this.currentGift = new GiftStack(cfg.layers, this.renderer, (eventName, payload) => {
      this.emit(eventName, {
        ...payload,
        giftIndex: this.currentIndex,
        giftTitle: cfg.title ?? `Regalo ${this.currentIndex + 1}`,
      });

      if (eventName === "layer:completed" && this.currentGift?.isAllCompleted()) {
        this._handleGiftCompleted();
      }
    });

    if (cfg.styles) {
      this.currentGift.styles = { ...this.currentGift.styles, ...cfg.styles };
    }

    this.emit("gift:started", {
      giftIndex: this.currentIndex,
      totalGifts: this.configs.length,
      title: cfg.title ?? `Regalo ${this.currentIndex + 1}`,
    });

    return this.currentGift;
  }

  _handleGiftCompleted() {
    const completedIndex = this.currentIndex;
    const nextIndex = completedIndex + 1;

    this.emit("gift:completed", {
      giftIndex: completedIndex,
      totalGifts: this.configs.length,
      hasNext: nextIndex < this.configs.length,
    });

    if (nextIndex < this.configs.length) {
      this.loadGift(nextIndex);
    } else {
      this.emit("queue:completed", {
        totalGifts: this.configs.length,
      });
    }
  }

  getActiveGift() {
    return this.currentGift;
  }

  getProgressInfo() {
    return {
      current: Math.min(this.currentIndex + 1, this.configs.length),
      total: this.configs.length,
      title: this.configs[this.currentIndex]?.title ?? "",
      isFinished: this.isQueueCompleted(),
    };
  }

  isQueueCompleted() {
    return (
      this.configs.length === 0 ||
      (this.currentIndex >= this.configs.length - 1 &&
        Boolean(this.currentGift?.isAllCompleted()))
    );
  }

  applyGesture(gesture) {
    if (!this.currentGift || this.isQueueCompleted()) return null;
    return this.currentGift.applyGesture(gesture);
  }

  relaxAll(dt) {
    if (!this.currentGift || this.isQueueCompleted()) return;
    this.currentGift.relaxAll(dt);
  }

  render(ctx, sprites = {}) {
    if (!this.currentGift) return;
    this.currentGift.render(ctx, sprites);
  }

  reset() {
    this.loadGift(0);
  }
}
