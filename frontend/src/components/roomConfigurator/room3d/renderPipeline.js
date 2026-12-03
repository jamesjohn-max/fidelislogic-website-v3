import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// Ambient occlusion is what grounds the room. Without it every surface is lit purely by
// how it faces the lights, so a chair meeting the floor, a credenza meeting the wall and
// the inside of a corner all stay exactly as bright as open floor — which reads as a
// model of a room rather than a photograph of one. Contact shadows from the key light
// only cover what the key light can see; this darkens everything that is simply boxed in.
//
// Shared by the on-screen viewer and the stills the PDF is built from, so the report and
// the screen can't drift apart.
//
// The chain is three.js's documented GTAO order: render the scene, composite AO over it,
// then tone-map and convert to sRGB in OutputPass. The composer's own target is
// half-float with MSAA, because the default 8-bit target would band across the gradients
// this lighting leans on and would throw away the renderer's anti-aliasing.
export function createPipeline(renderer, scene, camera, width, height) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.setSize(w, h);

  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, w, h);
  gtao.output = GTAOPass.OUTPUT.Default;
  // Tuned to the room's real scale, which is metres: a radius near a quarter of a metre
  // catches the join where a chair leg meets the floor and the inside of a corner,
  // without smearing a grey halo around every piece of furniture.
  gtao.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.6, thickness: 0.4, scale: 1, samples: 16 });
  gtao.blendIntensity = 0.85;
  composer.addPass(gtao);

  composer.addPass(new OutputPass());

  return {
    composer,
    setSize(nextW, nextH) {
      const sw = Math.max(1, Math.round(nextW));
      const sh = Math.max(1, Math.round(nextH));
      composer.setSize(sw, sh);
      gtao.setSize(sw, sh);
    },
    render() {
      composer.render();
    },
    dispose() {
      composer.dispose();
      gtao.dispose();
      target.dispose();
    },
  };
}
