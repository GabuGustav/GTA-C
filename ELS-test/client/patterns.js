"use strict";

// Exact patterns derived from Ooboy's 2000 LAPD Crown Victoria ELS configs
const LIGHTBAR_PATTERNS = {
    1: new Array(
        new Array(7),
        new Array(8),
        new Array(9),
        new Array(8)
    ),
    2: new Array(
        new Array(2, 7),
        new Array(3, 8),
        new Array(2, 9),
        new Array(3, 8)
    ),
    3: new Array(
        new Array(1, 2, 5, 7),
        new Array(3, 4, 6, 9),
        new Array(1, 2, 5, 8),
        new Array(3, 4, 6, 7),
        new Array(1, 4, 5, 9),
        new Array(2, 3, 6, 8)
    )
};

const SLICKTOP_PATTERNS = {
    1: new Array(
        new Array(7),
        new Array(9),
        new Array(7),
        new Array(9)
    ),
    2: new Array(
        new Array(2, 7),
        new Array(3, 9),
        new Array(2, 7),
        new Array(3, 9)
    ),
    3: new Array(
        new Array(5, 2, 4, 7),
        new Array(3, 9),
        new Array(5, 2, 4, 7),
        new Array(3, 7, 9),
        new Array(5, 4, 7),
        new Array(2, 3, 9)
    )
};

// Exact ENV_LIGHT_COLORS & ENV_LIGHT_POS from Ooboy's ELS .ini files
const LIGHTBAR_EXTRAS = {
    1: { r: 255, g: 0,   b: 0,   x: -0.47, y: -0.32, z: 1.0 },
    2: { r: 255, g: 0,   b: 0,   x: -0.20, y: -0.32, z: 1.0 },
    3: { r: 0,   g: 80,  b: 255, x:  0.20, y: -0.32, z: 1.0 },
    4: { r: 0,   g: 80,  b: 255, x:  0.47, y: -0.32, z: 1.0 },
    5: { r: 255, g: 0,   b: 0,   x: -0.32, y:  0.20, z: 1.0 },
    6: { r: 0,   g: 80,  b: 255, x:  0.32, y:  0.20, z: 1.0 },
    7: { r: 255, g: 160, b: 0,   x: -0.44, y: -0.60, z: 1.0 },
    8: { r: 255, g: 160, b: 0,   x:  0.00, y: -0.60, z: 1.0 },
    9: { r: 255, g: 160, b: 0,   x:  0.44, y: -0.60, z: 1.0 }
};

const SLICKTOP_EXTRAS = {
    2: { r: 0,   g: 80,  b: 255, x: -0.45, y: -0.30, z: 1.0  },
    3: { r: 255, g: 0,   b: 0,   x:  0.00, y: -0.05, z: 1.0  },
    4: { r: 0,   g: 80,  b: 255, x:  0.45, y: -0.30, z: 1.0  },
    5: { r: 255, g: 0,   b: 0,   x:  0.00, y:  0.90, z: 0.65 },
    7: { r: 255, g: 160, b: 0,   x: -0.51, y: -1.80, z: 1.0  },
    9: { r: 0,   g: 80,  b: 255, x: -0.34, y: -1.80, z: 1.0  }
};
