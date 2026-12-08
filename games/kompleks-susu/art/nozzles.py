"""Common art/game mating coordinates. face is the gasket plane; out points away from the machine."""
import json
from pathlib import Path
from mathutils import Vector

PORTS=json.loads(Path(__file__).with_name("ports.json").read_text())
def nozzle(name, tube, metal, ring, origin=(0,0,0)):
    port=PORTS[name]
    face=Vector(port["face"])
    out=Vector(port["out"])
    root=Vector(port["root"])
    seat=face-out*.105
    def convert(v):
        x,y,z=v-Vector(origin)
        return x,-z,y
    near=face-out*.014
    if (root-seat).cross(out).length > .001:
        joint=seat-out*.025
        tube(name+" cast neck", convert(root), convert(joint),port["bore"]+.016,metal,32,.005)
    else:
        joint=root
    tube(name+" straight nozzle collar",convert(joint),convert(near),port["bore"]+.017,metal,32,.006)
    tube(name+" machine flange",convert(face-out*.048),convert(face-out*.004),port["rim"],ring,40,.005)
