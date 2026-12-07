// The low-poly models, made in Blender by tools/models/lowpoly.py (one small file, colours per face).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glbUrl from './candy.glb?url';

export const MODEL_NAMES = ['leaf', 'stick', 'disc0', 'disc1', 'disc2', 'disc3', 'gum', 'crumb', 'tuft', 'sign', 'cane', 'bean', 'cotton', 'kiss', 'marsh', 'licorice', 'rock', 'apple', 'tree'] as const;
export type ModelName = (typeof MODEL_NAMES)[number];
export type Models = Record<ModelName, THREE.BufferGeometry>;

let loading: Promise<Models> | null = null;

/** Loads the models once; later calls (a Daily Rush, coming back to the farm) reuse them. */
export const loadModels = (): Promise<Models> =>
  (loading ??= new GLTFLoader().loadAsync(glbUrl).then((gltf) => {
    const out: Partial<Models> = {};
    for (const name of MODEL_NAMES) {
      const m = gltf.scene.getObjectByName(name);
      if (!(m instanceof THREE.Mesh)) throw new Error(`model ${name} missing`);
      const g = m.geometry as THREE.BufferGeometry;
      g.computeVertexNormals();
      out[name] = g;
    }
    return out as Models;
  }).catch((e: unknown) => {
    // A failed download must not stick: the next call tries again.
    loading = null;
    throw e;
  }));
