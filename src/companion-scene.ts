import {
  ACESFilmicToneMapping, DirectionalLight, HemisphereLight, Mesh,
  Object3D, OrthographicCamera, Scene, WebGLRenderer
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type CompanionPose = {
  time: number;
  stride: number;
  walk: number;
  facing: number;
  glanceX: number;
  glanceY: number;
  greeting: number;
  point: number;
};

export type SceneRenderer = {
  canvas: HTMLCanvasElement;
  resize: (size: number) => void;
  render: (scene: Scene, camera: OrthographicCamera) => void;
  dispose: () => void;
};

function webGL(canvas: HTMLCanvasElement): SceneRenderer {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) throw new Error('WebGL unavailable');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  return {
    canvas,
    resize: size => renderer.setSize(size, size, false),
    render: (scene, camera) => renderer.render(scene, camera),
    dispose: () => renderer.dispose(),
  };
}

const jointNames = [
  'Hips', 'Chest', 'Head', 'LegL', 'LegR', 'ShinL', 'ShinR', 'FootL', 'FootR',
  'ArmL', 'ArmR', 'ForearmL', 'ForearmR', 'HandR',
] as const;

function characterRig(model: Object3D) {
  const joints = Object.fromEntries(jointNames.map(name => {
    const joint = model.getObjectByName(name);
    if (!joint) throw new Error('Missing character joint ' + name);
    return [name, joint];
  })) as Record<typeof jointNames[number], Object3D>;
  const standingHeight = joints.Hips.position.y;

  return (pose: CompanionPose) => {
    const { time, stride, walk, facing, glanceX, glanceY, greeting, point } = pose;
    const step = Math.sin(stride);
    const motion = walk * step;
    const liftL = Math.max(0, Math.cos(stride)) * walk;
    const liftR = Math.max(0, -Math.cos(stride)) * walk;
    const breath = Math.sin(time * 2.4) * .008;
    model.rotation.y = facing;
    joints.Hips.position.y = standingHeight + breath - .028 * Math.abs(step) * walk;
    joints.Hips.rotation.set(0, .064 * motion, .027 * motion);
    joints.Chest.rotation.set(.08 * walk, -.16 * motion, -.052 * motion);
    joints.Head.rotation.set(glanceY - .055 * walk, glanceX - .38 * point, .04 * (1-walk) + .08 * point);
    joints.LegL.rotation.x = .57 * motion;
    joints.LegR.rotation.x = -.57 * motion;
    joints.ShinL.rotation.x = .79 * liftL;
    joints.ShinR.rotation.x = .79 * liftR;
    joints.FootL.rotation.x = -.19 * liftL - .12 * motion;
    joints.FootR.rotation.x = -.19 * liftR + .12 * motion;
    joints.ArmL.rotation.set(-.45 * motion - .36*point, 0, -1.22*point);
    joints.ArmR.rotation.set(.45 * motion, 0, .79*greeting);
    joints.ForearmL.rotation.set(-.08 - .15 * liftL - .29*point, 0, -.21*point);
    joints.ForearmR.rotation.set(-.08 - .45*greeting, .17 * greeting, 1.23*greeting);
    joints.HandR.rotation.z = Math.sin(time*15) * .25*greeting;
  };
}

function destroyModel(scene: Object3D) {
  scene.traverse(obj => {
    if (!(obj instanceof Mesh)) return;
    obj.geometry.dispose();
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) mat.dispose();
  });
}

export async function createCompanionScene(host: HTMLElement, signal: AbortSignal, software: boolean) {
  let renderer: SceneRenderer | undefined;
  let model: Object3D | undefined;
  function dispose() {
    renderer?.canvas.remove();
    renderer?.dispose();
    if (model) destroyModel(model);
  }

  const canvas = document.createElement('canvas');
  try {
    if (!software) {
      try { renderer = webGL(canvas); } catch { software = true; }
    }
    if (!renderer) {
      const { softwareRenderer } = await import('./companion-software');
      renderer = softwareRenderer(document.createElement('canvas'));
    }
    const activeRenderer = renderer;
    const response = await fetch(software ? '/media/companion-low.glb' : '/media/ashidu-companion.glb', { signal });
    if (!response.ok) throw new Error('Companion model unavailable');
    model = (await new GLTFLoader().parseAsync(await response.arrayBuffer(), '/media/')).scene;
    if (signal.aborted) throw signal.reason;
    const applyPose = characterRig(model);
    const scene = new Scene();
    scene.add(model, new HemisphereLight(0xffeed1, 0x8aa89e, 1.65));
    const key = new DirectionalLight(0xffe4bf, 2.65);
    key.position.set(-3, 6, 6);
    const fill = new DirectionalLight(0xd6e6ff, .9);
    fill.position.set(4, 2, 4);
    const edge = new DirectionalLight(0xe7ffa9, 2.2);
    edge.position.set(5, 3, -4);
    scene.add(key, fill, edge);

    const camera = new OrthographicCamera(-1.36, 1.36, 1.36, -1.36, .1, 25);
    camera.position.set(0, 2.29, 6.2);
    camera.lookAt(0, 1.12, 0);
    activeRenderer.canvas.setAttribute('aria-hidden', 'true');
    host.append(activeRenderer.canvas);
    let resolution = 0;
    return {
      canvas: activeRenderer.canvas,
      kind: software ? 'software' : 'webgl',
      render(pose: CompanionPose, large: boolean) {
        const next = large ? 288 : 156;
        if (next !== resolution) {
          resolution = next;
          activeRenderer.resize(next);
        }
        applyPose(pose);
        activeRenderer.render(scene, camera);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
