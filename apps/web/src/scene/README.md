# Editing the scene

The background uses one continuous camera. [camera.ts](./camera.ts) derives a portrait weight from the viewport aspect ratio. The weight varies smoothly from 0 for a wide panorama to 1 for a narrow crop. It controls the lens, horizon, shore, mountain crop, foreground placement and sky framing. The CSS media queries only position the interface.

Edit each landmark in its feature shader. The same geometry, materials and animations render at every width. The camera keeps roughly the same number of dots across each landmark as it changes the field of view. Narrow windows crop the sides of the scene, including part of the stupa.

| To change                                         | Edit                                                                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Time controls, playback or momentum               | [timeline.ts](../timeline.ts)                                                               |
| Sun, moon, sky color or daylight gradient         | [sky.frag](./environment/sky.frag) and [atmosphere.glsl](./environment/atmosphere.glsl)     |
| Light direction, window timing or path lamp fades | [lighting.glsl](./environment/lighting.glsl)                                                |
| Mountain geometry or hillside neighborhoods       | [mountains.glsl](./environment/mountains.glsl) and [valley.glsl](./environment/valley.glsl) |
| River reflections or the curved edge of the plaza | [water.glsl](./environment/water.glsl) and [riverbank.glsl](./environment/riverbank.glsl)   |
| Boston buildings, bridge or cars                  | [boston](./boston/)                                                                         |
| Stupa, town, surface colors, pilgrims or flags    | [kathmandu](./kathmandu/)                                                                   |

[renderer.ts](./renderer.ts) draws the sky, the skyline and river, then the foreground plaza. One frame clock keeps the moving layers in sync. The sky redraws when the time or view changes. The foreground and background share a dot grid and camera projection in [halftone.vert](./halftone.vert).

[shaders.ts](./shaders.ts) assembles the GLSL source in dependency order. Add new features to the relevant layer there. The browser compiles GLSL at runtime, so check the browser console and inspect both layouts after a shader edit. Reduced motion freezes object animation for comparisons while the dial still controls time of day.
