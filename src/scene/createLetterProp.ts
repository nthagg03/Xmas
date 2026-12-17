import * as THREE from 'three';

export interface LetterProp {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  setHovered: (hovered: boolean) => void;
  triggerClickPulse: () => void;
  update: (elapsed: number, delta: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function createLetterProp(): LetterProp {
  const group = new THREE.Group();
  group.name = 'ChristmasLetterProp';

  // Position in the front-right snowy clearing beside the gift boxes, completely clear of the bottom HUD
  const basePos = new THREE.Vector3(1.25, 0.26, 1.48);
  const baseRot = new THREE.Euler(-0.32, -0.38, 0.04);
  group.position.copy(basePos);
  group.rotation.copy(baseRot);

  const meshes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Envelope main body (warm cream parchment)
  const bodyGeo = new THREE.BoxGeometry(0.56, 0.36, 0.028);
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xf7ecd6,
    roughness: 0.72,
    metalness: 0.04,
    emissive: new THREE.Color(0x5a4322),
    emissiveIntensity: 0.16,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, paperMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);
  meshes.push(bodyMesh);
  geometries.push(bodyGeo);
  materials.push(paperMat);

  // Subtle golden trim frame around the front edge
  const trimGeo = new THREE.BoxGeometry(0.585, 0.385, 0.014);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b963,
    roughness: 0.32,
    metalness: 0.78,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.45,
  });
  const trimMesh = new THREE.Mesh(trimGeo, goldMat);
  trimMesh.position.z = -0.002;
  group.add(trimMesh);
  meshes.push(trimMesh);
  geometries.push(trimGeo);
  materials.push(goldMat);

  // Triangular folded top flap on the front face
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.275, 0.175);
  flapShape.lineTo(0.275, 0.175);
  flapShape.lineTo(0, -0.02);
  flapShape.closePath();

  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.008,
    bevelEnabled: false,
  });
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xf2e3c5,
    roughness: 0.7,
    metalness: 0.04,
    emissive: new THREE.Color(0x5a4322),
    emissiveIntensity: 0.14,
  });
  const flapMesh = new THREE.Mesh(flapGeo, flapMat);
  flapMesh.position.z = 0.015;
  flapMesh.castShadow = true;
  group.add(flapMesh);
  meshes.push(flapMesh);
  geometries.push(flapGeo);
  materials.push(flapMat);

  // Crimson wax seal at the flap tip
  const sealGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.016, 20);
  sealGeo.rotateX(Math.PI / 2);
  const sealMat = new THREE.MeshStandardMaterial({
    color: 0xb81d2a,
    roughness: 0.34,
    metalness: 0.12,
    emissive: new THREE.Color(0x8a101b),
    emissiveIntensity: 0.32,
  });
  const sealMesh = new THREE.Mesh(sealGeo, sealMat);
  sealMesh.position.set(0, -0.015, 0.028);
  group.add(sealMesh);
  meshes.push(sealMesh);
  geometries.push(sealGeo);
  materials.push(sealMat);

  // Tiny embossed gold star on the wax seal
  const starGeo = new THREE.OctahedronGeometry(0.022, 0);
  const starMesh = new THREE.Mesh(starGeo, goldMat);
  starMesh.scale.set(1, 1, 0.35);
  starMesh.position.set(0, -0.015, 0.038);
  group.add(starMesh);
  meshes.push(starMesh);
  geometries.push(starGeo);

  // Warm soft glow light right above the letter so it invites a click
  const letterGlow = new THREE.PointLight(0xffd485, 0.9, 2.2, 1.8);
  letterGlow.position.set(0, 0.25, 0.25);
  group.add(letterGlow);

  let isHovered = false;
  let clickPulse = 0;

  const setHovered = (hovered: boolean) => {
    isHovered = hovered;
  };

  const triggerClickPulse = () => {
    clickPulse = 1.0;
  };

  const update = (elapsed: number, delta: number, reducedMotion: boolean) => {
    const dt = Math.min(delta, 0.05);

    if (clickPulse > 0) {
      clickPulse = Math.max(0, clickPulse - dt * 2.8);
    }

    const bob = reducedMotion ? 0 : Math.sin(elapsed * 2.1) * 0.028;
    const hoverLift = isHovered ? 0.12 : 0;
    const pulseLift = Math.sin(clickPulse * Math.PI) * 0.14;
    const targetY = basePos.y + bob + hoverLift + pulseLift;

    group.position.y = THREE.MathUtils.lerp(
      group.position.y,
      targetY,
      Math.min(1, dt * 8),
    );

    const targetScale = isHovered ? 1.12 : 1.0 + Math.sin(clickPulse * Math.PI) * 0.12;
    const nextScale = THREE.MathUtils.lerp(
      group.scale.x,
      targetScale,
      Math.min(1, dt * 9),
    );
    group.scale.setScalar(nextScale);

    // Subtle shimmer on the gold trim & warm glow
    const shimmer = reducedMotion
      ? 0.5
      : 0.42 + 0.22 * Math.sin(elapsed * 2.8);
    goldMat.emissiveIntensity = isHovered ? 0.95 : shimmer;
    letterGlow.intensity = isHovered ? 1.55 : 0.75 + shimmer * 0.45;
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    group,
    meshes,
    setHovered,
    triggerClickPulse,
    update,
    dispose,
  };
}
