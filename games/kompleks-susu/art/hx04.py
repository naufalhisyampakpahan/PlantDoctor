"""Original HX-04 game mesh, scaled to the existing 3D room. Blender headless."""
import math
import bpy
from pathlib import Path
from mathutils import Vector
from math import radians as R
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
def material(name, rgba, metal, rough):
    m=bpy.data.materials.new(name); m.use_nodes=True
    n=m.node_tree.nodes.get("Principled BSDF")
    n.inputs["Base Color"].default_value=(*rgba,1)
    n.inputs["Metallic"].default_value=metal; n.inputs["Roughness"].default_value=rough
    return m
body=material("Brushed slate steel",(.26,.39,.46),.47,.39)
flange=material("Machined flange",(.29,.34,.37),.62,.35)
hardware=material("Dark zinc hardware",(.115,.135,.14),.54,.44)
base=material("Coated support",(.085,.15,.17),.18,.55)
weld=material("Weld seams",(.2,.26,.28),.38,.54)
def bevel(o,width=.015,segments=2):
    b=o.modifiers.new("Machined edges","BEVEL"); b.width=width;b.segments=segments
    n=o.modifiers.new("Face-weighted normal","WEIGHTED_NORMAL");n.keep_sharp=True
def box(name, center, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1,location=center)
    o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat);bevel(o,.012)
    return o
def tube(name, a, b, radius, mat, segments=48, edge=.009):
    aa,bb=Vector(a),Vector(b);d=bb-aa
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments,radius=radius,depth=d.length,location=(aa+bb)*.5)
    o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat("Z","Y").to_euler()
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth=len(p.vertices)==4 and segments>8
    if edge: bevel(o,edge)
    return o
# Axis is +X; Blender glTF export maps Blender +Z to game +Y and Blender +Y to game -Z.
# The straight shell, wider headers, and shallow domes are distinct silhouettes.
def shell_profile(name, rings, mat, count=64):
    v=[(x,r*math.cos(i*2*math.pi/count),r*math.sin(i*2*math.pi/count))
       for x,r in rings for i in range(count)]
    faces=[(k*count+i,k*count+(i+1)%count,(k+1)*count+(i+1)%count,(k+1)*count+i)
           for k in range(len(rings)-1) for i in range(count)]
    faces.append(tuple(range(count-1,-1,-1)));faces.append(tuple(range((len(rings)-1)*count,len(rings)*count)))
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],faces);m.update()
    ob=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(ob);m.materials.append(mat)
    for p in m.polygons:p.use_smooth=len(p.vertices)==4
    return ob
if __name__=="__main__":
    shell_profile("Rounded pressure shell",[(-.88,.39),(-.84,.44),(-.76,.48),(-.66,.50),(.66,.50),(.76,.48),(.84,.44),(.88,.39)],body)
    for s in [-1,1]:
        tube("Header flange",(s*.755,0,0),(s*.856,0,0),.524,flange)
        tube("Gasket seam",(s*.851,0,0),(s*.863,0,0),.517,hardware,48,.002)
        if s<0:
            shell_profile("Left dished head",[(-.983,.02),(-.965,.20),(-.934,.36),(-.896,.442),(-.859,.465)],body)
        else:
            shell_profile("Right dished head",[(.859,.465),(.896,.442),(.934,.36),(.965,.20),(.983,.02)],body)
        for i in range(10):
            a=(i+.5)*math.tau/10
            y,z=.487*math.cos(a),.487*math.sin(a)
            tube("Hex flange bolt",(s*.858,y,z),(s*.891,y,z),.029,hardware,6,.003)
    for x in [-.48,.48]:
        tube("Saddle wear band",(x-.042,0,0),(x+.042,0,0),.507,weld)
        box("Saddle crossbar",(x,0,-.46),(.22,.68,.14),base)
        box("Saddle upright",(x,0,-.76),(.17,.42,.65),base)
        box("Anchor footplate",(x,0,-1.07),(.37,.69,.066),hardware)
        for y in [-.27,.27]:
            tube("Foundation bolt",(x,y,-1.075),(x,y,-1.02),.031,flange,6,.002)
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from nozzles import nozzle
    for name in ["hxFeed","hxProduct","hxCooling","hxReturn"]:
        nozzle(name,tube,body,flange,origin=(-.02,1.12,-.77))
    out=Path(__file__).resolve().parent
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"HX-04.blend"))
    bpy.ops.export_scene.gltf(filepath=str(out/"HX-04.glb"),export_format="GLB",export_apply=True)
