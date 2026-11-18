"""Build the Kiesel Blender project and chat GLB with Blender's background CLI."""

import argparse
import json
from math import cos, exp, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def linear_channel(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def color(hex_value):
    return tuple(linear_channel(int(hex_value[i:i + 2], 16) / 255) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(low + (high - low) * t for low, high in zip(a, b))


def material(name, hex_value, roughness, *, vertex_color=False, clay=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color(hex_value), 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = roughness
    if vertex_color:
        attribute = nodes.new("ShaderNodeVertexColor")
        attribute.layer_name = "Pigment"
        mat.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
    if clay:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 110
        noise.inputs["Detail"].default_value = 2.4
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.13
        bump.inputs["Distance"].default_value = 0.012
        mat.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
        shader.inputs["Subsurface Weight"].default_value = 0.055
    return mat


def mesh_object(name, vertices, faces, mat, collection, pigment=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    asset = bpy.data.objects.new(name, mesh)
    collection.objects.link(asset)
    mesh.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    if pigment:
        swatches = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="POINT")
        for entry, point in zip(swatches.data, vertices):
            entry.color = (*pigment(*point), 1)
    return asset


def rounded_mesh(name, point, mat, collection, pigment=None, rings=28, sides=48):
    """A smooth oval mesh with shared poles. t runs from bottom to top."""
    vertices = [point(0, 0)]
    for ring in range(1, rings):
        vertices.extend(point(ring / rings, angle * 2 * pi / sides) for angle in range(sides))
    vertices.append(point(1, 0))
    faces = [(0, 1 + (side + 1) % sides, 1 + side) for side in range(sides)]
    for ring in range(rings - 2):
        start = 1 + ring * sides
        for side in range(sides):
            here = start + side
            next_side = start + (side + 1) % sides
            faces.append((here, next_side, next_side + sides, here + sides))
    last = len(vertices) - sides - 1
    faces.extend((last + side, last + (side + 1) % sides, len(vertices) - 1) for side in range(sides))
    return mesh_object(name, vertices, faces, mat, collection, pigment)


def ellipsoid(name, center, size, mat, collection, *, facing=0, pigment=None, rings=16, sides=28):
    def point(t, angle):
        taper = sin(t * pi)
        horizontal = cos(angle) * taper * size[0]
        depth = sin(angle) * taper * size[1]
        return (
            center[0] + horizontal * cos(facing) - depth * sin(facing),
            center[1] + horizontal * sin(facing) + depth * cos(facing),
            center[2] - cos(t * pi) * size[2],
        )

    return rounded_mesh(name, point, mat, collection, pigment, rings, sides)


def pebble_profile(t):
    radius = sin(pi * t) ** 0.52
    return 0.10 * (t - 0.43), 0.075 * (t - 0.53), radius * (1.38 - 0.49 * t), radius * (0.83 - 0.14 * t)


BASE_Z = 0.23
BODY_HEIGHT = 1.65


def front_y(x, z):
    t = min(0.999, max(0.001, (z - BASE_Z) / BODY_HEIGHT))
    center_x, center_y, width, depth = pebble_profile(t)
    return center_y - depth * sqrt(max(0.025, 1 - ((x - center_x) / width) ** 2))


def make_body(mat, collection):
    sage = color("acc67f")
    moss = color("4d8066")
    golden = color("e5e2a2")
    peach = color("dfa180")

    def point(t, angle):
        x, y, width, depth = pebble_profile(t)
        return x + width * cos(angle), y + depth * sin(angle), BASE_Z + BODY_HEIGHT * t

    def pigment(x, y, z):
        height = (z - BASE_Z) / BODY_HEIGHT
        base = mix(moss, sage, min(1, height * 1.38))
        base = mix(base, golden, 0.40 * exp(-((x + 0.54) / 0.67) ** 2 - ((z - 1.59) / 0.46) ** 2))
        front = max(0, min(1, (-y - 0.35) * 4.5))
        blush = exp(-((abs(x) - 0.62) / 0.145) ** 2 - ((z - 0.98) / 0.087) ** 2)
        grain = (sin(x * 53 + z * 41) * cos(y * 62 - z * 22) + 1) * 0.008
        return mix(base, peach, min(0.68, front * blush * 0.66 + grain))

    return rounded_mesh("Pebble", point, mat, collection, pigment, rings=56, sides=96)


def rig_mesh(asset, rig, weight):
    groups = {}
    for vertex in asset.data.vertices:
        for name, value in weight(vertex.co):
            if value <= 0:
                continue
            group = groups.get(name)
            if group is None:
                group = groups[name] = asset.vertex_groups.new(name=name)
            group.add([vertex.index], value, "REPLACE")
    modifier = asset.modifiers.new("Kiesel armature", "ARMATURE")
    modifier.object = rig
    asset.parent = rig
    return asset


def skin(asset, rig, bone):
    return rig_mesh(asset, rig, lambda _: ((bone, 1.0),))


def make_rig(collection):
    skeleton = bpy.data.armatures.new("Kiesel controls")
    rig = bpy.data.objects.new("Kiesel_Rig", skeleton)
    collection.objects.link(rig)
    rig.show_in_front = True
    skeleton.display_type = "STICK"
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, head, length, parent=None):
        control = skeleton.edit_bones.new(name)
        control.head = head
        control.tail = Vector(head) + Vector((0, 0, length))
        if parent:
            control.parent = skeleton.edit_bones[parent]

    bone("Root", (0, 0, 0), 0.18)
    bone("Body", (0, 0, 0.64), 0.53, "Root")
    bone("Face", (0, -0.60, 1.09), 0.29, "Body")
    for side, suffix in ((1, "L"), (-1, "R")):
        eye_x = side * 0.335
        eye_z = 1.16 - side * 0.009
        eye_y = front_y(eye_x, eye_z) - 0.011
        bone(f"Eye.{suffix}", (eye_x, eye_y, eye_z), 0.142, "Face")
        bone(f"Pupil.{suffix}", (eye_x, eye_y - 0.10, eye_z), 0.085, f"Eye.{suffix}")
        bone(f"Brow.{suffix}", (eye_x, front_y(eye_x, 1.402) - 0.032, 1.402), 0.106, "Face")
        bone(f"Flipper.{suffix}", (side * 0.87, -0.014, 0.66), 0.27, "Body")
        bone(f"FlipperTip.{suffix}", (side * 1.15, -0.030, 0.55), 0.17, f"Flipper.{suffix}")
        bone(f"Foot.{suffix}", (side * 0.51, -0.24, 0.19), 0.17, "Root")
        bone(f"Sprout.{suffix}", (side * 0.023, 0.053, 1.79), 0.29, "Body")
    bpy.ops.object.mode_set(mode="OBJECT")
    for control in rig.pose.bones:
        control.rotation_mode = "XYZ"

    for title, prefix, palette in (
        ("Body and feet", ("Root", "Body", "Foot"), "THEME03"),
        ("Face and gaze", ("Face", "Eye", "Pupil", "Brow"), "THEME04"),
        ("Flippers", ("Flipper",), "THEME02"),
        ("Sprout", ("Sprout",), "THEME05"),
    ):
        controls = skeleton.collections.new(title)
        for control in skeleton.bones:
            if control.name.startswith(prefix):
                controls.assign(control)
                control.color.palette = palette
    return rig


def flippers_and_feet(rig, collection, mat):
    top = color("9fbf81")
    green = color("5c896d")

    def pigment(x, _y, z):
        return mix(green, top, min(1, max(0, (z - 0.07) * 1.49 + abs(x) * 0.035)))

    for side, suffix in ((1, "L"), (-1, "R")):
        def point(t, angle):
            height = -cos(t * pi)
            taper = sin(t * pi)
            outward = 0.37 * taper * cos(angle)
            return (
                side * (1.033 + outward),
                -0.032 + side * 0.224 * taper * sin(angle) * (1 - max(0, outward) * 0.9),
                0.51 + 0.192 * height - outward * 0.35,
            )

        flipper = rounded_mesh(f"Flipper.{suffix}.Clay", point, mat, collection, pigment, 20, 32)

        def weights(point):
            t = min(1, max(0, (abs(point.x) - 0.97) / 0.30))
            bend = t * t * (3 - 2 * t)
            return ((f"Flipper.{suffix}", 1 - bend), (f"FlipperTip.{suffix}", bend))

        rig_mesh(flipper, rig, weights)
        foot = ellipsoid(
            f"Foot.{suffix}.Clay", (side * 0.539, -0.278, 0.171),
            (0.327, 0.363, 0.163), mat, collection, facing=side * 0.23, pigment=pigment,
        )
        skin(foot, rig, f"Foot.{suffix}")


def line_mesh(name, points, radius, mat, collection):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 8
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, position in zip(spline.bezier_points, points):
        point.co = position
        point.handle_left_type = point.handle_right_type = "AUTO"
    asset = bpy.data.objects.new(name, curve)
    collection.objects.link(asset)
    curve.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    asset.select_set(True)
    bpy.context.view_layer.objects.active = asset
    bpy.ops.object.convert(target="MESH")
    for polygon in asset.data.polygons:
        polygon.use_smooth = True
    return asset


def add_sprout(rig, collection, leaf_mat, vein_mat):
    young = color("d4e49a")
    green = color("74a560")
    def pigment(x, y, z):
        return mix(green, young, min(1, max(0, (z - 1.78) * 1.67 + y * 0.2 + x * 0.05)))

    for side, suffix, rise, reach, max_width in (
        (1, "L", 0.38, 0.39, 0.125),
        (-1, "R", 0.51, 0.47, 0.151),
    ):
        def leaf_point(t, across, front):
            width = max(0.002, sin(pi * t) ** 0.75) * max_width * (1.12 - t * 0.25)
            return (
                side * (0.02 + reach * t ** 1.1) - side * width * across * 0.76,
                0.053 + 0.137 * t * t + abs(across) ** 1.5 * width * 0.72 + front,
                1.79 + rise * (t + 0.18 * sin(pi * t)) + width * across * 0.64,
            )

        rows, columns = 21, 11
        vertices = [
            leaf_point(index / (rows - 1), across / (columns - 1) * 2 - 1, depth)
            for depth in (-0.012, 0.010) for index in range(rows) for across in range(columns)
        ]
        count = rows * columns
        faces = []
        for row in range(rows - 1):
            for col in range(columns - 1):
                k = row * columns + col
                quad = (k, k + 1, k + 1 + columns, k + columns)
                if side > 0:
                    quad = tuple(reversed(quad))
                faces.extend((quad, tuple(v + count for v in reversed(quad))))
        edges = list(range(columns))
        edges += [row * columns + columns - 1 for row in range(1, rows)]
        edges += list(range(count - 2, count - columns - 1, -1))
        edges += [row * columns for row in range(rows - 2, 0, -1)]
        for index, first in enumerate(edges):
            second = edges[(index + 1) % len(edges)]
            faces.append((first, second, second + count, first + count))
        leaf = mesh_object(f"Leaf.{suffix}", vertices, faces, leaf_mat, collection, pigment)
        skin(leaf, rig, f"Sprout.{suffix}")
        points = [leaf_point(t, 0, -0.016) for t in (0.12, 0.29, 0.52, 0.72, 0.91)]
        vein = line_mesh(f"Leaf vein.{suffix}", points, 0.0065, vein_mat, collection)
        skin(vein, rig, f"Sprout.{suffix}")


def add_face(rig, collection, palette):
    cream, rim, iris, pupil, glint, ink, freckle = palette
    arcs = []
    for side, suffix in ((1, "L"), (-1, "R")):
        x = side * 0.335
        z = 1.16 - side * 0.009
        y = front_y(x, z) - 0.011
        angle = side * 0.20
        def inset(lateral, depth, vertical):
            return x + lateral * cos(angle) + depth * sin(angle), y + lateral * sin(angle) - depth * cos(angle), z + vertical
        shells = [
            ("Socket", (0, 0.002, 0), (0.173, 0.081, 0.207), rim, f"Eye.{suffix}"),
            ("Ivory", (0, 0.027, 0), (0.161, 0.089, 0.193), cream, f"Eye.{suffix}"),
            ("Iris", (-side * 0.016, 0.109, -0.012), (0.102, 0.039, 0.126), iris, f"Pupil.{suffix}"),
            ("Pupil", (-side * 0.016, 0.136, -0.009), (0.072, 0.024, 0.094), pupil, f"Pupil.{suffix}"),
            ("Eye light", (-0.045 - side * 0.016, 0.151, 0.034), (0.031, 0.012, 0.034), glint, f"Pupil.{suffix}"),
            ("Eye light pin", (0.028 - side * 0.016, 0.153, -0.047), (0.012, 0.009, 0.013), glint, f"Pupil.{suffix}"),
        ]
        for name, offset, dimensions, mat, joint in shells:
            asset = ellipsoid(f"{name}.{suffix}", inset(*offset), dimensions, mat, collection, facing=angle)
            skin(asset, rig, joint)

        def face_curve(offsets, center_z, depth):
            return [(x + u, front_y(x + u, center_z + v) - depth, center_z + v) for u, v in offsets]

        brow = line_mesh(f"Expressive brow.{suffix}", face_curve(
            [(-0.132, -0.012), (-0.064, 0.025), (0.022, 0.032), (0.115, -0.002)],
            1.406 - side * 0.006, 0.037,
        ), 0.022, ink, collection)
        skin(brow, rig, f"Brow.{suffix}")
        arc = line_mesh(f"Smile lid.{suffix}", face_curve(
            [(-0.135, -0.023), (-0.075, 0.035), (0.006, 0.051), (0.077, 0.026), (0.131, -0.021)],
            z - 0.026, 0.059,
        ), 0.026, ink, collection)
        arc.shape_key_add(name="Basis")
        visible = arc.shape_key_add(name="Smile")
        for vertex, target in zip(arc.data.shape_keys.key_blocks["Basis"].data, visible.data):
            target.co.y = vertex.co.y
            vertex.co.y += 0.20
        arcs.append(skin(arc, rig, "Face"))
        for index, (offset, height, radius) in enumerate(((0.547, 0.966, 0.016), (0.612, 0.990, 0.021), (0.672, 0.965, 0.014))):
            fleck_x = side * offset
            fleck = ellipsoid(f"Freckle.{suffix}.{index}", (fleck_x, front_y(fleck_x, height) - 0.005, height),
                (radius, 0.009, radius * 0.84), freckle, collection, rings=10, sides=16)
            skin(fleck, rig, "Face")
    return arcs


MOUTH_POSES = {
    "Basis": (0, 0.848, 0.133, 0.022, 0.048),
    "Joy": (0, 0.858, 0.184, 0.081, 0.032),
    "Concern": (0, 0.849, 0.120, 0.023, -0.046),
    "Think": (0.053, 0.865, 0.056, 0.036, 0.003),
    "Open": (0, 0.820, 0.120, 0.100, 0.010),
    "Round": (0, 0.845, 0.084, 0.111, 0.001),
}


def mouth_mesh(name, mat, collection, rig, tongue=False):
    sections, rows = 40, 6
    coords = [(0, 0)] + [(ring / rows, segment / sections * 2 * pi)
                           for ring in range(1, rows + 1) for segment in range(sections)]

    def points(shape, pose):
        center_x, height, width, vertical, curl = shape
        use_tongue = pose in ("Joy", "Open", "Round")
        for r, theta in coords:
            horizontal = r * cos(theta)
            x = center_x + horizontal * width * (0.60 if tongue else 1)
            if tongue:
                z = height - vertical * (0.54 + 0.27 * r * sin(theta)) + curl * horizontal ** 2 * 0.3
                y = front_y(x, z) - 0.033 if use_tongue else front_y(x, z) + 0.044
            else:
                z = height + r * sin(theta) * vertical + curl * horizontal ** 2
                y = front_y(x, z) - 0.020 - 0.005 * r * r
            yield x, y, z

    faces = [(0, 1 + i, 1 + (i + 1) % sections) for i in range(sections)]
    for ring in range(rows - 1):
        start = 1 + ring * sections
        for i in range(sections):
            left, right = start + i, start + (i + 1) % sections
            faces.append((left, left + sections, right + sections, right))
    asset = mesh_object(name, list(points(MOUTH_POSES["Basis"], "Basis")), faces, mat, collection)
    asset.shape_key_add(name="Basis")
    for pose, measurements in list(MOUTH_POSES.items())[1:]:
        key = asset.shape_key_add(name=pose)
        for point, co in zip(key.data, points(measurements, pose)):
            point.co = co
    return skin(asset, rig, "Face")


POSES = json.loads(Path(__file__).with_name("kiesel-poses.json").read_text())


def pose_showcase(scene, rig, mouths, arcs):
    bones = rig.pose.bones

    def pose(frame, expression, *, blink=1, wave=0.0, lift=0.0, speech=None, gaze=(0, 0)):
        settings = POSES[expression]
        bones["Root"].location.y = lift
        body = bones["Body"]
        body.rotation_euler = (settings["pitch"], 0, settings["roll"] - 0.06 * wave)
        body.scale = (1 + (1 - settings["stretch"]) * 0.48, settings["stretch"], 1)
        for index, suffix in enumerate(("L", "R")):
            eye = bones[f"Eye.{suffix}"]
            eye.scale.y = max(0.018, blink * settings["eyes"][index])
            eye.location.z = -0.205 * max(0, 1 - eye.scale.y / 0.42)
            bones[f"Pupil.{suffix}"].location = (*gaze, 0)
            brow = bones[f"Brow.{suffix}"]
            brow.rotation_euler.z = settings["brows"][index]
            brow.location.y = settings["browHeight"][index]
            bones[f"Flipper.{suffix}"].rotation_euler.z = settings["flippers"][index] + (wave if index == 0 else 0)
            bones[f"FlipperTip.{suffix}"].rotation_euler.z = (wave * 0.42 if index == 0 else 0)
            bones[f"Sprout.{suffix}"].rotation_euler.z = -settings["roll"] * 0.4 + wave * 0.13
        for joint in bones:
            joint.keyframe_insert(data_path="rotation_euler", frame=frame, group=joint.name)
            joint.keyframe_insert(data_path="location", frame=frame, group=joint.name)
            joint.keyframe_insert(data_path="scale", frame=frame, group=joint.name)
        for mesh in mouths:
            for shape in list(mesh.data.shape_keys.key_blocks)[1:]:
                shape.value = float(shape.name == (speech or settings["mouth"]))
                shape.keyframe_insert(data_path="value", frame=frame)
        for mesh in arcs:
            shape = mesh.data.shape_keys.key_blocks["Smile"]
            shape.value = float(settings["smile"])
            shape.keyframe_insert(data_path="value", frame=frame)

    for frame, label in (
        (1, "REST"), (23, "BLINK"), (50, "JOY"), (86, "CARE"),
        (121, "LISTEN"), (151, "THINK"), (180, "SPEECH"), (217, "WAVE"), (260, "REST"),
    ):
        scene.timeline_markers.new(label, frame=frame)

    for frame, settings in (
        (1, ("calm",)), (20, ("calm",)), (23, ("calm", 0.025)), (26, ("calm",)),
        (39, ("calm",)), (50, ("happy",)), (73, ("happy",)),
        (86, ("caring",)), (108, ("caring",)), (121, ("listening",)),
        (139, ("listening",)), (151, ("thinking",)), (170, ("thinking",)),
        (177, ("calm",)), (180, ("calm",)), (217, ("greeting",)),
        (249, ("greeting",)), (260, ("calm",)), (287, ("calm",)),
    ):
        pose(frame, settings[0], blink=settings[1] if len(settings) > 1 else 1,
             gaze=(0.031, 0.046) if settings[0] == "thinking" else (0, 0))
    for frame, key in ((183, "Open"), (188, None), (192, "Round"), (196, "Open"), (203, None), (207, "Open"), (210, None)):
        pose(frame, "calm", speech=key)
    for frame, angle, lift in ((223, 1.0, 0.11), (228, 0.58, 0.056), (234, 1.08, 0.06), (239, 0.62, 0.025), (244, 0.99, 0.014)):
        pose(frame, "greeting", wave=angle, lift=lift)

    rig.animation_data.action.name = "Kiesel | Expression showcase"
    for mesh in (*mouths, *arcs):
        mesh.data.shape_keys.animation_data.action.name = f"Kiesel | {mesh.name} showcase"
    scene.frame_start = 1
    scene.frame_end = 287
    scene.render.fps = 30
    scene.frame_set(1)


def make_studio(scene, collection):
    back = material("Studio | eucalyptus", "637766", 0.93)
    span = 200
    mesh_object("Studio floor", [(-span, -span, 0), (span, -span, 0), (span, span, 0), (-span, span, 0)],
                [(0, 1, 2, 3)], back, collection)
    scene.world = bpy.data.worlds.new("Studio ambient")
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes.get("Background")
    ambient.inputs["Color"].default_value = (*color("b5c4ae"), 1)
    ambient.inputs["Strength"].default_value = 0.24

    def panel(name, location, temperature, power, size):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = power
        data.size = size
        data.color = temperature
        lamp = bpy.data.objects.new(name, data)
        collection.objects.link(lamp)
        lamp.location = location
        lamp.rotation_euler = (Vector((0, 0, 1.0)) - lamp.location).to_track_quat("-Z", "Y").to_euler()

    panel("Key | soft warm box", (-3.7, -4.4, 5.8), (1, 0.91, 0.75), 465, 4.2)
    panel("Fill | soft jade box", (4.3, -2.3, 4.0), (0.74, 0.92, 1), 280, 4.8)
    panel("Rim | soft sun", (1.5, 3.1, 5.1), (1, 0.91, 0.67), 650, 3.2)

    optics = bpy.data.cameras.new("Kiesel portrait")
    camera = bpy.data.objects.new("Kiesel portrait", optics)
    collection.objects.link(camera)
    camera.location = (2.5, -8.4, 3.27)
    camera.rotation_euler = (Vector((0, 0, 1.12)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    optics.type = "ORTHO"
    optics.ortho_scale = 3.86
    scene.camera = camera

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x = 960
    scene.render.resolution_y = 780
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"


def finish_project(scene, rig, model, destination, preview):
    instructions = bpy.data.texts.new("Start here | Kiesel")
    instructions.write(
        "Kiesel • a conversation companion\n\n"
        "Press Space to play the expression reel. Timeline markers locate each pose.\n"
        "Select Kiesel_Rig and use Pose Mode to adjust the body, eyes, brows, flippers and leaves.\n"
        "The four bone collections keep related controls together.\n"
        "Use Shape Keys on Mouth and Tongue to blend Joy, Concern, Think, Open or Round.\n"
        "Smile lid.L and Smile lid.R have a Smile shape. Squash Eye.L and Eye.R vertically as it comes in.\n"
        "The Studio collection holds the camera and lights. The GLB contains the character and showcase animation.\n"
    )
    bpy.ops.object.select_all(action="DESELECT")
    for asset in model.objects:
        asset.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(
        filepath=str(destination / "kiesel.glb"), export_format="GLB", use_selection=True,
        export_animations=True, export_animation_mode="SCENE", export_frame_range=True,
        export_morph=True, export_morph_animation=True, export_morph_normal=False,
        export_vertex_color="MATERIAL", export_optimize_animation_size=True,
        export_anim_scene_split_object=False,
    )
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    scene.frame_set(1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.region_3d.view_perspective = "CAMERA"
                view.region_3d.view_camera_zoom = 8
                view.shading.color_type = "MATERIAL"
                view.overlay.show_overlays = False
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(destination / "kiesel.blend"), compress=True)

    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        scene.frame_set(1)
        scene.render.filepath = str(preview / "kiesel-3d.png")
        bpy.ops.render.render(write_still=True)
        scene.render.film_transparent = True
        bpy.data.objects["Studio floor"].hide_render = True
        scene.render.resolution_percentage = 60
        scene.render.filepath = str(preview / "kiesel-alpha.png")
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path(__file__).parent)
    parser.add_argument("--preview", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    args.output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Kiesel Showcase"
    model = bpy.data.collections.new("Kiesel | character")
    studio = bpy.data.collections.new("Studio | render setup")
    scene.collection.children.link(model)
    scene.collection.children.link(studio)

    body_mat = material("Pebble | speckled sage clay", "abc992", 0.73, vertex_color=True, clay=True)
    limb_mat = material("Limbs | moss clay", "88ae7a", 0.75, vertex_color=True, clay=True)
    leaf_mat = material("Sprout | lime velvet", "acce7c", 0.57, vertex_color=True)
    vein_mat = material("Sprout veins | muted olive", "799c56", 0.64)
    palette = (
        material("Eyes | warm ivory", "f3eccd", 0.31),
        material("Eyes | sage rim", "729474", 0.66),
        material("Eyes | dark olive iris", "4a5e46", 0.29),
        material("Eyes | dark green pupil", "222f28", 0.19),
        material("Eyes | cream highlights", "fff4d8", 0.29),
        material("Face | deep sage", "375c48", 0.65),
        material("Face | peach stone freckles", "9b7968", 0.81),
    )
    mouth_mat = material("Mouth | deep cocoa sage", "343a2a", 0.69)
    tongue_mat = material("Mouth | apricot clay", "d18a70", 0.60)

    rig = make_rig(model)
    skin(make_body(body_mat, model), rig, "Body")
    flippers_and_feet(rig, model, limb_mat)
    add_sprout(rig, model, leaf_mat, vein_mat)
    arcs = add_face(rig, model, palette)
    mouths = (
        mouth_mesh("Mouth", mouth_mat, model, rig),
        mouth_mesh("Tongue", tongue_mat, model, rig, tongue=True),
    )
    pose_showcase(scene, rig, mouths, arcs)
    make_studio(scene, studio)
    finish_project(scene, rig, model, args.output, args.preview)


if __name__ == "__main__":
    main()
