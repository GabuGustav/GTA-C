"use strict";

// Exact patterns derived from Ooboy's 2000 LAPD Crown Victoria ELS configs
const LIGHTBAR_PATTERNS = {
    1: [
        [7],
        [8],
        [9],
        [8]
    ],
    2: [
        [2, 7],
        [3, 8],
        [2, 9],
        [3, 8]
    ],
    3: [
        [1, 2, 5, 7],
        [3, 4, 6, 9],
        [1, 2, 5, 8],
        [3, 4, 6, 7],
        [1, 4, 5, 9],
        [2, 3, 6, 8]
    ]
};

const SLICKTOP_PATTERNS = {
    1: [
        [7],
        [9],
        [7],
        [9]
    ],
    2: [
        [2, 7],
        [3, 9],
        [2, 7],
        [3, 9]
    ],
    3: [
        [5, 2, 4, 7],
        [3, 9],
        [5, 2, 4, 7],
        [3, 7, 9],
        [5, 4, 7],
        [2, 3, 9]
    ]
};

// Colours, positions and env flags from Ooboy's ELS .ini files.
// env: the lamp also throws light on its surroundings (ENV_LIGHT_ACTIVE).
const LIGHTBAR_EXTRAS = {
    1: { r: 255, g: 0, b: 0, x: -0.47, y: -0.32, z: 1.0, env: true },
    2: { r: 255, g: 0, b: 0, x: -0.2, y: -0.32, z: 1.0, env: true },
    3: { r: 0, g: 80, b: 255, x: 0.2, y: -0.32, z: 1.0, env: true },
    4: { r: 0, g: 80, b: 255, x: 0.47, y: -0.32, z: 1.0, env: true },
    5: { r: 255, g: 0, b: 0, x: -0.32, y: 0.2, z: 1.0, env: true },
    6: { r: 0, g: 80, b: 255, x: 0.32, y: 0.2, z: 1.0, env: true },
    7: { r: 255, g: 160, b: 0, x: -0.44, y: -0.6, z: 1.0, env: true },
    8: { r: 255, g: 160, b: 0, x: 0.0, y: -0.6, z: 1.0, env: false },
    9: { r: 255, g: 160, b: 0, x: 0.44, y: -0.6, z: 1.0, env: true }
};

const SLICKTOP_EXTRAS = {
    1: { r: 255, g: 255, b: 255, x: 0.0, y: 0.0, z: 0.0, env: false },
    2: { r: 0, g: 80, b: 255, x: -0.45, y: -0.3, z: 1.0, env: false },
    3: { r: 255, g: 0, b: 0, x: 0.0, y: -0.05, z: 1.0, env: false },
    4: { r: 0, g: 80, b: 255, x: 0.45, y: -0.3, z: 1.0, env: false },
    5: { r: 255, g: 0, b: 0, x: 0.0, y: 0.9, z: 0.65, env: true },
    6: { r: 255, g: 0, b: 0, x: 0.0, y: 1.5, z: 1.0, env: false },
    7: { r: 255, g: 160, b: 0, x: -0.51, y: -1.8, z: 1.0, env: true },
    8: { r: 255, g: 160, b: 0, x: 0.0, y: -2.1, z: 0.5, env: false },
    9: { r: 0, g: 80, b: 255, x: -0.34, y: -1.8, z: 1.0, env: true }
};
