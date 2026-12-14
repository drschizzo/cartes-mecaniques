// Moteur « cartes mécaniques » : point d'entrée unique des scènes (import { ... } from 'cartes').
// Un lieu réel se lève d'une carte en relief gravée, porté par des mécanismes d'horlogerie.
// Rendu temps réel WebGPU (repli WebGL2), post-production TSL : SSGI, SSR, TRAA, profondeur de champ, flou de mouvement, bloom.
// Règle d'or : renderAt(t) est pur et déterministe (t modulo D) ; tout mouvement se calcule à partir de t seul.
export * as THREE from 'three/webgpu';
export * from './temps.js';
export * from './matieres.js';
export * from './mecanique.js';
export * from './carte.js';
export * from './architecture.js';
export * from './rendu.js';
export { audit, summarize } from './controle.js';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const VERSION = '0.2.0';
