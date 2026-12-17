import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type LightMode = 'twinkle' | 'steady' | 'soft';

export interface GiftItem {
  id: string;
  object: THREE.Object3D;
  baseY: number;
  velocityY: number;
  offsetY: number;
  spinVelocity: number;
  baseRotY: number;
}

interface EmissiveEntry {
  material: THREE.MeshStandardMaterial;
  baseIntensity: number;
  isStar: boolean;
  phase: number;
}

export interface LoadedTree {
  root: THREE.Group;
  height: number;
  radius: number;
  giftItems: GiftItem[];
  giftMeshes: THREE.Mesh[];
  meshToGift: Map<THREE.Object3D, GiftItem>;
  updateLights: (elapsed: number, mode: LightMode, reducedMotion: boolean) => void;
  triggerGiftBounce: (gift: GiftItem) => void;
  updateGifts: (delta: number) => void;
}

const TARGET_TREE_HEIGHT = 4.6;

export function loadTreeModel(
  url: string,
  onProgress?: (percent: number) => void,
): Promise<LoadedTree> {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        const root = new THREE.Group();
        root.name = 'ChristmasTreeRoot';

        // Measure original bounding box
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        const rawCenter = new THREE.Vector3();
        rawBox.getSize(rawSize);
        rawBox.getCenter(rawCenter);

        // Normalize scale to TARGET_TREE_HEIGHT
        const scale = rawSize.y > 0 ? TARGET_TREE_HEIGHT / rawSize.y : 1;
        model.scale.setScalar(scale);

        // Recompute bounds after scaling and place base cleanly on y = 0
        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSize);

        model.position.set(
          -scaledCenter.x,
          -scaledBox.min.y,
          -scaledCenter.z,
        );
        root.add(model);
        root.updateMatrixWorld(true);

        const emissiveEntries: EmissiveEntry[] = [];
        const seenMaterials = new Set<THREE.Material>();
        const giftItems: GiftItem[] = [];
        const giftMeshes: THREE.Mesh[] = [];
        const meshToGift = new Map<THREE.Object3D, GiftItem>();

        // Identify distinct gift nodes first
        const giftRootSet = new Set<THREE.Object3D>();
        model.traverse((obj) => {
          const lower = obj.name.toLowerCase();
          if (
            (lower.includes('gift') && !lower.endsWith('gifts')) ||
            lower.startsWith('gifts.cube')
          ) {
            // Only register top-most gift node (avoid duplicating child sub-meshes)
            let parent = obj.parent;
            let hasGiftAncestor = false;
            while (parent) {
              if (giftRootSet.has(parent)) {
                hasGiftAncestor = true;
                break;
              }
              parent = parent.parent;
            }
            if (!hasGiftAncestor) {
              giftRootSet.add(obj);
              giftItems.push({
                id: obj.name,
                object: obj,
                baseY: obj.position.y,
                velocityY: 0,
                offsetY: 0,
                spinVelocity: 0,
                baseRotY: obj.rotation.y,
              });
            }
          }
        });

        // Map gift child meshes for raycasting
        for (const gift of giftItems) {
          gift.object.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              giftMeshes.push(child);
              meshToGift.set(child, gift);
            }
          });
        }

        // Configure shadows and material tuning
        let phaseIndex = 0;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;

          obj.castShadow = true;
          obj.receiveShadow = true;

          const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];

          for (const mat of materials) {
            if (!mat || seenMaterials.has(mat)) continue;
            seenMaterials.add(mat);

            if (mat instanceof THREE.MeshStandardMaterial) {
              const name = mat.name.toLowerCase();

              // Enhance reflective holiday ornaments
              if (name.includes('marble') || name.includes('lametta')) {
                mat.envMapIntensity = 1.45;
              } else if (name.includes('star')) {
                mat.envMapIntensity = 1.6;
              } else {
                mat.envMapIntensity = 0.85;
              }

              const hasEmissiveColor =
                mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.02;
              const isStar = name.includes('star');
              const isNeedleLights = name.includes('needl');

              if (hasEmissiveColor || isStar) {
                const baseIntensity = Math.max(
                  mat.emissiveIntensity || 1,
                  isStar ? 1.55 : isNeedleLights ? 1.15 : 1.0,
                );
                if (isStar && !hasEmissiveColor) {
                  mat.emissive.setHex(0xffd275);
                }
                mat.emissiveIntensity = baseIntensity;
                emissiveEntries.push({
                  material: mat,
                  baseIntensity,
                  isStar,
                  phase: phaseIndex * 1.37,
                });
                phaseIndex++;
              }

              mat.needsUpdate = true;
            }
          }
        });

        const updateLights = (
          elapsed: number,
          mode: LightMode,
          reducedMotion: boolean,
        ) => {
          for (const entry of emissiveEntries) {
            if (mode === 'steady' || reducedMotion) {
              entry.material.emissiveIntensity = entry.baseIntensity;
            } else if (mode === 'soft') {
              const breath = 0.85 + 0.15 * Math.sin(elapsed * 1.1 + entry.phase);
              entry.material.emissiveIntensity =
                entry.baseIntensity * 0.65 * breath;
            } else {
              // 'twinkle' mode: lively warm festive shimmer
              const wave =
                0.78 +
                0.28 * Math.sin(elapsed * 2.4 + entry.phase) +
                0.14 * Math.sin(elapsed * 5.2 + entry.phase * 2.1);
              const boost = entry.isStar ? 1.18 : 1.08;
              entry.material.emissiveIntensity =
                entry.baseIntensity * boost * wave;
            }
          }
        };

        const triggerGiftBounce = (gift: GiftItem) => {
          gift.velocityY = 1.65;
          gift.spinVelocity = (Math.random() > 0.5 ? 1 : -1) * 4.5;
        };

        const updateGifts = (delta: number) => {
          const dt = Math.min(delta, 0.05);
          for (const gift of giftItems) {
            if (
              Math.abs(gift.offsetY) > 0.0005 ||
              Math.abs(gift.velocityY) > 0.0005
            ) {
              // Gravity + bounce
              gift.velocityY -= 9.2 * dt;
              gift.offsetY += gift.velocityY * dt;
              if (gift.offsetY <= 0) {
                gift.offsetY = 0;
                if (Math.abs(gift.velocityY) > 0.25) {
                  gift.velocityY = -gift.velocityY * 0.38;
                } else {
                  gift.velocityY = 0;
                }
              }
              gift.object.position.y = gift.baseY + gift.offsetY;
            }

            if (Math.abs(gift.spinVelocity) > 0.01) {
              gift.object.rotation.y += gift.spinVelocity * dt;
              gift.spinVelocity *= Math.pow(0.08, dt);
            } else if (
              Math.abs(gift.object.rotation.y - gift.baseRotY) > 0.001 &&
              gift.offsetY === 0
            ) {
              gift.object.rotation.y = THREE.MathUtils.lerp(
                gift.object.rotation.y,
                gift.baseRotY,
                Math.min(1, dt * 6),
              );
            }
          }
        };

        const radius = Math.max(scaledSize.x, scaledSize.z) * 0.5;
        resolve({
          root,
          height: scaledSize.y,
          radius,
          giftItems,
          giftMeshes,
          meshToGift,
          updateLights,
          triggerGiftBounce,
          updateGifts,
        });
      },
      (xhr) => {
        if (!onProgress) return;
        if (xhr.lengthComputable && xhr.total > 0) {
          const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
          onProgress(pct);
        }
      },
      (err) => {
        reject(err);
      },
    );
  });
}
