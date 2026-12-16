"use client";

import React, { useEffect, useRef } from "react";

export interface GalaxyProps {
  density?: number;
  glowIntensity?: number;
  flareIntensity?: number;
  starSpeed?: number;
  mouseRepulsion?: boolean;
  clickWarp?: boolean;
  starColors?: string[];
  hueShift?: number;
  saturation?: number;
  starSize?: number;
  twinkleIntensity?: number;
  speed?: number;
  rotationSpeed?: number;
  layers?: number;
  direction?: "forward" | "reverse";
  repulsionStrength?: number;
  mouseInteraction?: boolean;
  intro?: boolean;
  lightMode?: boolean;
  className?: string;
}

interface StarParticle {
  nx: number;
  ny: number;
  layer: number;
  baseRadius: number;
  phase: number;
  twinkleRate: number;
  color: string;
  isBright: boolean;
  ox: number;
  oy: number;
}

function resolveStarColor(
  starColors: string[],
  hueShift: number,
  saturation: number,
  lightMode: boolean,
  index: number
): string {
  if (starColors.length > 0) {
    return starColors[index % starColors.length]!;
  }
  const hue = (((hueShift + (index % 7) * 14) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, saturation * 100));
  const lightness = lightMode ? 26 + (index % 4) * 8 : 84 + (index % 3) * 5;
  return `hsl(${hue}, ${sat}%, ${lightness}%)`;
}

export default function Galaxy({
  density = 1,
  glowIntensity = 0.3,
  flareIntensity = 1,
  starSpeed = 0.5,
  mouseRepulsion = true,
  clickWarp = true,
  starColors = [],
  hueShift = 140,
  saturation = 0,
  starSize = 1,
  twinkleIntensity = 0.3,
  speed = 1,
  rotationSpeed = 0.1,
  layers = 4,
  direction = "forward",
  repulsionStrength = 2,
  mouseInteraction = true,
  intro = true,
  lightMode = false,
  className = "",
}: GalaxyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const starColorsKey = starColors.join("|");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 800;
    let dpr = 1;
    let rafId = 0;
    let warpBoost = 0;
    let angle = 0;
    const startTime = performance.now();

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent?.getBoundingClientRect();
      width = Math.max(
        1,
        rect && rect.width > 0 ? rect.width : window.innerWidth
      );
      height = Math.max(
        1,
        rect && rect.height > 0 ? rect.height : window.innerHeight
      );
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const observer =
      typeof ResizeObserver !== "undefined" && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (observer && canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    const layerCount = Math.max(1, Math.min(8, Math.round(layers)));
    const starCount = Math.max(
      90,
      Math.min(480, Math.round(((width * height) / 4200) * density))
    );

    const palette = starColorsKey ? starColorsKey.split("|") : [];
    const stars: StarParticle[] = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % layerCount) + 1;
      const depthRatio = layer / layerCount;
      return {
        nx: Math.random() * 2 - 1,
        ny: Math.random() * 2 - 1,
        layer,
        baseRadius: (0.95 + depthRatio * 1.95) * starSize,
        phase: Math.random() * Math.PI * 2,
        twinkleRate: 0.9 + Math.random() * 1.9,
        color: resolveStarColor(palette, hueShift, saturation, lightMode, i),
        isBright: i % 6 === 0,
        ox: 0,
        oy: 0,
      };
    });

    const handlePointerMove = (e: PointerEvent) => {
      if (!mouseInteraction) return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleClick = () => {
      if (!clickWarp || prefersReducedMotion) return;
      warpBoost = 1;
    };

    window.addEventListener("resize", resize);
    if (mouseInteraction) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      window.addEventListener("pointerleave", handlePointerLeave);
    }
    if (clickWarp) {
      window.addEventListener("click", handleClick, { passive: true });
    }

    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const elapsed = (now - startTime) / 1000;
      const introProgress =
        !intro || prefersReducedMotion ? 1 : Math.min(1, elapsed / 0.9);
      const introEase = 1 - Math.pow(1 - introProgress, 3);

      warpBoost = Math.max(0, warpBoost - dt * 1.45);
      const motionMult = prefersReducedMotion ? 0 : speed;
      const dirSign = direction === "reverse" ? -1 : 1;

      angle += rotationSpeed * 0.16 * dt * motionMult * dirSign;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxDim = Math.max(width, height);
      const bgGrad = ctx.createRadialGradient(
        width * 0.72,
        height * 0.16,
        0,
        cx,
        cy,
        maxDim * 0.9
      );

      if (lightMode) {
        bgGrad.addColorStop(0, "rgba(244, 179, 125, 0.28)");
        bgGrad.addColorStop(0.5, "rgba(122, 127, 184, 0.14)");
        bgGrad.addColorStop(1, "rgba(250, 244, 236, 0.04)");
      } else {
        bgGrad.addColorStop(0, "rgba(244, 179, 125, 0.2)");
        bgGrad.addColorStop(0.45, "rgba(92, 99, 160, 0.16)");
        bgGrad.addColorStop(1, "rgba(20, 14, 9, 0)");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const span = maxDim * 0.72;
      const driftScale =
        (starSpeed * 0.055 + warpBoost * 0.42) * dt * motionMult * dirSign;

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]!;
        const depth = s.layer / layerCount;

        if (!prefersReducedMotion) {
          s.nx += s.nx * driftScale * depth * 0.65;
          s.ny += s.ny * driftScale * depth * 0.65 - driftScale * 0.3 * depth;

          if (s.nx > 1.15) s.nx = -1.15;
          if (s.nx < -1.15) s.nx = 1.15;
          if (s.ny > 1.15) s.ny = -1.15;
          if (s.ny < -1.15) s.ny = 1.15;
        }

        const rx = s.nx * cosA - s.ny * sinA;
        const ry = s.nx * sinA + s.ny * cosA;

        const baseX = cx + rx * span * (0.75 + 0.25 * introEase);
        const baseY = cy + ry * span * (0.75 + 0.25 * introEase);

        if (mouseInteraction && mouseRepulsion && pointer.active) {
          const dx = baseX - pointer.x;
          const dy = baseY - pointer.y;
          const dist = Math.hypot(dx, dy);
          const radius = 160;
          if (dist > 0.5 && dist < radius) {
            const force =
              ((1 - dist / radius) * repulsionStrength * 30 * depth) / 2;
            s.ox += ((dx / dist) * force - s.ox) * 0.18;
            s.oy += ((dy / dist) * force - s.oy) * 0.18;
          } else {
            s.ox *= 0.9;
            s.oy *= 0.9;
          }
        } else {
          s.ox *= 0.9;
          s.oy *= 0.9;
        }

        const px = baseX + s.ox;
        const py = baseY + s.oy;

        if (px < -35 || px > width + 35 || py < -35 || py > height + 35) {
          continue;
        }

        const twinkle = prefersReducedMotion
          ? 1
          : 1 -
            twinkleIntensity *
              0.55 *
              (0.5 + 0.5 * Math.sin(elapsed * s.twinkleRate + s.phase));
        const alpha =
          (lightMode ? 0.5 + depth * 0.45 : 0.45 + depth * 0.55) *
          twinkle *
          introEase;

        if (glowIntensity > 0) {
          const glowRadius = s.baseRadius * (4.5 + glowIntensity * 7.5);
          ctx.save();
          ctx.globalAlpha = alpha * glowIntensity * (lightMode ? 0.65 : 0.9);
          const glow = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
          glow.addColorStop(0, s.color);
          glow.addColorStop(1, "transparent");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(px, py, s.baseRadius, 0, Math.PI * 2);
        ctx.fill();

        if (s.isBright && flareIntensity > 0) {
          const flareLen =
            s.baseRadius * (4 + flareIntensity * 5.2) * (1 + warpBoost * 1.4);
          ctx.globalAlpha = alpha * 0.7 * Math.min(1, flareIntensity);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px - flareLen, py);
          ctx.lineTo(px + flareLen, py);
          ctx.moveTo(px, py - flareLen);
          ctx.lineTo(px, py + flareLen);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("click", handleClick);
    };
  }, [
    density,
    glowIntensity,
    flareIntensity,
    starSpeed,
    mouseRepulsion,
    clickWarp,
    starColorsKey,
    hueShift,
    saturation,
    starSize,
    twinkleIntensity,
    speed,
    rotationSpeed,
    layers,
    direction,
    repulsionStrength,
    mouseInteraction,
    intro,
    lightMode,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
