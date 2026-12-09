import * as THREE from 'three';
import type { DeviceKey } from '../types/smartHome';
import {
  createAcrylicSignTexture,
  createAirMistTexture,
  createComputerScreenTexture,
  createContactShadowTexture,
  createOakWoodTexture,
  createPlasterWallTexture,
} from './textures';

export interface AirflowParticle {
  progress: number;
  speed: number;
  offsetZ: number;
  spreadY: number;
}

export interface RoomTwinSceneHandles {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  hemiLight: THREE.HemisphereLight;
  ambientLight: THREE.AmbientLight;
  windowFillLight: THREE.DirectionalLight;
  lampu1Spot: THREE.SpotLight;
  lampu1Bounce: THREE.PointLight;
  lampu1BulbMat: THREE.MeshStandardMaterial;
  lampu1ShadeGroup: THREE.Group;
  lampu2Spot: THREE.SpotLight;
  lampu2BulbMat: THREE.MeshStandardMaterial;
  lampu2ConeMat: THREE.MeshBasicMaterial;
  lampu2Group: THREE.Group;
  acFlapPivot: THREE.Group;
  acLedMat: THREE.MeshStandardMaterial;
  acAirPoints: THREE.Points;
  acAirMaterial: THREE.PointsMaterial;
  acParticles: AirflowParticle[];
  komputerScreenMat: THREE.MeshStandardMaterial;
  komputerScreenLight: THREE.PointLight;
  komputerLedMat: THREE.MeshStandardMaterial;
  komputerKeyGlowMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function tagClickable(obj: THREE.Object3D, deviceKey: DeviceKey, list: THREE.Object3D[]) {
  obj.traverse((child) => {
    child.userData.deviceKey = deviceKey;
  });
  list.push(obj);
}

export function buildMinimalistRoomScene(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): RoomTwinSceneHandles {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Procedural Textures
  const plankTex = track(createOakWoodTexture('plank', maxAnisotropy));
  const oakTex = track(createOakWoodTexture('furniture', maxAnisotropy));
  const plasterTex = track(createPlasterWallTexture(maxAnisotropy));
  const mistTex = track(createAirMistTexture());
  const shadowTex = track(createContactShadowTexture());
  const computerScreenTex = track(createComputerScreenTexture(maxAnisotropy));
  const acrylicSignTex = track(createAcrylicSignTexture(maxAnisotropy));

  const wallPhotoTex = track(
    new THREE.TextureLoader().load(
      '/assets/aistudio/WhatsApp_Image_2026-10-20_at_09.52.29_70c8281e.jpeg'
    )
  );
  wallPhotoTex.colorSpace = THREE.SRGBColorSpace;
  wallPhotoTex.anisotropy = maxAnisotropy;

  // Shared Calibrated Materials
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex,
      color: 0xe6dfd5,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.18,
    })
  );

  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9d1c7,
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.16,
    })
  );

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: plankTex,
      color: 0xd8c3aa,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.1,
    })
  );

  const oakMat = track(
    new THREE.MeshStandardMaterial({
      map: oakTex,
      color: 0xb08b65,
      roughness: 0.65,
      metalness: 0.03,
      envMapIntensity: 0.1,
    })
  );

  const matteCreamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdcd4c6,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.12,
    })
  );

  const metalBrushedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2c7ce,
      roughness: 0.28,
      metalness: 0.82,
      envMapIntensity: 0.55,
    })
  );

  const darkAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d2926,
      roughness: 0.5,
      metalness: 0.2,
      envMapIntensity: 0.25,
    })
  );

  // 0. Grounding Contact Shadow beneath isometric room slab
  const contactShadowGeo = track(new THREE.PlaneGeometry(6.8, 6.8));
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -0.19;
  root.add(contactShadow);

  // 1. Cutaway Room Plinth & Oak Plank Floor
  const plinthGeo = track(new THREE.BoxGeometry(4.32, 0.18, 4.32));
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(-0.08, -0.09, -0.08);
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  const floorGeo = track(new THREE.BoxGeometry(4.0, 0.04, 4.0));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0.0, 0.02, 0.0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Oak baseboards along back and left walls
  const baseboardBackGeo = track(new THREE.BoxGeometry(4.0, 0.12, 0.04));
  const baseboardBack = new THREE.Mesh(baseboardBackGeo, oakMat);
  baseboardBack.position.set(0.0, 0.1, -1.98);
  baseboardBack.receiveShadow = true;
  root.add(baseboardBack);

  const baseboardLeftGeo = track(new THREE.BoxGeometry(0.04, 0.12, 4.0));
  const baseboardLeft = new THREE.Mesh(baseboardLeftGeo, oakMat);
  baseboardLeft.position.set(-1.98, 0.1, 0.0);
  baseboardLeft.receiveShadow = true;
  root.add(baseboardLeft);

  // 2. Back Wall (z = -2.08, thickness = 0.16, height = 3.1)
  const backWallGeo = track(new THREE.BoxGeometry(4.32, 3.1, 0.16));
  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(-0.08, 1.55, -2.08);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  // 2b. Framed Photo above the Computer + "TNU XV" Acrylic Wall Plaque
  const wallPhotoGroup = new THREE.Group();
  wallPhotoGroup.position.set(-0.78, 1.74, -1.988);

  const photoOuterFrameGeo = track(new THREE.BoxGeometry(0.92, 0.7, 0.024));
  const photoOuterFrame = new THREE.Mesh(photoOuterFrameGeo, darkAccentMat);
  photoOuterFrame.castShadow = true;
  photoOuterFrame.receiveShadow = true;

  const photoMatBoardGeo = track(new THREE.BoxGeometry(0.85, 0.63, 0.018));
  const photoMatBoard = new THREE.Mesh(photoMatBoardGeo, matteCreamMat);
  photoMatBoard.position.z = 0.005;

  const photoPrintGeo = track(new THREE.PlaneGeometry(0.79, 0.592));
  const photoPrintMat = track(
    new THREE.MeshStandardMaterial({
      map: wallPhotoTex,
      roughness: 0.45,
      metalness: 0.02,
      envMapIntensity: 0.14,
    })
  );
  const photoPrint = new THREE.Mesh(photoPrintGeo, photoPrintMat);
  photoPrint.position.z = 0.015;

  wallPhotoGroup.add(photoOuterFrame, photoMatBoard, photoPrint);
  root.add(wallPhotoGroup);

  // Clear Standoff Acrylic Plaque ("TNU XV") beside the wall photo
  const acrylicGroup = new THREE.Group();
  acrylicGroup.position.set(0.14, 1.74, -1.976);

  const acrylicSlabGeo = track(new THREE.BoxGeometry(0.66, 0.31, 0.014));
  const acrylicSlabMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 0.45,
    })
  );
  const acrylicSlab = new THREE.Mesh(acrylicSlabGeo, acrylicSlabMat);
  acrylicSlab.castShadow = true;

  const acrylicEngraveGeo = track(new THREE.PlaneGeometry(0.65, 0.3));
  const acrylicEngraveMat = track(
    new THREE.MeshStandardMaterial({
      map: acrylicSignTex,
      emissiveMap: acrylicSignTex,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.48,
      transparent: true,
      roughness: 0.14,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  const acrylicEngrave = new THREE.Mesh(acrylicEngraveGeo, acrylicEngraveMat);
  acrylicEngrave.position.z = 0.008;

  const standoffGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.028, 14));
  [
    [-0.295, 0.12],
    [0.295, 0.12],
    [-0.295, -0.12],
    [0.295, -0.12],
  ].forEach(([sx, sy]) => {
    const bolt = new THREE.Mesh(standoffGeo, metalBrushedMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(sx, sy, -0.01);
    acrylicGroup.add(bolt);
  });

  acrylicGroup.add(acrylicSlab, acrylicEngrave);
  root.add(acrylicGroup);

  // 3. Left Wall (x = -2.08) with real Window Cutout
  // Window opening spans z ∈ [-0.35, 1.05], y ∈ [0.85, 2.25]
  const leftWallBottomGeo = track(new THREE.BoxGeometry(0.16, 0.85, 4.16));
  const leftWallBottom = new THREE.Mesh(leftWallBottomGeo, wallMat);
  leftWallBottom.position.set(-2.08, 0.425, 0.08);
  leftWallBottom.castShadow = true;
  leftWallBottom.receiveShadow = true;
  root.add(leftWallBottom);

  const leftWallTopGeo = track(new THREE.BoxGeometry(0.16, 0.85, 4.16));
  const leftWallTop = new THREE.Mesh(leftWallTopGeo, wallMat);
  leftWallTop.position.set(-2.08, 2.675, 0.08);
  leftWallTop.castShadow = true;
  leftWallTop.receiveShadow = true;
  root.add(leftWallTop);

  // Back pier of left wall (z ∈ [-2.0, -0.35] => length 1.65)
  const leftWallBackPierGeo = track(new THREE.BoxGeometry(0.16, 1.4, 1.65));
  const leftWallBackPier = new THREE.Mesh(leftWallBackPierGeo, wallMat);
  leftWallBackPier.position.set(-2.08, 1.55, -1.175);
  leftWallBackPier.castShadow = true;
  leftWallBackPier.receiveShadow = true;
  root.add(leftWallBackPier);

  // Front pier of left wall (z ∈ [1.05, 2.16] => length 1.11)
  const leftWallFrontPierGeo = track(new THREE.BoxGeometry(0.16, 1.4, 1.11));
  const leftWallFrontPier = new THREE.Mesh(leftWallFrontPierGeo, wallMat);
  leftWallFrontPier.position.set(-2.08, 1.55, 1.605);
  leftWallFrontPier.castShadow = true;
  leftWallFrontPier.receiveShadow = true;
  root.add(leftWallFrontPier);

  // Window Assembly Group
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-2.08, 1.55, 0.35);

  const windowGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4959,
      emissive: 0x1d2938,
      emissiveIntensity: 0.03,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    })
  );
  const windowGlassGeo = track(new THREE.PlaneGeometry(1.36, 1.36));
  const windowGlass = new THREE.Mesh(windowGlassGeo, windowGlassMat);
  windowGlass.rotation.y = Math.PI / 2;
  windowGroup.add(windowGlass);

  // Window frame rails & center mullion
  const frameVGeo = track(new THREE.BoxGeometry(0.1, 1.4, 0.05));
  const frameHGeo = track(new THREE.BoxGeometry(0.1, 0.05, 1.4));
  const sillGeo = track(new THREE.BoxGeometry(0.2, 0.035, 1.46));

  const frameLeft = new THREE.Mesh(frameVGeo, matteCreamMat);
  frameLeft.position.set(0, 0, -0.675);
  const frameRight = new THREE.Mesh(frameVGeo, matteCreamMat);
  frameRight.position.set(0, 0, 0.675);
  const frameCenter = new THREE.Mesh(frameVGeo, matteCreamMat);
  frameCenter.scale.set(0.65, 1, 0.7);
  const frameTop = new THREE.Mesh(frameHGeo, matteCreamMat);
  frameTop.position.set(0, 0.675, 0);
  const frameBottom = new THREE.Mesh(frameHGeo, matteCreamMat);
  frameBottom.position.set(0, -0.675, 0);
  const windowSill = new THREE.Mesh(sillGeo, matteCreamMat);
  windowSill.position.set(0.03, -0.695, 0);

  // Window handle
  const winHandleGeo = track(new THREE.BoxGeometry(0.03, 0.09, 0.02));
  const winHandle = new THREE.Mesh(winHandleGeo, metalBrushedMat);
  winHandle.position.set(0.05, -0.05, 0);

  // Semi-translucent cream roller blind (top 32%)
  const blindRollGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 1.32, 16));
  const blindRoll = new THREE.Mesh(blindRollGeo, matteCreamMat);
  blindRoll.rotation.x = Math.PI / 2;
  blindRoll.position.set(0.06, 0.63, 0);

  const blindSheetGeo = track(new THREE.BoxGeometry(0.012, 0.44, 1.3));
  const blindSheetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6dfd3,
      roughness: 0.85,
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 0.18,
    })
  );
  const blindSheet = new THREE.Mesh(blindSheetGeo, blindSheetMat);
  blindSheet.position.set(0.06, 0.42, 0);

  windowGroup.add(
    frameLeft,
    frameRight,
    frameCenter,
    frameTop,
    frameBottom,
    windowSill,
    winHandle,
    blindRoll,
    blindSheet
  );
  root.add(windowGroup);

  // 4. Wooden Door on Right Side of Back Wall
  const doorGroup = new THREE.Group();
  doorGroup.position.set(1.12, 0.04, -1.99);

  const doorFrameTopGeo = track(new THREE.BoxGeometry(0.96, 0.06, 0.07));
  const doorFrameSideGeo = track(new THREE.BoxGeometry(0.06, 2.15, 0.07));
  const doorPanelGeo = track(new THREE.BoxGeometry(0.84, 2.09, 0.04));

  const doorFrameL = new THREE.Mesh(doorFrameSideGeo, oakMat);
  doorFrameL.position.set(-0.45, 1.075, 0);
  const doorFrameR = new THREE.Mesh(doorFrameSideGeo, oakMat);
  doorFrameR.position.set(0.45, 1.075, 0);
  const doorFrameTop = new THREE.Mesh(doorFrameTopGeo, oakMat);
  doorFrameTop.position.set(0, 2.12, 0);
  const doorPanel = new THREE.Mesh(doorPanelGeo, oakMat);
  doorPanel.position.set(0, 1.045, -0.01);
  doorPanel.receiveShadow = true;
  doorPanel.castShadow = true;

  // Brushed steel lever handle
  const handlePlateGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16));
  const handlePlate = new THREE.Mesh(handlePlateGeo, metalBrushedMat);
  handlePlate.rotation.x = Math.PI / 2;
  handlePlate.position.set(-0.33, 1.0, 0.02);

  const handleLeverGeo = track(new THREE.BoxGeometry(0.11, 0.018, 0.02));
  const handleLever = new THREE.Mesh(handleLeverGeo, metalBrushedMat);
  handleLever.position.set(-0.285, 1.0, 0.045);

  doorGroup.add(doorFrameL, doorFrameR, doorFrameTop, doorPanel, handlePlate, handleLever);
  root.add(doorGroup);

  // 5. Minimalist Study Desk & Props
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.88, 0.04, -1.52);

  const deskTopGeo = track(new THREE.BoxGeometry(1.36, 0.045, 0.68));
  const deskTop = new THREE.Mesh(deskTopGeo, oakMat);
  deskTop.position.set(0, 0.72, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;

  const deskApronGeo = track(new THREE.BoxGeometry(1.24, 0.09, 0.58));
  const deskApron = new THREE.Mesh(deskApronGeo, oakMat);
  deskApron.position.set(0, 0.655, 0);
  deskApron.castShadow = true;
  deskApron.receiveShadow = true;

  const deskLegGeo = track(new THREE.BoxGeometry(0.048, 0.7, 0.048));
  const legOffsets = [
    [-0.62, -0.28],
    [0.62, -0.28],
    [-0.62, 0.28],
    [0.62, 0.28],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(deskLegGeo, oakMat);
    leg.position.set(lx, 0.35, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
  });

  // Notebook + Pen (shifted cleanly left-front to give room for desktop PC)
  const notebookGeo = track(new THREE.BoxGeometry(0.17, 0.014, 0.22));
  const notebook = new THREE.Mesh(notebookGeo, matteCreamMat);
  notebook.position.set(-0.37, 0.75, 0.14);
  notebook.rotation.y = 0.22;
  notebook.castShadow = true;

  const penOnBookGeo = track(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8));
  const penOnBook = new THREE.Mesh(penOnBookGeo, darkAccentMat);
  penOnBook.rotation.set(Math.PI / 2, 0, -0.4);
  penOnBook.position.set(-0.35, 0.761, 0.13);

  // Pen holder cup + 3 pens
  const cupGeo = track(new THREE.CylinderGeometry(0.042, 0.038, 0.095, 18));
  const cup = new THREE.Mesh(cupGeo, matteCreamMat);
  cup.position.set(-0.46, 0.79, -0.12);
  cup.castShadow = true;

  [
    { rotZ: 0.12, rotX: 0.05, offX: -0.01 },
    { rotZ: -0.14, rotX: -0.06, offX: 0.01 },
    { rotZ: 0.04, rotX: 0.12, offX: 0.0 },
  ].forEach((p) => {
    const pencil = new THREE.Mesh(penOnBookGeo, darkAccentMat);
    pencil.position.set(-0.46 + p.offX, 0.835, -0.12);
    pencil.rotation.set(p.rotX, 0, p.rotZ);
    deskGroup.add(pencil);
  });

  // 5b. Controllable Desktop Computer Setup ("NUGI" Display)
  const komputerGroup = new THREE.Group();
  komputerGroup.position.set(0.05, 0.7425, -0.13);
  komputerGroup.rotation.y = 0.24;

  // Monitor Base & Stand
  const monBaseGeo = track(new THREE.BoxGeometry(0.18, 0.012, 0.14));
  const monBase = new THREE.Mesh(monBaseGeo, metalBrushedMat);
  monBase.position.set(0, 0.006, 0);
  monBase.castShadow = true;
  monBase.receiveShadow = true;

  const monNeckGeo = track(new THREE.BoxGeometry(0.038, 0.15, 0.022));
  const monNeck = new THREE.Mesh(monNeckGeo, metalBrushedMat);
  monNeck.position.set(0, 0.078, -0.032);
  monNeck.rotation.x = -0.08;
  monNeck.castShadow = true;

  // Monitor Chassis & Back Plate
  const monChassisGeo = track(new THREE.BoxGeometry(0.51, 0.32, 0.024));
  const monChassis = new THREE.Mesh(monChassisGeo, darkAccentMat);
  monChassis.position.set(0, 0.255, 0);
  monChassis.castShadow = true;
  monChassis.receiveShadow = true;

  const monBackPlateGeo = track(new THREE.BoxGeometry(0.49, 0.3, 0.006));
  const monBackPlate = new THREE.Mesh(monBackPlateGeo, metalBrushedMat);
  monBackPlate.position.set(0, 0.255, -0.013);

  // Monitor Screen displaying "NUGI" when powered ON
  const monScreenGeo = track(new THREE.PlaneGeometry(0.476, 0.286));
  const komputerScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: computerScreenTex,
      emissiveMap: computerScreenTex,
      color: 0x07090d,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.06,
      envMapIntensity: 0.25,
    })
  );
  const monScreen = new THREE.Mesh(monScreenGeo, komputerScreenMat);
  monScreen.position.set(0, 0.255, 0.013);

  // Soft monitor screen light illuminating keyboard & desk when dark
  const komputerScreenLight = new THREE.PointLight(0x9bd4ff, 0, 1.5, 2);
  komputerScreenLight.position.set(0, 0.24, 0.16);

  // Compact Desktop PC Tower on left side of monitor
  const pcTowerGeo = track(new THREE.BoxGeometry(0.098, 0.25, 0.21));
  const pcTower = new THREE.Mesh(pcTowerGeo, darkAccentMat);
  pcTower.position.set(-0.33, 0.125, -0.035);
  pcTower.castShadow = true;
  pcTower.receiveShadow = true;

  const pcSideTrimGeo = track(new THREE.BoxGeometry(0.006, 0.23, 0.19));
  const pcSideTrim = new THREE.Mesh(pcSideTrimGeo, metalBrushedMat);
  pcSideTrim.position.set(-0.28, 0.125, -0.035);

  const komputerLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0,
      roughness: 0.2,
    })
  );
  const pcPowerStripGeo = track(new THREE.BoxGeometry(0.008, 0.16, 0.008));
  const pcPowerStrip = new THREE.Mesh(pcPowerStripGeo, komputerLedMat);
  pcPowerStrip.position.set(-0.33, 0.135, 0.071);

  const monLedGeo = track(new THREE.BoxGeometry(0.018, 0.006, 0.004));
  const monLed = new THREE.Mesh(monLedGeo, komputerLedMat);
  monLed.position.set(0.21, 0.102, 0.013);

  // Mechanical Keyboard + Subtle Backlight + Mouse
  const keyboardGeo = track(new THREE.BoxGeometry(0.32, 0.012, 0.115));
  const keyboard = new THREE.Mesh(keyboardGeo, darkAccentMat);
  keyboard.position.set(0, 0.006, 0.185);
  keyboard.castShadow = true;
  keyboard.receiveShadow = true;

  const komputerKeyGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x38bdf8,
      emissiveIntensity: 0,
      roughness: 0.45,
    })
  );
  const keycapBlockGeo = track(new THREE.BoxGeometry(0.295, 0.006, 0.092));
  const keycapBlock = new THREE.Mesh(keycapBlockGeo, komputerKeyGlowMat);
  keycapBlock.position.set(0, 0.014, 0.185);

  const mouseGeo = track(new THREE.BoxGeometry(0.056, 0.022, 0.092));
  const mouse = new THREE.Mesh(mouseGeo, darkAccentMat);
  mouse.position.set(0.22, 0.011, 0.185);
  mouse.castShadow = true;

  const mouseWheelGeo = track(new THREE.BoxGeometry(0.008, 0.006, 0.02));
  const mouseWheel = new THREE.Mesh(mouseWheelGeo, komputerLedMat);
  mouseWheel.position.set(0.22, 0.022, 0.162);

  komputerGroup.add(
    monBase,
    monNeck,
    monChassis,
    monBackPlate,
    monScreen,
    komputerScreenLight,
    pcTower,
    pcSideTrim,
    pcPowerStrip,
    monLed,
    keyboard,
    keycapBlock,
    mouse,
    mouseWheel
  );
  tagClickable(komputerGroup, 'komputer', clickables);

  deskGroup.add(
    deskTop,
    deskApron,
    komputerGroup,
    notebook,
    penOnBook,
    cup
  );
  root.add(deskGroup);

  // Minimalist Oak Chair
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.62, 0.04, -0.92);
  chairGroup.rotation.y = -0.45;

  const seatGeo = track(new THREE.BoxGeometry(0.42, 0.032, 0.4));
  const seat = new THREE.Mesh(seatGeo, oakMat);
  seat.position.set(0, 0.43, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;

  const backrestGeo = track(new THREE.BoxGeometry(0.4, 0.34, 0.028));
  const backrest = new THREE.Mesh(backrestGeo, oakMat);
  backrest.position.set(0, 0.64, 0.18);
  backrest.rotation.x = 0.08;
  backrest.castShadow = true;

  const chairLegGeo = track(new THREE.CylinderGeometry(0.018, 0.014, 0.44, 12));
  [
    [-0.17, -0.16, 0.06, -0.06],
    [0.17, -0.16, -0.06, -0.06],
    [-0.17, 0.16, 0.06, 0.06],
    [0.17, 0.16, -0.06, 0.06],
  ].forEach(([cx, cz, rz, rx]) => {
    const cLeg = new THREE.Mesh(chairLegGeo, oakMat);
    cLeg.position.set(cx, 0.215, cz);
    cLeg.rotation.set(rx, 0, rz);
    cLeg.castShadow = true;
    chairGroup.add(cLeg);
  });

  chairGroup.add(seat, backrest);
  root.add(chairGroup);

  // 6. LAMPU 1 — Hanging Pendant Room Lamp (Top Back Corner)
  const lampu1Group = new THREE.Group();
  lampu1Group.position.set(-1.18, 2.86, -1.78);

  const cordGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 10));
  const cordMesh = new THREE.Mesh(cordGeo, darkAccentMat);
  cordMesh.position.y = -0.17;
  lampu1Group.add(cordMesh);

  const lampu1ShadeGroup = new THREE.Group();
  lampu1ShadeGroup.position.y = -0.34;

  // Bell/cone shade via LatheGeometry
  const shadeProfile = [
    new THREE.Vector2(0.025, 0.09),
    new THREE.Vector2(0.055, 0.08),
    new THREE.Vector2(0.088, 0.02),
    new THREE.Vector2(0.115, -0.08),
    new THREE.Vector2(0.105, -0.08),
    new THREE.Vector2(0.075, 0.02),
    new THREE.Vector2(0.022, 0.075),
  ];
  const lampu1ShadeGeo = track(new THREE.LatheGeometry(shadeProfile, 24));
  const lampu1Shade = new THREE.Mesh(lampu1ShadeGeo, matteCreamMat);
  lampu1Shade.castShadow = true;

  const lampu1BulbGeo = track(new THREE.SphereGeometry(0.042, 16, 16));
  const lampu1BulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffc878,
      emissiveIntensity: 0,
      roughness: 0.2,
    })
  );
  const lampu1Bulb = new THREE.Mesh(lampu1BulbGeo, lampu1BulbMat);
  lampu1Bulb.position.y = -0.045;

  // SpotLight aimed into center-right of the room
  const lampu1Spot = new THREE.SpotLight(
    0xffd79e,
    0,
    9.0,
    Math.PI / 3.1,
    0.85,
    2.0
  );
  lampu1Spot.position.set(0, -0.07, 0);
  lampu1Spot.target.position.set(0.55, -2.5, 0.85);
  if (!isSoftwareGl) {
    lampu1Spot.castShadow = true;
    lampu1Spot.shadow.mapSize.set(1024, 1024);
    lampu1Spot.shadow.bias = -0.0005;
    lampu1Spot.shadow.normalBias = 0.02;
  }

  // Soft bounce PointLight for back-wall halo just like reference photo
  const lampu1Bounce = new THREE.PointLight(0xffd79e, 0, 4.2, 2);
  lampu1Bounce.position.set(0.06, -0.14, 0.16);

  lampu1ShadeGroup.add(
    lampu1Shade,
    lampu1Bulb,
    lampu1Spot,
    lampu1Spot.target,
    lampu1Bounce
  );
  lampu1Group.add(lampu1ShadeGroup);
  tagClickable(lampu1Group, 'lampu1', clickables);
  root.add(lampu1Group);

  // 7. LAMPU 2 — Articulated Desk Study Lamp
  const lampu2Group = new THREE.Group();
  lampu2Group.position.set(-0.46, 0.783, -1.66);

  const deskLampBaseGeo = track(new THREE.CylinderGeometry(0.085, 0.095, 0.022, 24));
  const deskLampBase = new THREE.Mesh(deskLampBaseGeo, matteCreamMat);
  deskLampBase.position.y = 0.011;
  deskLampBase.castShadow = true;

  const armLowerGeo = track(new THREE.CylinderGeometry(0.011, 0.012, 0.24, 10));
  const armLower = new THREE.Mesh(armLowerGeo, oakMat);
  armLower.position.set(0.03, 0.125, -0.02);
  armLower.rotation.set(0.15, 0, -0.22);
  armLower.castShadow = true;

  const armUpperGeo = track(new THREE.CylinderGeometry(0.01, 0.011, 0.22, 10));
  const armUpper = new THREE.Mesh(armUpperGeo, oakMat);
  armUpper.position.set(-0.02, 0.31, 0.04);
  armUpper.rotation.set(-0.55, 0, 0.55);
  armUpper.castShadow = true;

  // Desk lamp shade tilted toward laptop/notebook
  const deskShadeProfile = [
    new THREE.Vector2(0.018, 0.06),
    new THREE.Vector2(0.042, 0.05),
    new THREE.Vector2(0.072, -0.045),
    new THREE.Vector2(0.064, -0.045),
    new THREE.Vector2(0.036, 0.045),
  ];
  const deskShadeGeo = track(new THREE.LatheGeometry(deskShadeProfile, 22));
  const deskShadePivot = new THREE.Group();
  deskShadePivot.position.set(-0.09, 0.37, 0.1);
  deskShadePivot.rotation.set(0.45, 0, 0.55);

  const deskShadeMesh = new THREE.Mesh(deskShadeGeo, matteCreamMat);
  deskShadeMesh.castShadow = true;

  const lampu2BulbGeo = track(new THREE.SphereGeometry(0.026, 14, 14));
  const lampu2BulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3db,
      emissive: 0xffcc80,
      emissiveIntensity: 0,
      roughness: 0.2,
    })
  );
  const lampu2Bulb = new THREE.Mesh(lampu2BulbGeo, lampu2BulbMat);
  lampu2Bulb.position.y = -0.02;

  // Subtle light cone mesh
  const coneGeo = track(new THREE.ConeGeometry(0.28, 0.42, 24, 1, true));
  const lampu2ConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd79b,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  const lampu2Cone = new THREE.Mesh(coneGeo, lampu2ConeMat);
  lampu2Cone.position.y = -0.24;

  // Focused SpotLight on desk surface
  const lampu2Spot = new THREE.SpotLight(
    0xffe0ad,
    0,
    4.5,
    Math.PI / 3.1,
    0.75,
    2.0
  );
  lampu2Spot.position.set(0, -0.03, 0);
  lampu2Spot.target.position.set(0, -0.65, 0);
  if (!isSoftwareGl) {
    lampu2Spot.castShadow = true;
    lampu2Spot.shadow.mapSize.set(1024, 1024);
    lampu2Spot.shadow.bias = -0.0004;
    lampu2Spot.shadow.normalBias = 0.015;
  }

  deskShadePivot.add(
    deskShadeMesh,
    lampu2Bulb,
    lampu2Cone,
    lampu2Spot,
    lampu2Spot.target
  );
  lampu2Group.add(deskLampBase, armLower, armUpper, deskShadePivot);
  tagClickable(lampu2Group, 'lampu2', clickables);
  root.add(lampu2Group);

  // 8. SPLIT AC UNIT (Mounted High on Left Wall near Back Corner)
  const acGroup = new THREE.Group();
  acGroup.position.set(-1.99, 2.48, -1.24);

  // Main sleek rounded-profile body
  const acBodyGeo = track(new THREE.BoxGeometry(0.22, 0.29, 1.04));
  const acBody = new THREE.Mesh(acBodyGeo, matteCreamMat);
  acBody.position.set(0.11, 0, 0);
  acBody.castShadow = true;
  acBody.receiveShadow = true;

  // Curved front bevel panel
  const acFrontGeo = track(new THREE.BoxGeometry(0.03, 0.23, 1.02));
  const acFront = new THREE.Mesh(acFrontGeo, matteCreamMat);
  acFront.position.set(0.225, 0.02, 0);
  acFront.castShadow = true;

  // Top intake grille slats
  const acGrilleGeo = track(new THREE.BoxGeometry(0.14, 0.012, 0.92));
  const acGrille = new THREE.Mesh(acGrilleGeo, darkAccentMat);
  acGrille.position.set(0.11, 0.148, 0);

  // Bottom dark vent recess
  const acRecessGeo = track(new THREE.BoxGeometry(0.06, 0.045, 0.94));
  const acRecess = new THREE.Mesh(acRecessGeo, darkAccentMat);
  acRecess.position.set(0.19, -0.115, 0);

  // Status LED indicator (glows cool cyan when AC ON)
  const acLedGeo = track(new THREE.BoxGeometry(0.012, 0.016, 0.045));
  const acLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0,
      roughness: 0.2,
    })
  );
  const acLed = new THREE.Mesh(acLedGeo, acLedMat);
  acLed.position.set(0.238, -0.04, 0.4);

  // Motorized swinging louver flap pivoted along bottom-front edge
  const acFlapPivot = new THREE.Group();
  acFlapPivot.position.set(0.215, -0.125, 0);
  const acFlapGeo = track(new THREE.BoxGeometry(0.014, 0.042, 0.92));
  const acFlap = new THREE.Mesh(acFlapGeo, matteCreamMat);
  acFlap.position.set(0, -0.012, 0);
  acFlapPivot.add(acFlap);

  // Cool Airflow Mist Particles
  const particleCount = 48;
  const acParticles: AirflowParticle[] = [];
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    acParticles.push({
      progress: i / particleCount,
      speed: 0.42 + (i % 5) * 0.06,
      offsetZ: ((i * 19) % 100) / 100 - 0.5,
      spreadY: ((i * 23) % 100) / 100 - 0.5,
    });
    positions[i * 3] = 0.24;
    positions[i * 3 + 1] = -0.15;
    positions[i * 3 + 2] = 0;
  }

  const acAirGeo = track(new THREE.BufferGeometry());
  acAirGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const acAirMaterial = track(
    new THREE.PointsMaterial({
      map: mistTex,
      color: 0xcbeeff,
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const acAirPoints = new THREE.Points(acAirGeo, acAirMaterial);
  acAirPoints.frustumCulled = false;

  acGroup.add(
    acBody,
    acFront,
    acGrille,
    acRecess,
    acLed,
    acFlapPivot,
    acAirPoints
  );
  tagClickable(acGroup, 'ac', clickables);
  root.add(acGroup);

  // 9. Calibrated Ultra-Low Ambient Lighting Rig (Truly Dark when lamps are OFF)
  const hemiLight = new THREE.HemisphereLight(0x4b5a6e, 0x14100d, 0.015);
  hemiLight.position.set(0, 6, 0);
  root.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0x161210, 0.005);
  root.add(ambientLight);

  // Faint night moonlight from window side
  const windowFillLight = new THREE.DirectionalLight(0x6e85a3, 0.02);
  windowFillLight.position.set(-5.5, 2.4, 0.8);
  root.add(windowFillLight);

  scene.add(root);

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    scene.remove(root);
  };

  return {
    root,
    clickables,
    hemiLight,
    ambientLight,
    windowFillLight,
    lampu1Spot,
    lampu1Bounce,
    lampu1BulbMat,
    lampu1ShadeGroup,
    lampu2Spot,
    lampu2BulbMat,
    lampu2ConeMat,
    lampu2Group,
    acFlapPivot,
    acLedMat,
    acAirPoints,
    acAirMaterial,
    acParticles,
    komputerScreenMat,
    komputerScreenLight,
    komputerLedMat,
    komputerKeyGlowMat,
    windowGlassMat,
    dispose,
  };
}
