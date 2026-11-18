// Run this file with Node to rebuild kiesel.riv from the vector artwork and poses below.
import { writeFileSync } from "node:fs";
import { createRiveScene } from "./riv-format.mjs";

const { group, ellipse, path, pose, finish } = createRiveScene("Kiesel", 400, 320);
const linear = (from, to, stops) => ({ kind: "linear", from, to, stops });
const radial = (from, to, stops) => ({ kind: "radial", from, to, stops });
const stroke = (color, thickness) => ({ stroke: color, thickness });
const body = group(0, "Kiesel", { x: 200, y: 179, scaleX: 1, scaleY: 1 });
const breath = group(body, "Breathing and bounce", { y: 0 }, { y: "lift" });
const face = group(breath, "Face", { x: 0, y: 0 });
const eyeInk = linear(
  [0, -13],
  [3, 17],
  [
    [0, "24352c"],
    [0.65, "344838"],
    [1, "6b6142"],
  ],
);

function eye(name, side, y) {
  const eyelid = group(face, `${name} upper lid`, { x: side * 37, y, scaleY: 1 });
  const blink = group(eyelid, `${name} blink`, { scaleY: 1 }, { scaleY: "blink" });
  const pupil = group(blink, `${name} pupil`, { x: 0, y: 1 }, { x: "eyeX", y: "eyeY" });
  ellipse(pupil, "Large catchlight", [-3.6, -4.6, 7.6, 7.6], "fffbea");
  ellipse(pupil, "Small catchlight", [4.6, 5.5, 2.7, 2.7], "b1ba8c");
  ellipse(pupil, "Iris", [0, 0, 23, 27], eyeInk);
  ellipse(
    blink,
    "Cream sclera",
    [0, 0, 40, 46],
    linear(
      [0, -22],
      [3, 22],
      [
        [0, "ffffdd"],
        [0.66, "f6f1c1"],
        [1, "c9d2a3"],
      ],
    ),
    stroke("507761", 2.1),
  );
  const crescent = path(
    face,
    `${name} smile eye`,
    [
      [-16, 4, null, [-10, -11]],
      [16, 4, [8, -10]],
    ],
    null,
    { x: side * 37, y: y + 2, opacity: 0, ...stroke("315449", 4.8) },
  );
  const brow = path(
    face,
    `${name} eyebrow`,
    [
      [-14, 2, null, [-7, -7]],
      [13, 0, [7, -7]],
    ],
    null,
    { x: side * 37, y: y - 34, ...stroke("406e54", 5.4) },
  );
  return { eyelid, crescent, brow };
}

const left = eye("Left", -1, -4);
const right = eye("Right", 1, -5);

const cheekTint = radial(
  [0, 0],
  [19, 0],
  [
    [0, "ecca896e"],
    [0.43, "a8e8a976"],
    [1, "00e9b181"],
  ],
);
const leftCheek = ellipse(face, "Left apricot cheek", [-60, 21, 40, 29], cheekTint, {
  scaleY: 0.78,
  opacity: 0.48,
});
const rightCheek = ellipse(face, "Right apricot cheek", [61, 21, 40, 29], cheekTint, {
  scaleY: 0.78,
  opacity: 0.48,
});
for (const side of [-1, 1]) {
  for (const [index, [x, y, size]] of [
    [54, 20, 3.5],
    [61, 17, 4.5],
    [68, 20, 3.2],
  ].entries()) {
    ellipse(face, `Freckle ${side} ${index}`, [side * x, y, size, size], "a7675472");
  }
}

const mouth = group(face, "Mouth", { x: 0, y: 32 });
const talking = group(
  mouth,
  "Sound-driven mouth",
  { scaleY: 0.18, opacity: 0 },
  {
    scaleY: "mouthOpen",
    opacity: "talkOpacity",
  },
);
ellipse(talking, "Tongue", [1, 5.1, 14, 6], "d39578");
ellipse(
  talking,
  "Open mouth",
  [0, 0, 26, 22],
  linear(
    [0, -10],
    [0, 12],
    [
      [0, "263f35"],
      [1, "6e5143"],
    ],
  ),
);
const restMouth = group(mouth, "Expression mouth", { opacity: 1 }, { opacity: "restOpacity" });
const smile = path(
  restMouth,
  "Small smile",
  [
    [-12, -3, null, [-7, 7]],
    [12, -3, [6, 8]],
  ],
  null,
  stroke("35584a", 3.9),
);
const happyMouth = group(restMouth, "Wide delighted smile", { opacity: 0 });
ellipse(happyMouth, "Tongue", [1.5, 6, 17, 7], "e6a68a");
path(
  happyMouth,
  "Smile opening",
  [
    [-17, -5, [-17, -9], [-9, 1]],
    [17, -5, [9, 1], [17, 7]],
    [0, 13, [9, 13], [-10, 13]],
  ],
  "344d40",
);
const concern = path(
  restMouth,
  "Soft concerned mouth",
  [
    [-11, 3, null, [-5, -4]],
    [10, 2, [5, -5]],
  ],
  null,
  { opacity: 0, ...stroke("3a5b49", 3.6) },
);
const ponder = ellipse(restMouth, "Thinking pout", [2, 0, 10, 7], "426450", { opacity: 0 });

const pebbleOutline = [
  [-12, -93, [-43, -94], [25, -95]],
  [86, -37, [66, -71], [104, -9]],
  [108, 31, [118, 5], [99, 65]],
  [43, 77, [78, 77], [10, 81]],
  [-72, 71, [-42, 85], [-105, 60]],
  [-112, 22, [-117, 49], [-110, -11]],
  [-80, -55, [-101, -27], [-59, -80]],
];
ellipse(breath, "Stone fleck", [-57, -62, 7, 4], "62f6efbc", { rotation: -0.48 });
ellipse(breath, "Stone fleck", [-44, -70, 4.2, 3.1], "65f6efbc");
ellipse(breath, "Stone fleck", [-66, -53, 3.4, 3], "4aeef0bc");
path(
  breath,
  "Low reflected rim light",
  [
    [-100, 47, null, [-82, 70]],
    [-55, 69, [-70, 66], [-22, 79]],
    [49, 70, [16, 78], [79, 66]],
    [95, 51, [84, 63]],
  ],
  null,
  stroke("59e4e5a8", 2.5),
);
path(
  breath,
  "Soft overhead light",
  pebbleOutline,
  radial(
    [-48, -65],
    [38, 15],
    [
      [0, "d9fff1b1"],
      [0.25, "8befefb3"],
      [0.68, "25eff5b8"],
      [1, "00eff5b8"],
    ],
  ),
);
path(
  breath,
  "Stone glazing",
  pebbleOutline,
  linear(
    [-61, -90],
    [63, 85],
    [
      [0, "bad897"],
      [0.31, "a4c98b"],
      [0.67, "6f9f79"],
      [1, "477864"],
    ],
  ),
  stroke("668e70", 1.4),
);

const armPaint = linear(
  [-20, -15],
  [15, 28],
  [
    [0, "a9cf93"],
    [0.5, "78a780"],
    [1, "4b7b65"],
  ],
);
function arm(name, side) {
  const joint = group(breath, name, { x: side * 92, y: 15, scaleX: side, rotation: side * 0.13 });
  path(
    joint,
    "Small flipper",
    [
      [1, -16, [-11, -18], [11, -16]],
      [37, 13, [29, -9], [42, 24]],
      [19, 41, [38, 40], [7, 40]],
      [-6, 21, [0, 35], [-12, 5]],
    ],
    armPaint,
    stroke("5d896d", 1.1),
  );
  return joint;
}
const rightArm = arm("Right flipper pivot", 1);
const leftArm = arm("Left flipper pivot", -1);

const leaf = group(breath, "Moss sprout hinge", { x: -16, y: -82, rotation: -0.05 });
path(
  leaf,
  "Vein on young leaf",
  [
    [0, 4, null, [9, -17]],
    [29, -37, [17, -23]],
  ],
  null,
  stroke("60b2cb72", 2.1),
);
path(
  leaf,
  "Young leaf",
  [
    [-2, 3, [-5, -10], [2, -17]],
    [34, -42, [16, -39], [40, -28]],
    [18, -7, [33, -17], [10, -2]],
  ],
  linear(
    [34, -43],
    [-1, 4],
    [
      [0, "def09a"],
      [0.55, "a8c87a"],
      [1, "6c9b61"],
    ],
  ),
  stroke("96b765", 1.4),
);
path(
  leaf,
  "Vein on broad leaf",
  [
    [-4, -1, null, [-13, -13]],
    [-32, -34, [-22, -25]],
  ],
  null,
  stroke("70bad582", 2.2),
);
path(
  leaf,
  "Broad leaf",
  [
    [-4, 4, [-10, 6], [0, -9]],
    [-19, -43, [-4, -28], [-33, -48]],
    [-45, -52, [-39, -52], [-44, -39]],
    [-30, -12, [-41, -25], [-20, -3]],
  ],
  linear(
    [-37, -51],
    [-7, 5],
    [
      [0, "e2ec99"],
      [0.47, "aac67b"],
      [1, "729b60"],
    ],
  ),
  stroke("90b273", 1.3),
);

const footPaint = linear(
  [-6, 59],
  [4, 92],
  [
    [0, "8eaf78"],
    [1, "466a55"],
  ],
);
path(
  body,
  "Left foot",
  [
    [-62, 54, [-49, 49], [-76, 60]],
    [-85, 83, [-89, 70], [-74, 93]],
    [-47, 86, [-61, 92], [-27, 79]],
    [-36, 62, [-27, 70], [-42, 54]],
  ],
  footPaint,
);
path(
  body,
  "Right foot",
  [
    [46, 55, [33, 51], [58, 54]],
    [77, 78, [76, 65], [77, 89]],
    [45, 89, [61, 92], [33, 86]],
    [29, 68, [23, 77], [32, 57]],
  ],
  footPaint,
);

ellipse(
  0,
  "Soft floor shadow",
  [201, 272, 223, 30],
  radial(
    [0, 0],
    [110, 0],
    [
      [0, "bc122a24"],
      [0.63, "62132e26"],
      [1, "00132e26"],
    ],
  ),
);

function expression(name, options = {}) {
  const {
    tilt = 0,
    scaleX = 1,
    scaleY = 1,
    faceX = 0,
    faceY = 0,
    leftEye = 1,
    rightEye = 1,
    brows = [
      [0, -38],
      [0, -39],
    ],
    cheek = 0.48,
    mouth = "smile",
    mouthX = 0,
    mouthY = 32,
    arms = [-0.13, 0.13],
    waveHeight = 15,
    sprout = -0.05,
    frames = 1,
  } = options;
  const happy = mouth === "happy";
  pose(
    name,
    [
      [body, { rotation: tilt, scaleX, scaleY }],
      [face, { x: faceX, y: faceY }],
      [left.eyelid, { scaleY: leftEye, opacity: happy ? 0 : 1 }],
      [right.eyelid, { scaleY: rightEye, opacity: happy ? 0 : 1 }],
      [left.crescent, { opacity: happy ? 1 : 0 }],
      [right.crescent, { opacity: happy ? 1 : 0 }],
      [left.brow, { rotation: brows[0][0], y: brows[0][1] }],
      [right.brow, { rotation: brows[1][0], y: brows[1][1] }],
      [leftCheek, { opacity: cheek }],
      [rightCheek, { opacity: cheek }],
      [restMouth, { x: mouthX, y: mouthY - 32 }],
      [smile, { opacity: !happy && mouth === "smile" ? 1 : 0 }],
      [happyMouth, { opacity: happy ? 1 : 0 }],
      [concern, { opacity: mouth === "caring" ? 1 : 0 }],
      [ponder, { opacity: mouth === "thinking" ? 1 : 0 }],
      [leftArm, { rotation: arms[0] }],
      [rightArm, { rotation: arms[1], y: waveHeight }],
      [leaf, { rotation: sprout }],
    ],
    frames,
  );
}

// Animation indices are shared with KIESEL_POSES in kiesel-avatar.tsx.
expression("Calm");
expression("Happy", {
  tilt: -0.045,
  scaleX: 1.055,
  scaleY: 0.97,
  faceY: -1,
  mouth: "happy",
  mouthY: 33,
  cheek: 0.94,
  brows: [
    [-0.15, -39],
    [0.12, -41],
  ],
  arms: [0.43, -0.45],
  sprout: 0.11,
});
expression("Caring", {
  tilt: 0.075,
  scaleY: 0.98,
  faceY: 6,
  leftEye: 0.79,
  rightEye: 0.77,
  cheek: 0.42,
  brows: [
    [-0.34, -39],
    [0.35, -38],
  ],
  mouth: "caring",
  mouthY: 31,
  arms: [0.12, -0.11],
});
expression("Listening", {
  tilt: -0.119,
  scaleX: 0.98,
  scaleY: 1.04,
  faceX: -3,
  faceY: -1,
  leftEye: 1.11,
  rightEye: 1.07,
  brows: [
    [0.12, -43],
    [-0.12, -48],
  ],
  mouthX: -2,
  sprout: -0.14,
});
expression("Thinking", {
  tilt: 0.12,
  faceX: 5,
  faceY: -5,
  leftEye: 0.69,
  rightEye: 0.86,
  cheek: 0.23,
  brows: [
    [0.3, -34],
    [-0.19, -48],
  ],
  mouth: "thinking",
  mouthX: 7,
  mouthY: 30,
  arms: [-0.05, -0.38],
  sprout: 0.11,
});
expression("Greeting", {
  tilt: [
    [0, 0],
    [11, -0.09],
    [25, 0.08],
    [41, -0.04],
    [60, 0],
  ],
  faceY: -2,
  mouth: "happy",
  cheek: 1,
  brows: [
    [-0.18, -43],
    [0.24, -44],
  ],
  arms: [
    0.3,
    [
      [0, -0.1],
      [12, -0.9],
      [23, -0.46],
      [36, -0.97],
      [50, -0.43],
      [60, 0.13],
    ],
  ],
  waveHeight: [
    [0, 15],
    [13, -18],
    [23, -12],
    [36, -20],
    [47, -12],
    [60, 15],
  ],
  sprout: [
    [0, -0.04],
    [12, -0.21],
    [31, 0.15],
    [58, -0.05],
  ],
  frames: 60,
});

writeFileSync(new URL("kiesel.riv", import.meta.url), finish(6));
