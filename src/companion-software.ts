import { Color, MeshStandardMaterial, Vector3 } from 'three';
import { Projector, RenderableFace } from 'three/addons/renderers/Projector.js';
import type { SceneRenderer } from './companion-scene';

export function softwareRenderer(canvas: HTMLCanvasElement): SceneRenderer {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const context = ctx;
  const projection = new Projector();
  const key = new Vector3(-.43, .62, .65).normalize();
  const edge = new Vector3(.8, .35, -.58).normalize();
  const shade = new Color();
  let half = 0;
  return {
    canvas,
    resize(size) {
      canvas.width = canvas.height = size;
      half = size / 2;
    },
    render(scene, camera) {
      context.clearRect(0, 0, half * 2, half * 2);
      const { elements } = projection.projectScene(scene, camera, true, true);
      for (const face of elements) {
        if (!(face instanceof RenderableFace) || !(face.material instanceof MeshStandardMaterial)) continue;
        const a = face.v1.positionScreen, b = face.v2.positionScreen, c = face.v3.positionScreen;
        const strength = .67 + .58*Math.max(0, face.normalModel.dot(key)) + .26*Math.max(0, face.normalModel.dot(edge));
        context.fillStyle = shade.copy(face.material.color).multiplyScalar(strength).getStyle();
        context.beginPath();
        context.moveTo((1+a.x)*half, (1-a.y)*half);
        context.lineTo((1+b.x)*half, (1-b.y)*half);
        context.lineTo((1+c.x)*half, (1-c.y)*half);
        context.closePath();
        context.fill();
      }
    },
    dispose() { canvas.width = canvas.height = 0; },
  };
}
