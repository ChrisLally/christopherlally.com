import template from "./halftone.vert?raw";
import dots from "./halftone.frag?raw";
import sky from "./environment/sky.frag?raw";
import atmosphere from "./environment/atmosphere.glsl?raw";
import lighting from "./environment/lighting.glsl?raw";
import mountains from "./environment/mountains.glsl?raw";
import valley from "./environment/valley.glsl?raw";
import flights from "./environment/flights.glsl?raw";
import clouds from "./environment/clouds.glsl?raw";
import water from "./environment/water.glsl?raw";
import riverbank from "./environment/riverbank.glsl?raw";
import boston from "./boston/scene.glsl?raw";
import skyline from "./boston/skyline.glsl?raw";
import bridge from "./boston/bridge.glsl?raw";
import waterfront from "./boston/waterfront.glsl?raw";
import traffic from "./boston/traffic.glsl?raw";
import kathmandu from "./kathmandu/scene.glsl?raw";
import buildings from "./kathmandu/buildings.glsl?raw";
import stupa from "./kathmandu/stupa.glsl?raw";
import materials from "./kathmandu/materials.glsl?raw";
import pilgrims from "./kathmandu/pilgrims.glsl?raw";
import flags from "./kathmandu/prayer-flags.glsl?raw";

const landscape = template
  .replace("// ATMOSPHERE", atmosphere)
  .replace("// LIGHTING", lighting)
  .replace("// HIMALAYA", mountains);

function layer(scene: string, features: Array<string>) {
  const source = scene.replace("// FEATURES", features.join("\n"));
  return { vertex: landscape.replace("// SCENE", source), fragment: dots };
}

// Back to front. The valley and skyline share a horizon, while the
// riverbank has to cover the water and sit behind the pilgrims.
export const shaders = {
  sky: {
    vertex: `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`,
    fragment: sky.replace("// ATMOSPHERE", atmosphere),
  },
  boston: layer(boston, [flights, clouds, skyline, bridge, traffic, waterfront, water, valley]),
  nepal: layer(kathmandu, [stupa, buildings, riverbank, materials, pilgrims, flags]),
};
