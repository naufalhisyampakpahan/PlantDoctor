"""Blender source for the TK tanks and P-04 in game coordinates. No external assets."""
import sys, math
from pathlib import Path
from mathutils import Matrix
sys.path.insert(0,str(Path(__file__).resolve().parent))
from hx04 import bpy,material,box,tube,shell_profile,bevel,hardware,flange
from nozzles import nozzle
paint=material("Slate enamel",(.15,.25,.29),.24,.51)
motor=material("Blue motor enamel",(.075,.177,.235),.29,.56)
steel=material("Formed stainless",(.38,.44,.48),.44,.44)
rim=material("Satin weld bead",(.31,.37,.39),.39,.5)
gold=material("Brass valve trim",(.36,.25,.105),.36,.54)
cool=material("Process water blue",(.065,.202,.237),.33,.48)
def tank(x,y,code,port):
    shape=[(.27,.08),(.31,.34),(.39,.51),(.48,.64),(.52,.68),(1.73,.68),(1.86,.65),(1.97,.54),(2.035,.34),(2.06,.08)]
    o=shell_profile(code+" formed shell",shape,steel);o.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation(-math.pi/2,4,'Y')
    for z in [.54,1.72]:
        tube(code+" shell seam",(x,y,z-.012),(x,y,z+.012),.683,rim,64,.004)
    for a in [math.pi/6,math.pi*5/6,math.pi*3/2]:
        px=x+math.cos(a)*.51;py=y+math.sin(a)*.51
        box(code+" support",(px,py,.26),(.16,.20,.48),paint)
        box(code+" foot",(px,py,.039),(.26,.26,.06),hardware)
    # Bolted manway, hinge and handle instead of a smooth cap on a smooth drum.
    hx=x-.14; hy=y-.04
    tube(code+" manway neck",(hx,hy,1.98),(hx,hy,2.115),.245,steel,48,.014)
    tube(code+" manway cover",(hx,hy,2.099),(hx,hy,2.158),.278,flange,48,.012)
    for i in range(8):
        a=i*math.tau/8; xx=hx+.241*math.cos(a); yy=hy+.241*math.sin(a)
        tube(code+" manway bolt",(xx,yy,2.153),(xx,yy,2.177),.025,hardware,6,.003)
    for xx in [hx-.073,hx+.073]:
        tube(code+" handle post",(xx,hy,2.147),(xx,hy,2.224),.018,hardware,16,.006)
    tube(code+" grab handle",(hx-.073,hy,2.224),(hx+.073,hy,2.224),.018,hardware,16,.006)
    tube(code+" vent neck",(x+.36,y,1.92),(x+.36,y,2.185),.046,steel,24,.005)
    tube(code+" vent hood",(x+.36,y,2.16),(x+.36,y,2.214),.080,flange,24,.009)
    nozzle(port,tube,steel,flange)
    # External chamber with two actual branches into the tank's front quarter.
    signed_x=x-.525
    for zz in [.645,1.615]:
        tube(code+" level branch",(signed_x,y-.34,zz),(signed_x,-.17,zz),.035,steel,24,.005)
        tube(code+" gauge union",(signed_x,-.12,zz),(signed_x,-.158,zz),.050,flange,24,.006)
    tube(code+" bypass chamber",(signed_x,-.158,.593),(signed_x,-.158,1.677),.049,steel,24,.006)
    box(code+" level strip guard",(signed_x,-.197,1.13),(.106,.065,.925),paint)
    for zz in [.592,1.666]:
        tube(code+" chamber cap",(signed_x,-.158,zz-.018),(signed_x,-.158,zz+.018),.054,flange,16,.004)
    for a in [math.pi/6,math.pi*5/6,math.pi*3/2]:
        px=x+math.cos(a)*.51;py=y+math.sin(a)*.51
        for d in [-.092,.092]:
            tube(code+" foot anchor",(px+d,py,.049),(px+d,py,.079),.022,hardware,6,.004)
tank(-2.85,.65,"TK-01","feed")
tank(6,.69,"TK-02","product")

y=.73; z=.57
graphite=material("Graphite skid powder coat",(.075,.108,.12),.28,.67)
gasket=material("Dark graphite seam",(.065,.075,.078),.16,.77)
plate=material("Motor badge",(.54,.55,.49),.54,.46)
box("Grouted inertia slab",(2.58,y,.066),(1.67,.80,.13),graphite)
for side in [-1,1]:
    yy=y+side*.283
    box("Rolled steel rail",(2.58,yy,.167),(1.59,.133,.138),paint)
    for xx in [1.88,3.26]:
        tube("Skid anchor stud",(xx,yy,.223),(xx,yy,.253),.029,hardware,6,.003)

# Longitudinal cast fins and perforated rear fan guard, not rings on a capped tube.
tube("Motor barrel",(1.94,y,z),(2.48,y,z),.232,motor,48,.012)
tube("Rear fan bell lip",(1.86,y,z),(1.99,y,z),.255,motor,48,.010)
tube("Recessed fan guard",(1.857,y,z),(1.879,y,z),.226,graphite,40,.004)
for iz in range(-5,6):
    zz=iz*.034
    half=math.sqrt(.207**2-zz*zz)
    box("Pressed fan grille",(1.853,y,z+zz),(.016,half*2,.016),paint)
tube("Motor drive end bracket",(2.43,y,z),(2.54,y,z),.244,motor,48,.010)
for i in range(18):
    a=(i+.5)*math.tau/18
    if math.sin(a)<-.64: continue
    fin=box("Longitudinal cooling fin",(2.217,y+math.cos(a)*.238,z+math.sin(a)*.238),(.428,.067,.019),motor)
    fin.rotation_euler.x=a
for yy in [y-.16,y+.16]:
    box("Cast motor foot",(2.226,yy,.306),(.53,.15,.151),motor)
box("Motor terminal box base",(2.21,y,.795),(.235,.207,.087),motor)
box("Motor terminal box cover",(2.21,y,.852),(.253,.220,.043),paint)
box("Nameplate",(2.19,y-.252,.58),(.133,.014,.075),plate)
tube("Coupling guard",(2.53,y,z),(2.72,y,z),.155,gold,32,.018)
tube("Guard seam",(2.67,y,z),(2.69,y,z),.161,graphite,32,.005)
box("Coupling guard foot",(2.61,y,.325),(.145,.16,.236),graphite)

# Asymmetric volute swells into its tangential top discharge.
def volute(name, rings, mat):
    n=48;vs=[];fs=[]
    for xx,scale in rings:
        for j in range(n):
            a=math.tau*j/n
            swelling=.055*max(0,math.cos(a-1.92))**3
            radius=(.251+swelling)*scale
            vs.append((xx,y+math.cos(a)*radius,z+math.sin(a)*radius))
    for k in range(len(rings)-1):
        for j in range(n):
            step=(j+1)%n
            fs.append((k*n+j,k*n+step,(k+1)*n+step,(k+1)*n+j))
    fs.extend([tuple(range(n-1,-1,-1)),tuple(range((len(rings)-1)*n,len(rings)*n))])
    m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);m.materials.append(mat)
    for face in m.polygons: face.use_smooth=len(face.vertices)==4

volute("Cast asymmetric volute",[(2.70,.68),(2.745,.88),(2.82,1.00),(2.93,1.00),(2.974,.88)],cool)
tube("Split gasket",(2.963,y,z),(2.980,y,z),.257,gasket,48,.003)
tube("Recessed front cover",(2.980,y,z),(3.039,y,z),.251,cool,48,.009)
for i in range(8):
    a=i*math.tau/8
    yy=y+.225*math.cos(a);zz=z+.225*math.sin(a)
    tube("Cover washer",(3.031,yy,zz),(3.045,yy,zz),.030,flange,16,.003)
    tube("Hex cover bolt",(3.044,yy,zz),(3.067,yy,zz),.020,hardware,6,.003)
tube("Bellmouth boss",(3.011,y,z),(3.13,y,z),.146,cool,40,.015)
box("Volute cast foot",(2.90,y,.289),(.30,.37,.17),cool)
for name in ["pumpSuction","pumpDischarge"]:
    nozzle(name,tube,cool,flange)

# Independent local starter: compact enclosure, planted on a mounting post.
box("Starter floor plate",(2.55,.196,.044),(.30,.31,.074),graphite)
box("Starter post",(2.55,.245,.612),(.10,.099,1.14),paint)
box("Starter enclosure",(2.55,.241,1.387),(.44,.207,.394),paint)
box("Starter hinged face",(2.55,.135,1.389),(.425,.042,.371),motor)
for zz in [1.233,1.541]:
    tube("Panel mounting screw",(2.725,.118,zz),(2.725,.108,zz),.014,hardware,12,.002)
tube("Starter local indicator",(2.41,.116,1.50),(2.41,.105,1.50),.021,gold,20,.003)
out=Path(__file__).resolve().parent
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Field-machinery.blend"))
bpy.ops.export_scene.gltf(filepath=str(out/"Field-machinery.glb"),export_format="GLB",export_apply=True)
