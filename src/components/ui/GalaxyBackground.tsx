"use client";

import Galaxy from "@/components/ui/Galaxy";
import { useTheme } from "@/components/ui/ThemeProvider";

const DAY_STAR_COLORS = ["#786252", "#C97F49", "#5B609A", "#2C1E15"];
const NIGHT_STAR_COLORS = ["#F4B37D", "#F7EDE2", "#7A7FB8", "#FFD8B5"];

export function GalaxyBackground() {
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-screen w-screen overflow-hidden"
    >
      <Galaxy
        density={1}
        glowIntensity={isLight ? 0.32 : 0.42}
        flareIntensity={isLight ? 0.75 : 1}
        starSpeed={0.5}
        mouseRepulsion
        clickWarp
        starColors={isLight ? DAY_STAR_COLORS : NIGHT_STAR_COLORS}
        hueShift={140}
        saturation={0}
        starSize={isLight ? 1.1 : 1.15}
        twinkleIntensity={0.3}
        speed={1}
        rotationSpeed={0.1}
        layers={4}
        direction="forward"
        repulsionStrength={2}
        mouseInteraction
        intro
        lightMode={isLight}
      />
    </div>
  );
}
