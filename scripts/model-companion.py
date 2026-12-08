"""Build the portfolio companion with Blender 4.3+.

blender -b -t 2 -P scripts/model-companion.py
"""
import math
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
root_dir = Path(__file__).resolve().parents[1]


def material(name, color, roughness=0.7):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = roughness
    return mat


skin = material("Warm ochre clay", (.47, .209, .118))
warm = material("Ear and lip", (.35, .108, .070))
blush = material("Lower lip", (.51, .184, .121))
hair = material("Black brown hair", (.028, .019, .019), .55)
hair_light = material("Swept hair", (.059, .038, .033), .59)
beard = material("Short beard", (.073, .039, .028), .83)
white = material("Eye and stitching", (.66, .555, .410))
iris = material("Dark brown eyes", (.044, .020, .016), .4)
ink = material("Pupil", (.008, .006, .008), .35)
light = material("Eye glint", (.89, .83, .66), .31)
maroon = material("Mulberry field jacket", (.252, .038, .052))
maroon_light = material("Piping and cuffs", (.342, .067, .082))
maroon_dark = material("Jacket shade", (.126, .019, .036))
olive = material("Moss canvas trousers", (.167, .186, .112))
olive_dark = material("Moss canvas seams", (.090, .108, .072))
ochre = material("Copper boot leather", (.232, .100, .053))
sole = material("Dark boot sole and shoulder strap", (.059, .048, .039))
sand = material("Brass and bone", (.61, .447, .216), .55)
charcoal = material("Shirt and pocket recorder", (.043, .061, .062))
lime = material("Lichen green indicator", (.61, .77, .231), .52)


def attach(obj, parent):
    if parent is not None:
        bpy.context.view_layer.update()
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def pivot(name, xyz, parent=None):
    node = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(node)
    node.location = xyz
    return attach(node, parent)


def surface(name, vertices, faces, mat, parent, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = smooth
    return attach(obj, parent)


def rings(name, rows, mat, parent, sides=24, polish=True):
    """Rows describe z, x center, y center, half width and depth."""
    vertices = [(x + rx * math.sin(i * math.tau / sides),
                 y - ry * math.cos(i * math.tau / sides), z)
                for z, x, y, rx, ry in rows for i in range(sides)]
    faces = [tuple(reversed(range(sides)))]
    faces.extend(tuple(base + n for n in (i, (i+1) % sides, (i+1) % sides + sides, i+sides))
                 for base in range(0, len(vertices)-sides, sides) for i in range(sides))
    faces.append(tuple(range(len(vertices)-sides, len(vertices))))
    obj = surface(name, vertices, faces, mat, parent)
    if polish:
        subdivision = obj.modifiers.new("Rounded tailoring", "SUBSURF")
        subdivision.levels = 1
    return obj


def oval(name, loc, scale, mat, parent, rotation=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    if rotation:
        obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return attach(obj, parent)


def line(name, points, width, mat, parent, radii=None):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 5
    curve.bevel_depth = width
    curve.bevel_resolution = 2
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for index, (point, location) in enumerate(zip(spline.bezier_points, points)):
        point.co = location
        point.handle_left_type = point.handle_right_type = "AUTO"
        if radii:
            point.radius = radii[index]
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return attach(obj, parent)


frame = pivot("Companion", (0, 0, 0))
hips = pivot("Hips", (0, 0, 1.02), frame)
chest = pivot("Chest", (0, 0, 1.18), hips)
head = pivot("Head", (0, .005, 1.79), chest)

rings("Trouser seat", [
    (.89, 0, .02, .195, .133), (.95, 0, .021, .226, .153),
    (1.07, 0, .005, .24, .165), (1.20, 0, 0, .215, .145),
], olive, hips)
rings("Tailored field jacket", [
    (1.05, 0, .01, .217, .151), (1.09, 0, .008, .235, .163),
    (1.24, 0, .006, .228, .172), (1.43, 0, .010, .261, .185),
    (1.57, 0, .018, .292, .172), (1.65, 0, .018, .298, .131),
    (1.71, 0, .018, .181, .103), (1.72, 0, .012, .126, .091),
], maroon, chest)
oval("Neck", (0, .009, 1.764), (.102, .095, .143), skin, chest)
oval("Undershirt", (0, -.119, 1.636), (.090, .034, .080), charcoal, chest)
for sign in (-1, 1):
    line("Raised collar", [(sign*.020, -.155, 1.586), (sign*.10, -.117, 1.633),
        (sign*.134, -.068, 1.720), (sign*.106, .010, 1.743)], .028, maroon_light, chest, [.45, 1, .95, .66])
    line("Upper sleeve piping", [(sign*.129, -.078, 1.689), (sign*.201, -.089, 1.665),
        (sign*.268, -.094, 1.628)], .008, sand, chest, [.3, .85, .60])
line("Zip", [(0, -.150, 1.087), (0, -.172, 1.287), (0, -.171, 1.467),
    (0, -.153, 1.596)], .008, maroon_dark, chest)
line("Zip pull", [(0, -.16, 1.568), (.013, -.168, 1.527)], .012, sand, chest, [.78, .72])
line("Hem seam", [(-.184, -.084, 1.094), (0, -.157, 1.089),
    (.184, -.084, 1.094)], .011, maroon_dark, chest, [.4, .95, .4])
line("Field bag strap", [(-.205, -.079, 1.649), (-.117, -.151, 1.518),
    (.004, -.181, 1.398), (.134, -.139, 1.245), (.219, -.044, 1.157)], .023, sole, chest)
line("Strap edge", [(-.191, -.099, 1.646), (-.107, -.169, 1.526),
    (.012, -.201, 1.401), (.148, -.154, 1.255), (.232, -.057, 1.162)], .004, sand, chest,
    [.6, .9, .9, .9, .55])
oval("Field recorder", (.147, -.129, 1.414), (.060, .034, .073), charcoal, chest, (0, -.28, 0))
oval("Recorder light", (.148, -.161, 1.444), (.021, .007, .013), lime, chest)

for sign, side in ((-1, "L"), (1, "R")):
    arm = pivot("Arm" + side, (sign*.262, .009, 1.625), chest)
    fore = pivot("Forearm" + side, (sign*.365, -.005, 1.339), arm)
    hand = pivot("Hand" + side, (sign*.392, -.017, 1.100), fore)
    rings("Sleeve", [
        (1.313, sign*.363, 0, .084, .082), (1.377, sign*.350, .009, .090, .09),
        (1.522, sign*.304, .011, .109, .103), (1.616, sign*.268, .013, .111, .099),
        (1.672, sign*.245, .011, .084, .081),
    ], maroon, arm)
    rings("Fore sleeve", [
        (1.104, sign*.390, -.013, .057, .061), (1.150, sign*.389, -.010, .073, .070),
        (1.253, sign*.377, -.006, .080, .082), (1.337, sign*.365, 0, .088, .087),
        (1.374, sign*.358, .006, .082, .081),
    ], maroon, fore)
    rings("Cuff", [(1.097, sign*.392, -.015, .063, .064),
        (1.148, sign*.389, -.011, .069, .068)], maroon_light, fore, polish=False)
    oval("Palm", (sign*.394, -.023, 1.059), (.058, .046, .073), skin, hand)
    oval("Curled fingers", (sign*.402, -.038, 1.020), (.049, .033, .044), skin, hand)
    oval("Thumb", (sign*.358, -.052, 1.050), (.023, .025, .048), skin, hand, (0, sign*.34, 0))

    leg = pivot("Leg" + side, (sign*.123, .013, 1.025), hips)
    shin = pivot("Shin" + side, (sign*.136, -.006, .578), leg)
    foot = pivot("Foot" + side, (sign*.153, .014, .165), shin)
    rings("Trouser thigh", [
        (.537, sign*.137, -.013, .092, .099), (.651, sign*.136, -.008, .108, .104),
        (.809, sign*.127, .013, .116, .124), (.975, sign*.119, .020, .124, .117),
        (1.078, sign*.119, .013, .117, .104),
    ], olive, leg)
    rings("Trouser lower leg", [
        (.175, sign*.153, .015, .075, .082), (.224, sign*.150, .018, .089, .087),
        (.350, sign*.145, .018, .089, .093), (.520, sign*.139, -.010, .103, .106),
        (.618, sign*.135, -.012, .102, .103),
    ], olive, shin)
    line("Trouser seam", [(sign*.204, -.056, .219), (sign*.205, -.061, .291),
        (sign*.214, -.078, .421), (sign*.215, -.081, .545)], .006, olive_dark, shin, [.45, .85, .9, .4])
    rings("Leather trail boot", [
        (.040, sign*.156, -.042, .101, .158), (.076, sign*.156, -.044, .107, .168),
        (.116, sign*.154, -.045, .101, .170), (.151, sign*.154, -.014, .086, .131),
        (.194, sign*.153, .014, .084, .087), (.232, sign*.153, .015, .075, .078),
    ], ochre, foot)
    rings("Vibram-style profile", [
        (.015, sign*.156, -.045, .094, .150), (.031, sign*.156, -.044, .105, .167),
        (.060, sign*.156, -.045, .107, .173), (.074, sign*.156, -.044, .102, .167),
    ], sole, foot)
    for y, z in [(-.123, .163), (-.102, .181), (-.081, .194)]:
        line("Lace", [(sign*.154-.04, y+.012, z-.01), (sign*.154, y-.007, z+.005),
            (sign*.154+.04, y+.012, z-.01)], .006, sand, foot, [.6, 1, .6])

# Profile rings give the head its tapered jaw, broad temples and curved forehead.
face_rows = [
    (1.763, 0, -.005, .057, .078), (1.784, 0, -.019, .100, .106),
    (1.832, 0, -.018, .134, .132), (1.891, 0, -.009, .154, .147),
    (1.954, 0, .003, .168, .159), (2.026, 0, .011, .171, .160),
    (2.094, 0, .024, .157, .149), (2.147, 0, .029, .127, .120),
    (2.178, 0, .029, .076, .084), (2.190, 0, .022, .033, .040),
]
rings("Face", face_rows, skin, head, sides=40)

# Beard patch follows the jaw contour, leaving the upper cheeks and smile open.
limits = [1.859, 1.847, 1.854, 1.878, 1.906, 1.940, 1.994]
beard_vertices = []
for row in range(6):
    p = row / 5
    for i in range(33):
        u = (i-16)/16
        a = u*1.67
        level = abs(u)*6
        low = min(int(level), 5)
        top = limits[low] + (limits[low+1]-limits[low])*(level-low)
        z = 1.783 + (top - 1.783)*p
        a_row, b_row = next((a0, b0) for a0, b0 in zip(face_rows, face_rows[1:]) if a0[0] <= z <= b0[0])
        f = (z-a_row[0])/(b_row[0]-a_row[0])
        _, _, y, rx, ry = [a0 + (b0-a0)*f for a0, b0 in zip(a_row, b_row)]
        beard_vertices.append(((rx + .0005)*math.sin(a), y-(ry+.002)*math.cos(a), z))
surface("Jaw stubble", beard_vertices,
    [(v,v+1,v+34,v+33) for v in range(165) if v%33 < 32], beard, head)

for sign in (-1, 1):
    oval("Ear", (sign*.167, .012, 1.952), (.035, .044, .062), skin, head, (0, sign*.17, 0))
    oval("Concha", (sign*.186, -.020, 1.954), (.016, .012, .033), warm, head)
    oval("Eye white", (sign*.070, -.133, 1.982), (.034, .015, .016), white, head, (0, sign*.06, sign*.33))
    oval("Iris", (sign*.066, -.147, 1.981), (.014, .007, .013), iris, head)
    oval("Pupil", (sign*.066, -.152, 1.981), (.007, .003, .008), ink, head)
    oval("Catchlight", (sign*.066-.0035, -.155, 1.986), (.003, .0015, .003), light, head)
    line("Upper eyelid", [(sign*.039,-.146,1.979), (sign*.069,-.151,1.994),
        (sign*.101,-.131,1.982)], .005, beard, head, [.4,.84,.4])
    line("Brow", [(sign*.036, -.146, 2.017), (sign*.067,-.144,2.028),
        (sign*.099,-.130,2.019), (sign*.115,-.114,2.013)], .012, hair, head, [.52,.96,.74,.27])
    line("Mustache", [(0,-.175,1.891), (sign*.028,-.167,1.898),
        (sign*.057,-.155,1.886)], .010, beard, head, [.54,.9,.28])
oval("Nose bridge", (0,-.144,1.969), (.024,.024,.047), skin, head, (.3,0,0))
oval("Nose tip", (0,-.170,1.932), (.033,.027,.024), skin, head)
for sign in (-1, 1):
    oval("Nostril", (sign*.020,-.178,1.917), (.012,.013,.008), warm, head)
line("Closed smile", [(-.052,-.147,1.870), (-.026,-.155,1.858), (0,-.164,1.856),
    (.025,-.155,1.858), (.052,-.149,1.873)], .006, warm, head, [.33,.7,1,.7,.33])
line("Lower lip", [(-.028,-.152,1.854), (0,-.164,1.850), (.028,-.153,1.855)],
    .006, blush, head, [.23,1,.23])

def scalp(theta, fraction):
    front = max(0, math.cos(theta))
    back = max(0, -math.cos(theta))
    extent = 1.77 - .66*front + .46*back + .055*math.sin(3*theta)
    phi = .025 + (extent-.025)*fraction
    return (math.sin(theta)*math.sin(phi)*.183 - .016*front*math.sin(phi)**2,
            .025-math.cos(theta)*math.sin(phi)*.167, 2.069+math.cos(phi)*.171)

scalp_vertices = [scalp(math.tau * i / 48, j / 12) for j in range(13) for i in range(48)]
scalp_faces = [tuple(reversed(range(48)))]
scalp_faces += [(base+i, base+(i+1)%48, base+(i+1)%48+48, base+i+48)
                for base in range(0, 48*12, 48) for i in range(48)]
scalp_object = surface("Sculpted hair cap", scalp_vertices, scalp_faces, hair, head)
# Hair panels are written crown to rim. Flip their normals to face away from the scalp.
scalp_object.data.flip_normals()
for i in range(12):
    start = -.92 + i*.146
    strand = []
    for j in range(10):
        u = j/9
        theta = start+u*(1.17+.22*math.sin(i*.41))
        x,y,z = scalp(theta, .88-.67*math.sin(u*math.pi)+.06*u)
        strand.append((x*1.025, .025+(y-.025)*1.035, 2.069+(z-2.069)*1.033))
    line("Comb line", strand, .008 if i%3 else .010, hair_light if i%3 == 1 else hair, head,
        [.25,.65,1,1,1,1,.87,.76,.44,.15])
for sign in (-1, 1):
    line("Sideburn", [(sign*.153, -.046, 2.075), (sign*.165, -.054, 2.026),
        (sign*.160, -.060, 1.975)], .018, hair, head, [1,.92,.22])

# Merge detail meshes by pivot and material to limit draw calls at runtime.
for bone in [frame, hips, chest, head, *[obj for obj in bpy.data.objects if obj.name.startswith(("Arm", "Forearm", "Hand", "Leg", "Shin", "Foot")) and obj.type == "EMPTY"]]:
    batches = {}
    for obj in list(bone.children):
        if obj.type in {"MESH", "CURVE"}:
            batches.setdefault(obj.data.materials[0].name, []).append(obj)
    for name, objects in batches.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.convert(target="MESH")
        if len(objects) > 1:
            bpy.ops.object.join()
        bpy.context.object.name = f"{bone.name} - {name}"

out = root_dir / "public/media/ashidu-companion.glb"
detail = [obj for obj in bpy.data.objects if obj.type == "MESH"]
for obj in detail:
    simplifier = obj.modifiers.new("Web mesh", "DECIMATE")
    simplifier.ratio = .53 if obj.parent == head else .38
bpy.ops.export_scene.gltf(filepath=str(out), export_apply=True, export_yup=True)

# The software renderer uses the same model with fewer triangles.
for obj in detail:
    obj.modifiers["Web mesh"].ratio = .21 if obj.parent == head else .11
bpy.ops.export_scene.gltf(filepath=str(out.with_name("companion-low.glb")), export_apply=True, export_yup=True)
for obj in detail:
    obj.modifiers.remove(obj.modifiers["Web mesh"])

# A rendered pose is used only on systems without WebGL.
bpy.context.scene.render.engine = "CYCLES"
bpy.context.scene.cycles.samples = 40
bpy.context.scene.cycles.use_denoising = False
bpy.context.scene.world = bpy.data.worlds.new("Ambient")
bpy.context.scene.world.color = (.22,.22,.22)
for name, pos, energy, size, color in [
    ("Key", (-3,-4,6), 380, 3.4, (1,.85,.69)),
    ("Fill", (4,-3,4), 230, 3.8, (.79,.90,1)),
    ("Edge", (1,3,4), 285, 2.8, (.87,1,.62)),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    lamp = bpy.context.object
    lamp.name = name
    lamp.data.energy, lamp.data.shape, lamp.data.size, lamp.data.color = energy, "DISK", size, color
    lamp.rotation_euler = (Vector((0,0,1.05))-lamp.location).to_track_quat("-Z","Y").to_euler()

bpy.ops.object.camera_add(location=(.65,-6.2,2.25))
camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.68
camera.rotation_euler = (Vector((0,0,1.08))-camera.location).to_track_quat("-Z","Y").to_euler()
bpy.context.scene.camera = camera
bpy.context.scene.render.resolution_x = 384
bpy.context.scene.render.resolution_y = 384
bpy.context.scene.render.resolution_percentage = 100
bpy.context.scene.render.film_transparent = True
bpy.context.scene.render.image_settings.file_format = "WEBP"
bpy.context.scene.render.image_settings.color_mode = "RGBA"
bpy.context.scene.render.image_settings.quality = 88
bpy.context.scene.render.filepath = str(out.with_name("companion-still.webp"))
bpy.ops.render.render(write_still=True)
