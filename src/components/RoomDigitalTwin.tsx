import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AirVent,
  Camera,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LampCeiling,
  LampDesk,
  Mic,
  MicOff,
  Monitor,
  Send,
  Thermometer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useVoiceControl } from '../hooks/useVoiceControl';
import {
  buildMinimalistRoomScene,
  type RoomTwinSceneHandles,
} from '../scene/roomBuilder';
import type {
  AcState,
  ConnectionStatus,
  DeviceKey,
  LampPower,
  LampState,
  TemperatureState,
} from '../types/smartHome';
import type { VoiceCommandAction } from '../utils/voiceCommandParser';

interface RoomDigitalTwinProps {
  lampu1: LampState;
  lampu2: LampState;
  ac: AcState;
  komputer: LampState;
  temperature: TemperatureState;
  connectionStatus: ConnectionStatus;
  onToggleDevice: (device: DeviceKey, target: LampPower) => void;
  onSetAcTemp: (temp: number) => void;
}

type CameraPresetId = 'isometric' | 'desk' | 'ac';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  isometric: {
    label: 'Isometrik',
    pos: [5.15, 4.35, 5.15],
    target: [-0.15, 1.15, -0.15],
  },
  desk: {
    label: 'Meja Belajar',
    pos: [1.55, 2.05, 1.45],
    target: [-0.52, 1.15, -1.48],
  },
  ac: {
    label: 'Unit AC',
    pos: [1.6, 2.6, 1.35],
    target: [-1.45, 2.35, -1.42],
  },
};

// Module-scope reusable math objects (zero GC inside render loop)
const _bgDarkBoth = new THREE.Color('#070606');
const _bgDimDeskOnly = new THREE.Color('#0B0908');
const _bgWarmCeilingOnly = new THREE.Color('#130F0D');
const _bgWarmBoth = new THREE.Color('#191411');
const _bgTarget = new THREE.Color('#070606');
const _bgCurrent = new THREE.Color('#070606');

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _screenOffColor = new THREE.Color('#07090D');
const _screenOnColor = new THREE.Color('#FFFFFF');

export function RoomDigitalTwin({
  lampu1,
  lampu2,
  ac,
  komputer,
  temperature,
  connectionStatus,
  onToggleDevice,
  onSetAcTemp,
}: RoomDigitalTwinProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showVoiceHelp, setShowVoiceHelp] = useState(false);
  const [manualVoiceText, setManualVoiceText] = useState('');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('isometric');
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Latest state refs so WebGL effect mounts once and reads live state cleanly
  const stateRef = useRef({
    lampu1On: lampu1.status === 'ON',
    lampu2On: lampu2.status === 'ON',
    acOn: ac.status === 'ON',
    acTargetTemp: ac.targetTemp,
    komputerOn: komputer.status === 'ON',
  });

  stateRef.current = {
    lampu1On: lampu1.status === 'ON',
    lampu2On: lampu2.status === 'ON',
    acOn: ac.status === 'ON',
    acTargetTemp: ac.targetTemp,
    komputerOn: komputer.status === 'ON',
  };

  const toggleCallbackRef = useRef(onToggleDevice);
  toggleCallbackRef.current = onToggleDevice;

  const cameraTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.isometric.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.isometric.target),
  });

  // Keyboard shortcut 'H' to toggle dock visibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    _bgCurrent.copy(_bgDarkBoth);
    scene.background = _bgCurrent;

    // Procedural Studio Environment Map (kept ultra-low when dark)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.015;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.isometric.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(...CAMERA_PRESETS.isometric.target);
    controls.minDistance = 2.4;
    controls.maxDistance = 12.0;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.update();

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const roomHandles: RoomTwinSceneHandles = buildMinimalistRoomScene(
      scene,
      maxAnisotropy,
      isSoftwareGl
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for clicking 3D lamps & AC directly
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return; // Ignore orbit drags

      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(roomHandles.clickables, true);
      if (hits.length > 0) {
        const key = hits[0].object.userData.deviceKey as DeviceKey | undefined;
        if (key === 'lampu1') {
          toggleCallbackRef.current(
            'lampu1',
            stateRef.current.lampu1On ? 'OFF' : 'ON'
          );
        } else if (key === 'lampu2') {
          toggleCallbackRef.current(
            'lampu2',
            stateRef.current.lampu2On ? 'OFF' : 'ON'
          );
        } else if (key === 'ac') {
          toggleCallbackRef.current('ac', stateRef.current.acOn ? 'OFF' : 'ON');
        } else if (key === 'komputer') {
          toggleCallbackRef.current(
            'komputer',
            stateRef.current.komputerOn ? 'OFF' : 'ON'
          );
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 60) return;
      lastHoverCheck = now;

      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(roomHandles.clickables, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Animation State
    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;
    let acPowerSmooth = stateRef.current.acOn ? 1 : 0;
    let komputerPowerSmooth = stateRef.current.komputerOn ? 1 : 0;
    let prevLampu1On = stateRef.current.lampu1On;
    let swayImpulse = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (isDisposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      const { lampu1On, lampu2On, acOn, komputerOn } = stateRef.current;

      // Subtle cord sway impulse whenever Lampu 1 changes state
      if (lampu1On !== prevLampu1On) {
        swayImpulse = 0.045;
        prevLampu1On = lampu1On;
      }
      swayImpulse = THREE.MathUtils.damp(swayImpulse, 0, 2.2, delta);
      roomHandles.lampu1ShadeGroup.rotation.z =
        Math.sin(elapsed * 5.2) * swayImpulse;

      // 1. Lampu 1 (Room Pendant) intensity & bulb emissive
      const targetL1Spot = lampu1On ? 7.2 : 0;
      const targetL1Bounce = lampu1On ? 1.7 : 0;
      const targetL1Emissive = lampu1On ? 3.2 : 0;

      roomHandles.lampu1Spot.intensity = THREE.MathUtils.damp(
        roomHandles.lampu1Spot.intensity,
        targetL1Spot,
        13.5,
        delta
      );
      roomHandles.lampu1Bounce.intensity = THREE.MathUtils.damp(
        roomHandles.lampu1Bounce.intensity,
        targetL1Bounce,
        13.5,
        delta
      );
      roomHandles.lampu1BulbMat.emissiveIntensity = THREE.MathUtils.damp(
        roomHandles.lampu1BulbMat.emissiveIntensity,
        targetL1Emissive,
        15.0,
        delta
      );

      // 2. Lampu 2 (Desk Study Lamp) intensity, bulb emissive & beam cone
      const targetL2Spot = lampu2On ? 5.6 : 0;
      const targetL2Emissive = lampu2On ? 3.5 : 0;
      const targetL2Cone = lampu2On ? 0.085 : 0;

      roomHandles.lampu2Spot.intensity = THREE.MathUtils.damp(
        roomHandles.lampu2Spot.intensity,
        targetL2Spot,
        14.0,
        delta
      );
      roomHandles.lampu2BulbMat.emissiveIntensity = THREE.MathUtils.damp(
        roomHandles.lampu2BulbMat.emissiveIntensity,
        targetL2Emissive,
        15.0,
        delta
      );
      roomHandles.lampu2ConeMat.opacity = THREE.MathUtils.damp(
        roomHandles.lampu2ConeMat.opacity,
        targetL2Cone,
        14.0,
        delta
      );

      // 3. Global Room & Desk Darkness Calibration
      let targetHemi = 0.015;
      let targetAmbient = 0.005;
      let targetWindowFill = 0.02;
      let targetWindowEmissive = 0.03;
      let targetEnvIntensity = 0.015;
      _bgTarget.copy(_bgDarkBoth);

      if (lampu1On && lampu2On) {
        targetHemi = 0.14;
        targetAmbient = 0.05;
        targetWindowFill = 0.07;
        targetWindowEmissive = 0.08;
        targetEnvIntensity = 0.16;
        _bgTarget.copy(_bgWarmBoth);
      } else if (lampu1On) {
        targetHemi = 0.08;
        targetAmbient = 0.03;
        targetWindowFill = 0.05;
        targetWindowEmissive = 0.06;
        targetEnvIntensity = 0.1;
        _bgTarget.copy(_bgWarmCeilingOnly);
      } else if (lampu2On) {
        targetHemi = 0.03;
        targetAmbient = 0.01;
        targetWindowFill = 0.025;
        targetWindowEmissive = 0.04;
        targetEnvIntensity = 0.04;
        _bgTarget.copy(_bgDimDeskOnly);
      }

      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        targetEnvIntensity,
        9.5,
        delta
      );

      roomHandles.hemiLight.intensity = THREE.MathUtils.damp(
        roomHandles.hemiLight.intensity,
        targetHemi,
        9.5,
        delta
      );
      roomHandles.ambientLight.intensity = THREE.MathUtils.damp(
        roomHandles.ambientLight.intensity,
        targetAmbient,
        9.5,
        delta
      );
      roomHandles.windowFillLight.intensity = THREE.MathUtils.damp(
        roomHandles.windowFillLight.intensity,
        targetWindowFill,
        9.5,
        delta
      );
      roomHandles.windowGlassMat.emissiveIntensity = THREE.MathUtils.damp(
        roomHandles.windowGlassMat.emissiveIntensity,
        targetWindowEmissive,
        9.5,
        delta
      );
      _bgCurrent.lerp(_bgTarget, 1 - Math.exp(-9.0 * delta));

      // 4. AC Louver Swing, Cyan LED & Airflow Mist Particles
      acPowerSmooth = THREE.MathUtils.damp(
        acPowerSmooth,
        acOn ? 1 : 0,
        10.0,
        delta
      );
      roomHandles.acLedMat.emissiveIntensity = acPowerSmooth * 2.4;

      const swingAngle =
        acPowerSmooth > 0.02
          ? (-0.42 - Math.sin(elapsed * 1.45) * 0.26) * acPowerSmooth
          : 0;
      roomHandles.acFlapPivot.rotation.z = swingAngle;

      roomHandles.acAirMaterial.opacity = acPowerSmooth * 0.42;
      if (acPowerSmooth > 0.02) {
        const posAttr = roomHandles.acAirPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const particles = roomHandles.acParticles;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.progress = (p.progress + delta * p.speed) % 1;
          const t = p.progress;

          // Mist streams diagonally out (+X) and down (-Y) from AC outlet
          arr[i * 3] = 0.26 + t * 1.75;
          arr[i * 3 + 1] =
            -0.14 - t * 1.35 + Math.sin(elapsed * 2.2 + i) * 0.05 * t;
          arr[i * 3 + 2] = p.offsetZ * (0.72 + t * 0.65);
        }
        posAttr.needsUpdate = true;
      }

      // 4b. Desktop Computer Power ("NUGI" Display Illumination, Keyboard & Tower LED)
      komputerPowerSmooth = THREE.MathUtils.damp(
        komputerPowerSmooth,
        komputerOn ? 1 : 0,
        13.0,
        delta
      );
      roomHandles.komputerScreenMat.emissiveIntensity =
        komputerPowerSmooth * 1.25;
      roomHandles.komputerScreenMat.color.lerpColors(
        _screenOffColor,
        _screenOnColor,
        komputerPowerSmooth
      );
      roomHandles.komputerScreenLight.intensity = komputerPowerSmooth * 0.65;
      roomHandles.komputerLedMat.emissiveIntensity = komputerPowerSmooth * 2.4;
      roomHandles.komputerKeyGlowMat.emissiveIntensity =
        komputerPowerSmooth * 0.9;

      // 5. Smooth Camera Preset Transitions
      if (cameraTransitionRef.current.active) {
        _camTargetPos.copy(cameraTransitionRef.current.pos);
        _camTargetLook.copy(cameraTransitionRef.current.target);
        const factor = 1 - Math.exp(-9.5 * delta);
        camera.position.lerp(_camTargetPos, factor);
        controls.target.lerp(_camTargetLook, factor);

        if (
          camera.position.distanceTo(_camTargetPos) < 0.02 &&
          controls.target.distanceTo(_camTargetLook) < 0.02
        ) {
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      controls.dispose();
      roomHandles.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleSelectPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    const preset = CAMERA_PRESETS[presetId];
    cameraTransitionRef.current = {
      active: true,
      pos: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target),
    };
  };

  const handleVoiceAction = (action: VoiceCommandAction) => {
    if (action.type === 'lampu1') {
      onToggleDevice('lampu1', action.power);
    } else if (action.type === 'lampu2') {
      onToggleDevice('lampu2', action.power);
    } else if (action.type === 'all_lamps') {
      onToggleDevice('lampu1', action.power);
      onToggleDevice('lampu2', action.power);
    } else if (action.type === 'ac') {
      onToggleDevice('ac', action.power);
    } else if (action.type === 'ac_temp') {
      onSetAcTemp(action.temp);
      if (ac.status !== 'ON') {
        onToggleDevice('ac', 'ON');
      }
    } else if (action.type === 'ac_temp_delta') {
      onSetAcTemp(ac.targetTemp + action.delta);
      if (ac.status !== 'ON') {
        onToggleDevice('ac', 'ON');
      }
    } else if (action.type === 'komputer') {
      onToggleDevice('komputer', action.power);
    } else if (action.type === 'camera') {
      handleSelectPreset(action.preset);
    }
  };

  const {
    isSupported: isVoiceSupported,
    isListening,
    interimTranscript,
    lastTranscript,
    feedbackMessage,
    errorMessage: voiceError,
    ttsEnabled,
    setTtsEnabled,
    lastTriggeredType,
    toggleListening,
    executeTranscript,
  } = useVoiceControl(handleVoiceAction);

  const lampu1On = lampu1.status === 'ON';
  const lampu2On = lampu2.status === 'ON';
  const acOn = ac.status === 'ON';
  const komputerOn = komputer.status === 'ON';
  const allDark = !lampu1On && !lampu2On;
  const showVoiceStatusBar =
    isListening || showVoiceHelp || Boolean(feedbackMessage) || Boolean(voiceError);

  return (
    <div className="relative h-[calc(100vh-118px)] min-h-[540px] w-full overflow-hidden bg-[#070606]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="h-full w-full"
        aria-label="Viewport 3D Panel Smart Home Kamar Nugi"
      />

      {/* Fallback when WebGL unavailable or lost */}
      {(webglUnavailable || contextLost) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#2B1B14] p-6 text-center text-[#FAF3E8]">
          <p className="font-display text-base font-semibold">
            {contextLost
              ? 'Konteks WebGL 3D sedang dipulihkan...'
              : 'WebGL tidak tersedia di peramban ini.'}
          </p>
          <p className="mt-1 text-xs text-[#DFCBB5]">
            Anda tetap dapat mengendalikan perangkat melalui tab Panel Kontrol.
          </p>
        </div>
      )}

      {/* Minimal Top-Left Scene Title & Guidance */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1">
        <div className="rounded-xl border border-[#5D3A29] bg-[#2B1B14]/90 px-3.5 py-2 text-[#FAF3E8]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-display font-semibold">
              Panel Smart Home Kamar Nugi
            </span>
            <span className="text-[#9C7D6B]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#DFCBB5]">
              {allDark
                ? 'Suasana Gelap (Lampu Mati)'
                : lampu1On && lampu2On
                  ? 'Semua Lampu Menyala'
                  : lampu1On
                    ? 'Lampu Ruangan Menyala'
                    : 'Lampu Belajar Menyala'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#C8AD90]">
            Seret untuk memutar · Gulir untuk zoom · Klik lampu, AC, atau komputer langsung pada model 3D
          </p>
          <p className="mt-1 border-t border-[#4A2C1D] pt-1 text-[11px] text-[#DFCBB5]">
            Dibuat oleh :{' '}
            <span className="font-semibold text-[#FAF3E8]">
              Muh. Anugrah Nasir (TNU XV)
            </span>{' '}
            · Dosen Pembimbing :{' '}
            <span className="font-semibold text-[#FAF3E8]">
              UCOK, S.KOM., M.T.
            </span>
          </p>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-20 w-[min(1120px,96vw)] -translate-x-1/2">
        <div className="flex flex-col items-center">
          {/* Live Voice Transcript / Guide Bar */}
          {!dockCollapsed && showVoiceStatusBar && (
            <div className="pointer-events-auto mb-2 w-full rounded-xl border border-[#5D3A29] bg-[#2B1B14]/95 px-4 py-2.5 text-xs text-[#FAF3E8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#E6B17A]">
                    {isListening ? 'Mendengarkan' : 'Kontrol Suara'}
                  </span>
                  <span className="text-[#9C7D6B]" aria-hidden="true">
                    ·
                  </span>
                  {voiceError ? (
                    <span className="text-[#FCA5A5]">{voiceError}</span>
                  ) : interimTranscript ? (
                    <span className="italic text-[#FAF3E8]">
                      &ldquo;{interimTranscript}&rdquo;
                    </span>
                  ) : feedbackMessage ? (
                    <span className="text-[#EFE2D1]">
                      {lastTranscript ? `"${lastTranscript}" → ` : ''}
                      {feedbackMessage}
                    </span>
                  ) : (
                    <span className="text-[#C8AD90]">
                      Ucapkan perintah langsung, misalnya &ldquo;Nyalakan komputer&rdquo; atau &ldquo;Nyalakan lampu belajar&rdquo;
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTtsEnabled((prev) => !prev)}
                    aria-label={
                      ttsEnabled
                        ? 'Matikan balasan suara'
                        : 'Aktifkan balasan suara'
                    }
                    title={
                      ttsEnabled
                        ? 'Balasan suara aktif'
                        : 'Balasan suara nonaktif'
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#5D3A29] bg-[#3E2723] px-2 text-[11px] text-[#DFCBB5] hover:bg-[#4A2C1D]"
                  >
                    {ttsEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#E6B17A]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#9C7D6B]" aria-hidden="true" />
                    )}
                    Suara
                  </button>

                  {showVoiceHelp && (
                    <button
                      type="button"
                      onClick={() => setShowVoiceHelp(false)}
                      aria-label="Tutup panduan suara"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#5D3A29] bg-[#3E2723] text-[#C8AD90] hover:text-[#FAF3E8]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {(showVoiceHelp || !isVoiceSupported || Boolean(voiceError)) && (
                <div className="mt-2.5 flex flex-col gap-2 border-t border-[#4A2C1D] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      'Nyalakan lampu ruangan',
                      'Nyalakan lampu belajar',
                      'Nyalakan komputer',
                      'Matikan komputer',
                      'Matikan semua lampu',
                      'Nyalakan AC',
                      'Atur AC 19',
                      'Kamera meja',
                    ].map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => executeTranscript(phrase)}
                        className="rounded-lg border border-[#5D3A29] bg-[#3E2723] px-2.5 py-1 text-[11px] text-[#EFE2D1] transition-colors hover:bg-[#4A2C1D]"
                      >
                        &ldquo;{phrase}&rdquo;
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!manualVoiceText.trim()) return;
                      executeTranscript(manualVoiceText);
                      setManualVoiceText('');
                    }}
                    className="flex shrink-0 items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={manualVoiceText}
                      onChange={(e) => setManualVoiceText(e.target.value)}
                      placeholder="Uji teks perintah..."
                      aria-label="Uji teks perintah suara"
                      className="h-7 w-40 rounded-lg border border-[#5D3A29] bg-[#1D130E] px-2.5 text-[11px] text-[#FAF3E8] placeholder:text-[#9C7D6B] focus:border-[#E6B17A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Jalankan perintah teks"
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#8C4A27] px-2.5 text-[11px] font-semibold text-[#FAF3E8] hover:bg-[#A0562E]"
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-[#5D3A29] bg-[#2B1B14]/95 px-3.5 py-1.5 text-[11px] font-medium text-[#EFE2D1] transition-colors hover:bg-[#3E2723]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Tampilkan Kontrol 3D (H)
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Sembunyikan Kontrol (H)
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#5D3A29] bg-[#2B1B14]/95 px-4 py-3 text-[#FAF3E8] shadow-lg">
              {/* Live Temperature + Broker Indicator */}
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#5D3A29] bg-[#3E2723] text-[#E6B17A]">
                  <Thermometer className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums">
                    {temperature.value !== null
                      ? `${temperature.value.toFixed(1)} °C`
                      : '-- °C'}
                  </div>
                  <div className="text-[11px] text-[#C8AD90]">
                    {connectionStatus === 'connected'
                      ? 'MQTT Terhubung'
                      : 'Mode Pratinjau'}
                  </div>
                </div>
              </div>

              {/* Device Quick Toggles + Voice Control */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onToggleDevice('lampu1', lampu1On ? 'OFF' : 'ON')
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    lampu1On
                      ? 'border-[#D9B675] bg-[#8C4A27] text-[#FAF3E8]'
                      : 'border-[#5D3A29] bg-[#3E2723] text-[#DFCBB5] hover:bg-[#4A2C1D]'
                  } ${
                    lastTriggeredType === 'lampu1' ||
                    lastTriggeredType === 'all_lamps'
                      ? 'ring-2 ring-[#FDE68A] scale-[1.03]'
                      : ''
                  }`}
                >
                  <LampCeiling className="h-3.5 w-3.5" aria-hidden="true" />
                  Ruangan: {lampu1On ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onToggleDevice('lampu2', lampu2On ? 'OFF' : 'ON')
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    lampu2On
                      ? 'border-[#D9B675] bg-[#8C4A27] text-[#FAF3E8]'
                      : 'border-[#5D3A29] bg-[#3E2723] text-[#DFCBB5] hover:bg-[#4A2C1D]'
                  } ${
                    lastTriggeredType === 'lampu2' ||
                    lastTriggeredType === 'all_lamps'
                      ? 'ring-2 ring-[#FDE68A] scale-[1.03]'
                      : ''
                  }`}
                >
                  <LampDesk className="h-3.5 w-3.5" aria-hidden="true" />
                  Belajar: {lampu2On ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDevice('ac', acOn ? 'OFF' : 'ON')}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    acOn
                      ? 'border-[#38BDF8] bg-[#0369A1] text-[#FAF3E8]'
                      : 'border-[#5D3A29] bg-[#3E2723] text-[#DFCBB5] hover:bg-[#4A2C1D]'
                  } ${
                    lastTriggeredType === 'ac' ||
                    lastTriggeredType === 'ac_temp' ||
                    lastTriggeredType === 'ac_temp_delta'
                      ? 'ring-2 ring-[#7DD3FC] scale-[1.03]'
                      : ''
                  }`}
                >
                  <AirVent className="h-3.5 w-3.5" aria-hidden="true" />
                  AC: {acOn ? `ON (${ac.targetTemp}°C)` : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onToggleDevice('komputer', komputerOn ? 'OFF' : 'ON')
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    komputerOn
                      ? 'border-[#38BDF8] bg-[#0E7490] text-[#FAF3E8]'
                      : 'border-[#5D3A29] bg-[#3E2723] text-[#DFCBB5] hover:bg-[#4A2C1D]'
                  } ${
                    lastTriggeredType === 'komputer'
                      ? 'ring-2 ring-[#7DD3FC] scale-[1.03]'
                      : ''
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  Komputer: {komputerOn ? 'ON (NUGI)' : 'OFF'}
                </button>

                {/* Voice Control Trigger + Guide Button */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-pressed={isListening}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isListening
                        ? 'border-[#FCA5A5] bg-[#B91C1C] text-[#FAF3E8] hover:bg-[#991B1B]'
                        : 'border-[#D9B675] bg-[#4A2C1D] text-[#FAF3E8] hover:bg-[#5D3A29]'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Stop Suara
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 text-[#E6B17A]" aria-hidden="true" />
                        Kontrol Suara
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowVoiceHelp((prev) => !prev)}
                    aria-label="Panduan perintah suara"
                    title="Lihat daftar perintah suara"
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                      showVoiceHelp
                        ? 'border-[#D9B675] bg-[#8C4A27] text-[#FAF3E8]'
                        : 'border-[#5D3A29] bg-[#3E2723] text-[#C8AD90] hover:bg-[#4A2C1D] hover:text-[#FAF3E8]'
                    }`}
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Camera Presets */}
              <div className="flex items-center gap-1 rounded-xl border border-[#5D3A29] bg-[#1D130E] p-1">
                <Camera className="mx-1.5 h-3.5 w-3.5 text-[#C8AD90]" aria-hidden="true" />
                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map(
                  (presetId) => (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => handleSelectPreset(presetId)}
                      className={`min-h-[32px] whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        activePreset === presetId
                          ? 'bg-[#8C4A27] text-[#FAF3E8]'
                          : 'text-[#C8AD90] hover:text-[#FAF3E8]'
                      }`}
                    >
                      {CAMERA_PRESETS[presetId].label}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
