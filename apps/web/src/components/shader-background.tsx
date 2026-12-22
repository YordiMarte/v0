"use client";

import { MeshGradient, NeuroNoise } from "@paper-design/shaders-react";

export function ShaderBackground() {
  return (
    <div aria-hidden="true" className="shader-background">
      <MeshGradient
        className="shader-background__layer"
        colors={["#000000", "#8b5cf6", "#ffffff", "#1e1b4b", "#4c1d95"]}
        speed={0.3}
        distortion={0.9}
        swirl={0.35}
        minPixelRatio={1}
        maxPixelCount={1_500_000}
      />
      <NeuroNoise
        className="shader-background__layer shader-background__wireframe"
        colorFront="#ffffff"
        colorMid="#8b5cf6"
        colorBack="#1e1b4b"
        speed={0.2}
        brightness={0.08}
        contrast={0.3}
        minPixelRatio={1}
        maxPixelCount={1_500_000}
      />
    </div>
  );
}
