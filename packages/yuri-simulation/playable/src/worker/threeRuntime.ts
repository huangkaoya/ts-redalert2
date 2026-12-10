import * as THREE from 'three';

// Legacy geometry modules read THREE during module evaluation. Initialize the
// worker's global before importing those modules, including in development.
(globalThis as typeof globalThis & { THREE: typeof THREE }).THREE = THREE;
