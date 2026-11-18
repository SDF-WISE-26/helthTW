// Minimal writer for the public Rive v7 format. Keys come from rive-runtime's generated schema.
// https://github.com/rive-app/help-center/blob/master/runtimes/advanced_topics/format.md
// This writer covers vector geometry, timelines, and numeric data binding.
const type = {
  artboard: 1,
  node: 2,
  shape: 3,
  ellipse: 4,
  vertex: 6,
  path: 16,
  radial: 17,
  color: 18,
  stop: 19,
  fill: 20,
  linear: 22,
  backboard: 23,
  stroke: 24,
  keyedObject: 25,
  keyedProperty: 26,
  keyframe: 30,
  animation: 31,
  machine: 53,
  layer: 57,
  state: 61,
  any: 62,
  entry: 63,
  exit: 64,
  transition: 65,
  model: 435,
  modelNumber: 431,
  instance: 437,
  instanceNumber: 442,
  binding: 447,
  bindableNumber: 473,
  compareProperty: 479,
  condition: 482,
  compareNumber: 484,
};

const field = {
  name: [4, "text"],
  parent: [5, "uint"],
  width: [7, "float"],
  height: [8, "float"],
  x: [13, "float"],
  y: [14, "float"],
  rotation: [15, "float"],
  scaleX: [16, "float"],
  scaleY: [17, "float"],
  opacity: [18, "float"],
  ellipseWidth: [20, "float"],
  ellipseHeight: [21, "float"],
  vertexX: [24, "float"],
  vertexY: [25, "float"],
  closed: [32, "uint"],
  startY: [33, "float"],
  endX: [34, "float"],
  endY: [35, "float"],
  color: [37, "color"],
  stopColor: [38, "color"],
  position: [39, "float"],
  startX: [42, "float"],
  thickness: [47, "float"],
  cap: [48, "uint"],
  join: [49, "uint"],
  objectId: [51, "uint"],
  keyedField: [53, "uint"],
  animationName: [55, "text"],
  frames: [57, "uint"],
  frame: [67, "uint"],
  interpolation: [68, "uint"],
  keyValue: [70, "float"],
  inRotation: [84, "float"],
  inDistance: [85, "float"],
  outRotation: [86, "float"],
  outDistance: [87, "float"],
  originX: [123, "float"],
  originY: [124, "float"],
  machineName: [138, "text"],
  animationId: [149, "uint"],
  stateId: [151, "uint"],
  transitionFlags: [152, "uint"],
  duration: [158, "uint"],
  defaultMachine: [236, "uint"],
  stateFlags: [536, "uint"],
  modelPropertyId: [554, "uint"],
  modelName: [557, "text"],
  instanceModel: [566, "uint"],
  numberValue: [575, "float"],
  artboardModel: [583, "uint"],
  targetField: [586, "uint"],
  sourcePath: [588, "bytes"],
  compareValue: [652, "float"],
};

function uint(value) {
  const bytes = [];
  while (value >= 128) {
    bytes.push((value & 127) | 128);
    value >>>= 7;
  }
  return Buffer.from([...bytes, value]);
}

const encode = {
  uint,
  float(value) {
    const bytes = Buffer.alloc(4);
    bytes.writeFloatLE(value);
    return bytes;
  },
  color(value) {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32LE(Number.parseInt(value.length === 6 ? `ff${value}` : value, 16));
    return bytes;
  },
  text: (value) => encode.bytes(Buffer.from(value)),
  bytes: (value) => Buffer.concat([uint(value.length), value]),
};

function record(kind, values = {}) {
  const parts = [uint(type[kind])];
  for (const [key, value] of Object.entries(values)) {
    const [id, dataType] = field[key];
    parts.push(uint(id), encode[dataType](value));
  }
  return Buffer.concat([...parts, uint(0)]);
}

export function createRiveScene(name, width, height) {
  const objects = [];
  const properties = new Map();
  const animations = [];
  let nextObjectId = 1;

  function bind(targetField, property, initialValue) {
    if (!properties.has(property)) properties.set(property, [properties.size, initialValue]);
    return record("binding", {
      targetField,
      sourcePath: Buffer.concat([uint(0), uint(properties.get(property)[0])]),
    });
  }

  function component(kind, visual, bindings = {}) {
    const id = nextObjectId++;
    objects.push(record(kind, visual));
    for (const [key, property] of Object.entries(bindings)) {
      objects.push(bind(field[key][0], property, visual[key]));
    }
    return id;
  }

  function group(parent, name, visual = {}, bindings) {
    return component("node", { parent, name, ...visual }, bindings);
  }

  function paint(parent, color, thickness) {
    const paintId = thickness
      ? component("stroke", { parent, thickness, cap: 1, join: 1 })
      : component("fill", { parent });
    if (typeof color === "string") {
      component("color", { parent: paintId, color });
      return;
    }
    const {
      kind,
      from: [startX, startY],
      to: [endX, endY],
      stops,
    } = color;
    const gradient = component(kind, { parent: paintId, startX, startY, endX, endY });
    for (const [position, stopColor] of stops)
      component("stop", { parent: gradient, position, stopColor });
  }

  function ellipse(parent, name, [x, y, ellipseWidth, ellipseHeight], color, options = {}) {
    const { stroke, thickness, ...visual } = options;
    const shape = component("shape", { parent, name, x, y, ...visual });
    component("ellipse", {
      parent: shape,
      ellipseWidth,
      ellipseHeight,
      originX: 0.5,
      originY: 0.5,
    });
    if (color) paint(shape, color);
    if (stroke) paint(shape, stroke, thickness);
    return shape;
  }

  // Each vertex contains its position and, optionally, its incoming and outgoing control points.
  function path(parent, name, vertices, color, options = {}) {
    const { stroke, thickness, ...visual } = options;
    const shape = component("shape", { parent, name, ...visual });
    const geometry = component("path", { parent: shape, closed: color ? 1 : 0 });
    for (const [vertexX, vertexY, incoming, outgoing] of vertices) {
      const handles = {};
      if (incoming) {
        handles.inRotation = Math.atan2(incoming[1] - vertexY, incoming[0] - vertexX);
        handles.inDistance = Math.hypot(incoming[0] - vertexX, incoming[1] - vertexY);
      }
      if (outgoing) {
        handles.outRotation = Math.atan2(outgoing[1] - vertexY, outgoing[0] - vertexX);
        handles.outDistance = Math.hypot(outgoing[0] - vertexX, outgoing[1] - vertexY);
      }
      component("vertex", { parent: geometry, vertexX, vertexY, ...handles });
    }
    if (color) paint(shape, color);
    if (stroke) paint(shape, stroke, thickness);
    return shape;
  }

  function pose(animationName, tracks, frames = 1) {
    animations.push(record("animation", { animationName, frames }));
    for (const [objectId, values] of tracks) {
      animations.push(record("keyedObject", { objectId }));
      for (const [key, value] of Object.entries(values)) {
        animations.push(record("keyedProperty", { keyedField: field[key][0] }));
        const keys = typeof value === "number" ? [[0, value]] : value;
        for (const [frame, keyValue] of keys) {
          animations.push(record("keyframe", { frame, keyValue, interpolation: 1 }));
        }
      }
    }
  }

  function finish(poseCount) {
    const states = [
      record("machine", { animationName: "Kiesel" }),
      record("layer", { machineName: "Expression" }),
    ];
    states.push(record("any"));
    for (let index = 0; index < poseCount; index++) {
      states.push(
        record("transition", { stateId: index + 3, duration: 210, transitionFlags: 32 }),
        record("condition"),
        record("bindableNumber"),
        bind(636, "pose", 0),
        record("compareProperty"),
        record("compareNumber", { compareValue: index }),
      );
    }
    states.push(record("exit"), record("entry"), record("transition", { stateId: 3 }));
    for (let index = 0; index < poseCount; index++) {
      states.push(record("state", { animationId: index, stateFlags: 2 }));
    }

    const model = [record("model", { modelName: "Kiesel" })];
    for (const modelName of properties.keys()) model.push(record("modelNumber", { modelName }));
    model.push(record("instance", { name: "Default", instanceModel: 0 }));
    for (const [modelPropertyId, numberValue] of properties.values()) {
      model.push(record("instanceNumber", { modelPropertyId, numberValue }));
    }

    return Buffer.concat([
      Buffer.from([82, 73, 86, 69, 7, 0, 0, 0]), // RIVE v7.0, file ID 0, empty compatibility table
      record("backboard"),
      ...model,
      record("artboard", { name, width, height, defaultMachine: 0, artboardModel: 0 }),
      ...objects,
      ...animations,
      ...states,
    ]);
  }

  return { group, ellipse, path, pose, finish };
}
