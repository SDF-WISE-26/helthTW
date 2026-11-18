import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode, RefObject } from "react";
import { Bone, Euler, Group, MathUtils, Mesh, OrthographicCamera, Quaternion } from "three";
import type { Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import poses from "./art/3d/kiesel-poses.json";
import modelUrl from "./art/3d/kiesel.glb?url";
import posterUrl from "./art/3d/kiesel-poster.webp";
import type { KieselAvatarProps } from "./kiesel-avatar";

type KieselThreeProps = KieselAvatarProps & { viewAngle: RefObject<number> };

function StaticKiesel({ message }: { message?: string }) {
  return (
    <div className="kiesel-three-poster">
      <img src={posterUrl} alt="" />
      {message && (
        <p className="kiesel-canvas-error" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

class ModelBoundary extends Component<{ children: ReactNode }, { unavailable: boolean }> {
  state = { unavailable: false };

  static getDerivedStateFromError() {
    return { unavailable: true };
  }

  render() {
    return this.state.unavailable ? (
      <StaticKiesel message="Statische Vorschau" />
    ) : (
      this.props.children
    );
  }
}

const shadowUniforms = {};
const shadowVertex = `
  varying vec2 uvPosition;
  void main() {
    uvPosition = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const shadowFragment = `
  varying vec2 uvPosition;
  void main() {
    float falloff = 1.0 - smoothstep(0.05, 0.96, length(uvPosition * 2.0 - 1.0));
    gl_FragColor = vec4(0.045, 0.10, 0.07, falloff * falloff * 0.64);
  }
`;

function StageCamera() {
  const get = useThree((state) => state.get);
  const { width, height } = useThree((state) => state.size);

  useLayoutEffect(() => {
    const { camera } = get();
    if (!(camera instanceof OrthographicCamera)) return;
    camera.position.set(0, 2.2, 6.8);
    camera.lookAt(0, 1.1, 0);
    camera.zoom = Math.min(width / 3.54, height / 3.0);
    camera.updateProjectionMatrix();
  }, [get, width, height]);

  return null;
}

function bonesAndExpressions(scene: Object3D) {
  const bones = new Map<string, Bone>();
  const morphs = new Map<string, Mesh>();
  scene.traverse((object) => {
    const name = typeof object.userData.name === "string" ? object.userData.name : object.name;
    if (object instanceof Bone) bones.set(name, object);
    if (object instanceof Mesh && object.morphTargetDictionary) morphs.set(name, object);
  });

  function joint(name: string) {
    const bone = bones.get(name);
    if (!bone) throw new Error(`Missing Kiesel joint: ${name}`);
    return { bone, rest: bone.quaternion.clone(), origin: bone.position.clone() };
  }

  function expression(name: string) {
    const mesh = morphs.get(name);
    if (!mesh?.morphTargetDictionary || !mesh.morphTargetInfluences) {
      throw new Error(`Missing Kiesel expressions: ${name}`);
    }
    const channels = Object.entries(mesh.morphTargetDictionary);
    const weights = mesh.morphTargetInfluences;
    return (smoothing: number, weightFor: (channel: string) => number) => {
      for (const [channel, index] of channels) {
        weights[index] = MathUtils.lerp(weights[index], weightFor(channel), smoothing);
      }
    };
  }

  return {
    root: joint("Root"),
    body: joint("Body"),
    sides: ["L", "R"].map((side) => ({
      eye: joint(`Eye.${side}`),
      pupil: joint(`Pupil.${side}`),
      brow: joint(`Brow.${side}`),
      flipper: joint(`Flipper.${side}`),
      tip: joint(`FlipperTip.${side}`),
      sprout: joint(`Sprout.${side}`),
      smile: expression(`Smile lid.${side}`),
    })),
    mouth: [expression("Mouth"), expression("Tongue")],
  };
}

type KieselRig = ReturnType<typeof bonesAndExpressions>;

function KieselModel({
  pose,
  gaze,
  voiceLevel,
  speaking,
  greetingAt,
  viewAngle,
  onReady,
}: KieselThreeProps & { onReady: () => void }) {
  const asset = useLoader(GLTFLoader, modelUrl);
  const scene = useMemo(() => clone(asset.scene), [asset.scene]);
  const rig = useRef<KieselRig | null>(null);
  const turntable = useRef<Group>(null);
  const motion = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)"), []);
  const rotation = useMemo(() => ({ angles: new Euler(), target: new Quaternion() }), []);
  const initialized = useRef(false);

  useLayoutEffect(() => {
    rig.current = bonesAndExpressions(scene);
    onReady();
    return () => {
      rig.current = null;
    };
  }, [onReady, scene]);

  useFrame(({ clock }, delta) => {
    const model = rig.current;
    if (!model || !turntable.current) return;
    const quiet = motion.matches;
    const smoothing = quiet || !initialized.current ? 1 : 1 - Math.exp(-delta * 16);
    initialized.current = true;
    const time = clock.elapsedTime;
    const settings = poses[quiet && pose === "greeting" ? "happy" : pose];
    const gestureTime =
      quiet || greetingAt === null
        ? 1
        : MathUtils.clamp((performance.now() - greetingAt) / 1050, 0, 1);
    const gesture = Math.sin(gestureTime * Math.PI) ** 0.75;
    const wave = gesture * (0.8 + Math.sin(gestureTime * Math.PI * 7) * 0.26);
    const breathe = quiet ? 0 : Math.sin(time * 2.05);
    const blinkPhase = (time + 2.95) % 4.9;
    const blink =
      quiet || blinkPhase > 0.17 ? 1 : 1 - 0.974 * Math.sin((blinkPhase / 0.17) * Math.PI);
    const volume = speaking ? (quiet ? 0.27 : voiceLevel.current) : 0;
    const open = Math.min(1, volume * 2.1);
    const round = 0.2 + 0.35 * volume;
    const expressionWeight = Math.max(0, 1 - open * 1.28);

    function target(current: number, next: number) {
      return MathUtils.lerp(current, next, smoothing);
    }

    function rotate(joint: KieselRig["body"], pitch: number, yaw: number, roll: number) {
      rotation.angles.set(pitch, yaw, roll);
      rotation.target.setFromEuler(rotation.angles).premultiply(joint.rest);
      joint.bone.quaternion.slerp(rotation.target, smoothing);
    }

    turntable.current.rotation.y = target(turntable.current.rotation.y, viewAngle.current);
    model.root.bone.position.y = target(
      model.root.bone.position.y,
      model.root.origin.y + gesture * 0.14,
    );
    model.body.bone.scale.x = target(model.body.bone.scale.x, 1 + (1 - settings.stretch) * 0.48);
    model.body.bone.scale.y = target(model.body.bone.scale.y, settings.stretch + breathe * 0.014);
    rotate(model.body, settings.pitch, 0, settings.roll - wave * 0.09);

    for (const [index, side] of model.sides.entries()) {
      const eyeOpening = Math.max(0.018, blink * settings.eyes[index]);
      side.eye.bone.scale.y = target(side.eye.bone.scale.y, eyeOpening);
      side.eye.bone.position.z = target(
        side.eye.bone.position.z,
        side.eye.origin.z - 0.205 * Math.max(0, 1 - eyeOpening / 0.42),
      );
      const lookX = (quiet ? 0 : gaze.current.x * 0.0055) + (pose === "thinking" ? 0.038 : 0);
      const lookY = (quiet ? 0 : gaze.current.y * -0.0046) + (pose === "thinking" ? 0.034 : 0);
      side.pupil.bone.position.x = target(side.pupil.bone.position.x, side.pupil.origin.x + lookX);
      side.pupil.bone.position.y = target(side.pupil.bone.position.y, side.pupil.origin.y + lookY);
      side.brow.bone.position.y = target(
        side.brow.bone.position.y,
        side.brow.origin.y + settings.browHeight[index],
      );
      rotate(side.brow, 0, 0, settings.brows[index]);
      rotate(side.flipper, 0, 0, settings.flippers[index] + (index === 0 ? wave : 0));
      rotate(side.tip, 0, 0, index === 0 ? wave * 0.43 : 0);
      rotate(
        side.sprout,
        breathe * 0.025,
        0,
        -settings.roll * 0.46 + breathe * 0.018 + wave * 0.15,
      );
      side.smile(smoothing, () => (settings.smile ? 1 : 0));
    }

    for (const mouth of model.mouth) {
      mouth(smoothing, (channel) => {
        if (channel === "Open") return open * (1 - round);
        if (channel === "Round") return open * round;
        return channel === settings.mouth ? expressionWeight : 0;
      });
    }
  });

  return (
    <group ref={turntable}>
      <primitive object={scene} />
    </group>
  );
}

export default function KieselThree(props: KieselThreeProps) {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  return (
    <div className="kiesel-three" data-ready={ready}>
      <ModelBoundary>
        {!ready && <StaticKiesel />}
        <Canvas
          aria-hidden="true"
          orthographic
          dpr={[1, 1.65]}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
          fallback={<StaticKiesel message="Statische Vorschau" />}
        >
          <StageCamera />
          <hemisphereLight args={["#fff4d9", "#a9b79c", 1.9]} />
          <ambientLight color="#eaf1db" intensity={0.25} />
          <directionalLight color="#fff1d5" position={[-3, 5.6, 4]} intensity={2.35} />
          <directionalLight color="#d4e9ed" position={[4, 3.3, 1.2]} intensity={1.15} />
          <directionalLight color="#fff0bb" position={[1.4, 4.5, -3.4]} intensity={2.3} />
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.66, 1.0, 1]}>
            <planeGeometry args={[2, 2]} />
            <shaderMaterial
              uniforms={shadowUniforms}
              vertexShader={shadowVertex}
              fragmentShader={shadowFragment}
              transparent
              depthWrite={false}
            />
          </mesh>
          <Suspense fallback={null}>
            <KieselModel {...props} onReady={onReady} />
          </Suspense>
        </Canvas>
      </ModelBoundary>
    </div>
  );
}
