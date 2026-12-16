export class LayerRenderer25D {
  constructor(options = {}) {
    this.width = options.width ?? 360;
    this.height = options.height ?? 360;
    this.slices = options.slices ?? 24; // Franjas para simular volumen y deformación 2.5D
    this.baseShadow = options.shadowOffset ?? { x: 6, y: 10 };
  }

  /**
   * Dibuja una capa a partir del snapshot emitido por BaseLayer / PaperLayer / TapeLayer / RibbonLayer.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} snapshot
   * @param {HTMLImageElement | null} spriteImage - Sprite 2D opcional; si es null, dibuja un bloque estilizado
   * @param {Object} style - { fillColor, accentColor, edgeColor }
   */
  renderLayer(ctx, snapshot, spriteImage = null, style = {}) {
    if (!ctx || !snapshot || snapshot.progress >= 1) return;

    const progress = Math.max(0, Math.min(1, snapshot.progress ?? 0));
    const tension = Math.max(0, snapshot.tension ?? 0);
    const isStumbled = snapshot.state === "stumbled";
    const lastTearAngle = snapshot.lastTear?.angle ?? 0;

    const fillColor = style.fillColor ?? "#d8b48a";
    const accentColor = style.accentColor ?? "#b8895a";
    const edgeColor = style.edgeColor ?? "#4b3624";

    // El envoltorio se recoge o abre hacia la derecha/arriba conforme avanza progress
    const liftLiftFactor = 1 + progress * 1.4 + tension * 0.8;
    const peelOffsetX = progress * this.width * 0.65;
    const peelOffsetY = -progress * this.height * 0.12;
    const jitterX = isStumbled ? Math.sin(performance.now() * 0.08) * 5 * tension : 0;
    const jitterY = isStumbled ? Math.cos(performance.now() * 0.09) * 4 * tension : 0;

    const visibleWidth = Math.max(24, this.width * (1 - progress * 0.72));
    const sliceWidth = visibleWidth / this.slices;

    ctx.save();

    // 1. Sombra proyectada 2.5D (se desplaza y difumina al levantarse la capa)
    ctx.save();
    ctx.translate(
      peelOffsetX + this.baseShadow.x * liftLiftFactor + jitterX * 0.5,
      peelOffsetY + this.baseShadow.y * liftLiftFactor + jitterY * 0.5
    );
    ctx.fillStyle = "rgba(18, 12, 8, 0.34)";
    ctx.filter = `blur(${Math.round(4 + progress * 10 + tension * 6)}px)`;
    ctx.fillRect(0, 0, visibleWidth, this.height);
    ctx.restore();

    // 2. Franjas deformadas (simulan curvatura 2.5D, arrugas y tirones)
    for (let i = 0; i < this.slices; i++) {
      const t = i / Math.max(1, this.slices - 1); // 0.0 -> 1.0 a lo largo del ancho visible
      const srcX = spriteImage ? (spriteImage.width / this.slices) * i : 0;
      const srcW = spriteImage ? spriteImage.width / this.slices : 0;

      // Curvatura suave tipo 2.5D + onda de tensión por rasgado o tirón
      const archLift = Math.sin(t * Math.PI) * (10 + tension * 22);
      const tearWave =
        Math.sin(t * Math.PI * 3 + lastTearAngle) * tension * (isStumbled ? 14 : 6);
      const dx = peelOffsetX + i * sliceWidth + jitterX;
      const dy = peelOffsetY - archLift + tearWave + jitterY;

      // Leve estrechamiento vertical en los bordes para reforzar el relieve 2.5D
      const perspectiveScaleY = 1 - Math.sin(t * Math.PI) * 0.035 * (1 + tension);
      const destH = this.height * perspectiveScaleY;
      const destY = dy + (this.height - destH) * 0.5;

      ctx.save();
      if (spriteImage && spriteImage.complete && spriteImage.naturalWidth > 0) {
        ctx.drawImage(
          spriteImage,
          srcX,
          0,
          srcW,
          spriteImage.height,
          dx,
          destY,
          sliceWidth + 0.6, // +0.6px evita huecos finos entre franjas
          destH
        );
      } else {
        ctx.fillStyle = i % 2 === 0 ? fillColor : accentColor;
        ctx.fillRect(dx, destY, sliceWidth + 0.6, destH);
      }

      // Sombreado interno sutil en pliegues bajo tensión
      if (tension > 0.05) {
        const foldShade = Math.min(0.42, tension * 0.25) * Math.abs(Math.sin(t * Math.PI * 2));
        ctx.fillStyle = `rgba(25, 16, 10, ${foldShade.toFixed(3)})`;
        ctx.fillRect(dx, destY, sliceWidth + 0.6, destH);
      }

      ctx.restore();
    }

    // 3. Borde táctil definido para conservar el trazo limpio tipo 2D/2.5D
    ctx.strokeStyle = isStumbled ? "#e06d53" : edgeColor;
    ctx.lineWidth = isStumbled ? 2.5 : 1.5;
    ctx.strokeRect(
      peelOffsetX + jitterX,
      peelOffsetY + jitterY,
      visibleWidth,
      this.height
    );

    ctx.restore();
  }
}
