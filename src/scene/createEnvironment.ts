import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { LightMode } from './loadTreeModel.ts';

export interface SceneEnvironment {
  setSnowEnabled: (enabled: boolean) => void;
  update: (
    elapsed: number,
    delta: number,
    lightMode: LightMode,
    reducedMotion: boolean,
  ) => void;
  dispose: () => void;
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.35, 'rgba(235, 245, 255, 0.85)');
    gradient.addColorStop(0.7, 'rgba(200, 225, 255, 0.25)');
    gradient.addColorStop(1, 'rgba(200, 225, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function getGroundHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= 3.4) return 0;
  const factor = Math.min(1, (dist - 3.4) / 11);
  return (
    (Math.sin(x * 0.28) * Math.cos(z * 0.28) * 0.42 +
      Math.sin(dist * 0.35) * 0.22 +
      Math.max(0, (dist - 10) * 0.06)) *
    factor
  );
}

/** Deterministic PRNG so the pine forest layout is balanced and repeatable */
function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createPineForest(scene: THREE.Scene): { dispose: () => void } {
  const rand = createSeededRandom(20261225);

  // Generate tree transforms in two natural rings around the snowy clearing
  interface TreeTransform {
    x: number;
    y: number;
    z: number;
    scaleY: number;
    scaleXZ: number;
    rotY: number;
    shade: number;
  }

  const trees: TreeTransform[] = [];
  const totalTrees = 165;

  for (let i = 0; i < totalTrees; i++) {
    // Distribute around 360° with organic jitter, strictly outside max camera orbit (radius >= 13.2)
    const baseAngle = (i / totalTrees) * Math.PI * 2;
    const angle = baseAngle + (rand() - 0.5) * 0.22;

    const isInner = i % 3 === 0;
    const radius = isInner
      ? 13.2 + rand() * 5.8
      : 18.5 + rand() * 12.5;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getGroundHeight(x, z) - 0.12;

    // Gradual height variation for a natural misty spruce treeline
    const distScale = 0.85 + ((radius - 13.2) / 18) * 0.75;
    const scaleY = (0.72 + rand() * 0.68) * distScale;
    const scaleXZ = scaleY * (0.72 + rand() * 0.22);

    trees.push({
      x,
      y,
      z,
      scaleY,
      scaleXZ,
      rotY: rand() * Math.PI * 2,
      shade: 0.72 + rand() * 0.48,
    });
  }

  const count = trees.length;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Sleek 4-tier winter spruce silhouette (only 5 instanced draw calls for all 165 trees)
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.16, 1.1, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x1b1514,
    roughness: 0.96,
    metalness: 0.0,
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

  const tier1Geo = new THREE.ConeGeometry(1.18, 2.1, 8);
  const tier2Geo = new THREE.ConeGeometry(0.96, 2.0, 8);
  const tier3Geo = new THREE.ConeGeometry(0.72, 1.85, 8);
  const tier4Geo = new THREE.ConeGeometry(0.45, 1.55, 8);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.02,
  });

  const tier1Mesh = new THREE.InstancedMesh(tier1Geo, foliageMat, count);
  const tier2Mesh = new THREE.InstancedMesh(tier2Geo, foliageMat, count);
  const tier3Mesh = new THREE.InstancedMesh(tier3Geo, foliageMat, count);
  const tier4Mesh = new THREE.InstancedMesh(tier4Geo, foliageMat, count);

  tier1Mesh.receiveShadow = true;
  tier2Mesh.receiveShadow = true;
  tier3Mesh.receiveShadow = true;
  tier4Mesh.receiveShadow = true;

  for (let i = 0; i < count; i++) {
    const t = trees[i];

    // Trunk
    dummy.position.set(t.x, t.y + 0.55 * t.scaleY, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    // 4 overlapping slender spruce tiers
    dummy.position.set(t.x, t.y + 1.55 * t.scaleY, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
    dummy.updateMatrix();
    tier1Mesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 2.55 * t.scaleY, t.z);
    dummy.rotation.set(0, t.rotY + 0.4, 0);
    dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
    dummy.updateMatrix();
    tier2Mesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 3.5 * t.scaleY, t.z);
    dummy.rotation.set(0, t.rotY + 0.8, 0);
    dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
    dummy.updateMatrix();
    tier3Mesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 4.35 * t.scaleY, t.z);
    dummy.rotation.set(0, t.rotY + 1.2, 0);
    dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
    dummy.updateMatrix();
    tier4Mesh.setMatrixAt(i, dummy.matrix);

    // Subtle deep pine-night color variation
    color.setRGB(0.055 * t.shade, 0.165 * t.shade, 0.155 * t.shade);
    tier1Mesh.setColorAt(i, color);
    tier2Mesh.setColorAt(i, color);
    tier3Mesh.setColorAt(i, color);
    tier4Mesh.setColorAt(i, color);
  }

  trunkMesh.instanceMatrix.needsUpdate = true;
  tier1Mesh.instanceMatrix.needsUpdate = true;
  tier2Mesh.instanceMatrix.needsUpdate = true;
  tier3Mesh.instanceMatrix.needsUpdate = true;
  tier4Mesh.instanceMatrix.needsUpdate = true;
  if (tier1Mesh.instanceColor) tier1Mesh.instanceColor.needsUpdate = true;
  if (tier2Mesh.instanceColor) tier2Mesh.instanceColor.needsUpdate = true;
  if (tier3Mesh.instanceColor) tier3Mesh.instanceColor.needsUpdate = true;
  if (tier4Mesh.instanceColor) tier4Mesh.instanceColor.needsUpdate = true;

  const forestGroup = new THREE.Group();
  forestGroup.name = 'PineForestBackdrop';
  forestGroup.add(trunkMesh, tier1Mesh, tier2Mesh, tier3Mesh, tier4Mesh);
  scene.add(forestGroup);

  return {
    dispose: () => {
      trunkGeo.dispose();
      trunkMat.dispose();
      tier1Geo.dispose();
      tier2Geo.dispose();
      tier3Geo.dispose();
      tier4Geo.dispose();
      foliageMat.dispose();
    },
  };
}

export function createEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  treeHeight = 4.6,
): SceneEnvironment {
  // Deep cozy winter night atmosphere with softer fog so the pine forest silhouette shines
  scene.background = new THREE.Color(0x040a17);
  scene.fog = new THREE.FogExp2(0x071326, 0.031);

  // Subtle Image-Based Lighting for metallic baubles & tinsel
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.42;
  pmremGenerator.dispose();

  // Gradient night sky dome with subtle starry horizon glow
  const skyGeo = new THREE.SphereGeometry(48, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x020510) },
      uMidColor: { value: new THREE.Color(0x08162e) },
      uHorizonColor: { value: new THREE.Color(0x13284a) },
      uBottomColor: { value: new THREE.Color(0x050c1a) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          vec3 lower = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(lower, uTopColor, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(uHorizonColor, uBottomColor, smoothstep(0.0, 0.35, -h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Rich twinkling starry night sky (1,400 colored & twinkling stars)
  const starCount = 1400;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const starRand = createSeededRandom(987654);
  const starPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xd8e8ff),
    new THREE.Color(0xfff1d6),
    new THREE.Color(0xbcd6ff),
  ];

  for (let i = 0; i < starCount; i++) {
    const theta = starRand() * Math.PI * 2;
    const phi = Math.acos(0.06 + starRand() * 0.94); // right down to the treeline
    const r = 34 + starRand() * 10;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = starPalette[Math.floor(starRand() * starPalette.length)];
    starColors[i * 3] = tint.r;
    starColors[i * 3 + 1] = tint.g;
    starColors[i * 3 + 2] = tint.b;

    const isBright = starRand() > 0.9;
    starSizes[i] = isBright ? 2.4 + starRand() * 2.2 : 0.9 + starRand() * 1.4;
    starPhases[i] = starRand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.62 + 0.38 * sin(uTime * 1.8 + aPhase);
        vColor = aColor;
        vAlpha = twinkle;
        gl_PointSize = aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha);
      }
    `,
  });
  const bgStars = new THREE.Points(starGeo, starMat);
  scene.add(bgStars);

  // Soft glowing winter moon framed cleanly in the upper-right starry sky
  const moonGeo = new THREE.SphereGeometry(1.15, 24, 24);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xeef4ff,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(11.5, 9.6, -32);
  scene.add(moonMesh);

  const flakeTexture = createSnowflakeTexture();
  const moonHaloMat = new THREE.SpriteMaterial({
    map: flakeTexture,
    color: 0xa8c8ff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.position.copy(moonMesh.position);
  moonHalo.scale.set(8.5, 8.5, 1);
  scene.add(moonHalo);

  // Snowy ground plane (flat near center so tree & gifts sit cleanly)
  const groundGeo = new THREE.CircleGeometry(36, 80);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getGroundHeight(x, z));
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x8da6c8,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Surrounding 360° snowy pine forest
  const pineForest = createPineForest(scene);

  // Lighting rig
  const hemiLight = new THREE.HemisphereLight(0x7ca8e6, 0x16233b, 0.75);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0xc8ddff, 1.28);
  moonLight.position.set(6.5, 10.5, -8.0);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 30;
  const shadowExtent = 6.0;
  moonLight.shadow.camera.left = -shadowExtent;
  moonLight.shadow.camera.right = shadowExtent;
  moonLight.shadow.camera.top = shadowExtent + 2;
  moonLight.shadow.camera.bottom = -shadowExtent;
  moonLight.shadow.bias = -0.0004;
  moonLight.shadow.radius = 3.5;
  scene.add(moonLight);

  // Subtle front fill so the hero tree and gifts remain vividly illuminated
  const frontFill = new THREE.DirectionalLight(0x9bc0f0, 0.65);
  frontFill.position.set(4.5, 6.0, 8.5);
  scene.add(frontFill);

  // Warm holiday lights radiating from star & tree core
  const starLight = new THREE.PointLight(0xffd27d, 3.4, 11, 1.5);
  starLight.position.set(0, treeHeight + 0.15, 0);
  scene.add(starLight);

  const coreLight = new THREE.PointLight(0xffa952, 2.4, 9.5, 1.5);
  coreLight.position.set(0, treeHeight * 0.42, 0.4);
  scene.add(coreLight);

  // 3D Snowfall particle system
  const snowCount = 1200;
  const snowSpread = 18;
  const snowMaxY = 11.0;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowPhases = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * snowSpread;
    snowPositions[i * 3 + 1] = Math.random() * snowMaxY;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * snowSpread;
    snowSpeeds[i] = 0.45 + Math.random() * 0.75;
    snowPhases[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xf4f8ff,
    size: 0.13,
    map: flakeTexture,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  scene.add(snowPoints);

  let snowEnabled = true;

  const setSnowEnabled = (enabled: boolean) => {
    snowEnabled = enabled;
    snowPoints.visible = enabled;
  };

  const update = (
    elapsed: number,
    delta: number,
    lightMode: LightMode,
    reducedMotion: boolean,
  ) => {
    const dt = Math.min(delta, 0.05);

    // Subtle warm light animation matching tree mode
    if (lightMode === 'steady' || reducedMotion) {
      starLight.intensity = 3.4;
      coreLight.intensity = 2.4;
    } else if (lightMode === 'soft') {
      const s = 0.88 + 0.12 * Math.sin(elapsed * 1.1);
      starLight.intensity = 2.3 * s;
      coreLight.intensity = 1.65 * s;
    } else {
      starLight.intensity =
        3.5 + 0.55 * Math.sin(elapsed * 2.5) + 0.25 * Math.sin(elapsed * 5.1);
      coreLight.intensity = 2.45 + 0.35 * Math.cos(elapsed * 1.9);
    }

    // Starry sky twinkle & slow drift
    if (!reducedMotion) {
      starMat.uniforms.uTime.value = elapsed;
      bgStars.rotation.y = elapsed * 0.005;
    }

    // Update falling snow
    if (snowEnabled) {
      const speedScale = reducedMotion ? 0.22 : 1.0;
      const positions = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let x = positions.getX(i);
        let y = positions.getY(i);
        let z = positions.getZ(i);

        y -= snowSpeeds[i] * dt * speedScale;
        x += Math.sin(elapsed * 0.65 + snowPhases[i]) * 0.18 * dt * speedScale;
        z += Math.cos(elapsed * 0.5 + snowPhases[i]) * 0.14 * dt * speedScale;

        if (y < 0.05) {
          y = snowMaxY;
          x = (Math.random() - 0.5) * snowSpread;
          z = (Math.random() - 0.5) * snowSpread;
        }

        positions.setXYZ(i, x, y, z);
      }
      positions.needsUpdate = true;
    }
  };

  const dispose = () => {
    envTexture.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    moonGeo.dispose();
    moonMat.dispose();
    moonHaloMat.dispose();
    groundGeo.dispose();
    groundMat.dispose();
    pineForest.dispose();
    snowGeo.dispose();
    snowMat.dispose();
    flakeTexture.dispose();
  };

  return {
    setSnowEnabled,
    update,
    dispose,
  };
}
