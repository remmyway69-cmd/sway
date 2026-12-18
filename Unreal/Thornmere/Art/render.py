# blender -b -t 8 -P Art/render.py -- /tmp/valley.png
import bpy, math, random, sys
from math import cos,sin,pi,tau
from mathutils import Vector, Euler
random.seed(179)
r=random.random
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
v=[]; fs=[]; ids=[]; mats={}
def mat(c):
    if c not in mats:
        m=bpy.data.materials.new(c); m.use_nodes=True
        sh=m.node_tree.nodes.get('Principled BSDF')
        sh.inputs['Base Color'].default_value=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        sh.inputs['Roughness'].default_value=.87
        mats[c]=m
    return list(mats).index(c)
def poly(points,faces,c):
    j=len(v);v.extend([tuple(Vector(p)+origin) for p in points])
    for f in faces: fs.append(tuple(i+j for i in f));ids.append(mat(c))
def box(x,y,z,w,d,h,c,ang=(0,0,0)):
    m=Euler(ang).to_matrix()
    poly([m@Vector((a*w/2,b*d/2,t*h/2))+Vector((x,y,z)) for t in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(3,2,1,0),(4,5,6,7)]+[(k,(k+1)%4,(k+1)%4+4,k+4) for k in range(4)],c)
def cyl(x,y,z,w,top,h,c,n=12):
    poly([(x+a*cos(i*tau/n),y+a*sin(i*tau/n),z+t*h) for t,a in enumerate([w,top]) for i in range(n)],[list(reversed(range(n))),list(range(n,2*n))]+[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)],c)
def pick(*a):return random.choice(a)
stone='a79b87'; timber='502f1d'; dark='281e18'; gold='ebb34a'; white='fff0c5'; red='ad4227'; blue='385571'; grey='706457'; pale='d6c2a2'
def beam(a,b,width,c):
    delta=Vector(b)-Vector(a)
    box(*((Vector(a)+Vector(b))/2),width,width,delta.length,c,delta.to_track_quat('Z','Y').to_euler())
def flag(x,y,z):
    cyl(x,y,z,.05,.04,2.3,timber,8);cyl(x,y,z+2.3,.1,.01,.23,gold,8)
    box(x+.64,y,z+1.78,1.3,.06,.85,'a32025');box(x+.34,y-.045,z+1.78,.11,.07,.84,gold);box(x+.34,y-.045,z+1.78,.55,.07,.1,gold)
def barrel(x,y,z=0,h=.83):
    cyl(x,y,z,.32,.32,h,'9a5c30',10)
    for f in [.17,.81]:cyl(x,y,z+f*h,.34,.34,.065,dark)
def house(x,y,w,d,h,rise,roof,plaster='f0d7a2',chim=True):
    box(x,y,h/2,w,d,h,plaster);box(x,y,.26,w+.1,d+.1,.52,grey)
    E=w/2;F=d/2;H=h+rise
    poly([(x+a,y+b,z) for a in [-E,E] for b,z in [(-F,h),(F,h),(0,H)]],[(2,1,0),(3,4,5),(0,3,5,2),(1,2,5,4)],plaster)
    for i in range(5):
        X=x-E+i*w/4
        for Y in (y-F-.035,y+F+.035):box(X,Y,h*.51,.105,.13,h,timber)
    for i in range(5):
        Y=y-F+i*d/4;L=h+rise*(1-abs(i-2)/2)
        box(x+E+.05,Y,L/2,.13,.12,L,timber)
    for z in [.52,h,h*.56]:
        box(x,y-F-.06,z,w+.1,.13,.14,timber);box(x+E+.06,y,z,.13,d+.12,.14,timber)
    for sg in [-1,1]:
        beam((x+E+.08,y,h+.05),(x+E+.08,y+sg*F*.54,h+rise*.47),.115,timber)
    for i in range(4):
        X=x-E+w*(i+.5)/4
        for z in ([h*.78,h*.35] if h>3.6 else [h*.68]):
            if i==1 and z<h*.5:continue
            box(X,y-F-.11,z,.54,.11,.86,timber);box(X,y-F-.18,z,.37,.03,.62,pick('f9af47','eab74c','362721'))
            box(X,y-F-.205,z,.05,.045,.63,timber);box(X,y-F-.205,z,.42,.045,.065,timber)
            box(X,y-F-.15,z-.45,.74,.26,.105,timber)
    box(x-w/8,y-F-.18,.92,.94,.2,1.84,dark)
    for i in range(5):box(x-w/8+(i-2)*.157,y-F-.3,.83,.14,.06,1.63,'805132')
    box(x-w/8,y-F-.45,.1,1.14,.73,.2,stone)
    a=math.atan2(rise,F); length=math.hypot(F,rise)+.39
    for sg in [-1,1]:
        for j in range(11):
            t=(j+.5)*length/11
            box(x,y+sg*t*cos(a),H-t*sin(a),w+.65,length/11+.04,.14,roof,(-sg*a,0,0))
            box(x,y+sg*(t+length/22)*cos(a),H-(t+length/22)*sin(a)+.05,w+.65,.05,.085,roof,(-sg*a,0,0))
        for end in (-1,1):beam((x+end*(E+.3),y,H),(x+end*(E+.3),y+sg*length*cos(a),H-length*sin(a)),.15,timber)
    box(x,y,H+.11,w+.84,.22,.2,roof)
    if chim:
        box(x+E*.59,y+.36,H,.53,.57,2,grey);box(x+E*.59,y+.36,H+.91,.72,.75,.21,stone)
def tower(x,y,h,rad,roof=blue):
    cyl(x,y,0,rad*1.09,rad*.91,h,stone,14)
    for i in range(10):
        a=i*tau/10
        box(x+cos(a)*rad*.966,y+sin(a)*rad*.966,h-.95,.12,.27,1.05,dark,(0,0,a))
    for t in [.15,.71,.95]:cyl(x,y,h*t,rad*1.10,rad*1.1,.16,pale,14)
    if roof:
        for j in range(7):cyl(x,y,h+j*.47,rad*(1.28-.174*j),rad*(1.06-.174*j),.54,roof,14)
        cyl(x,y,h+3.25,.12,.02,.47,gold,10)
    else:
        for j in range(10):box(x+rad*.9*cos(tau*j/10),y+rad*.9*sin(tau*j/10),h+.27,.52,.45,.62,pale,(0,0,tau*j/10))
def fence(x,y,n=7):
    for i in range(n):box(x+i*.98,y,.45,.12,.12,.9,timber)
    for z in [.32,.68]:box(x+(n-1)*.49,y,z,(n-1)*.98+.08,.11,.12,'95673e')
def stall(x,y,c):
    for i in [-1,1]:
        for j in [-1,1]:box(x+i*1.3,y+j*.82,1.1,.12,.12,2.2,timber)
    for i in range(7):
        for j in [-1,1]:box(x+(i-3)*.45,y+j*.58,2.29,.45,1.32,.12,white if i%2 else c,(-j*.42,0,0))
        box(x+(i-3)*.45,y-1.17,1.91,.45,.1,.34,white if i%2 else c)
    box(x,y-.55,.48,2.64,1,.96,'925830')
    for i in range(14):cyl(x+(i-7)*.17,y-.68,1,.14,.09,.17,pick('b94b22','98a438',gold))
def pine():
    cyl(0,0,0,.22,.08,6,timber)
    for i in range(6):
        cyl(0,0,1+i*.87,2.07-i*.25,.02,2.53-.12*i,['1c473b','24533d','266043','346f40','448047','628c41'][i],10)
def oak(pal):
    cyl(0,0,0,.34,.13,4,timber,9)
    for i in range(24):
        a=i*2.4;d=2*r();x=cos(a)*d;y=sin(a)*d;z=4.9+r()*1.1-d*.6
        if i%3==0:beam((0,0,1.6),(x,y,z),.18,timber)
        s=.9+r()*.73
        coords=[]
        for j in range(5):
            for k in range(8):
                t=k*pi/4+j*.27;rr=s*(.85+.26*r())*max(.025,sin(j*pi/4))
                coords.append((x+rr*cos(t),y+rr*sin(t),z-s*cos(j*pi/4)))
        for j in range(4):
            for k in range(8):
                a=j*8+k;b=j*8+(k+1)%8
                poly([coords[u] for u in (a,b,b+8,a+8)],[(0,1,2,3)],pal[min(3,max(0,int(.9*j+r()+.5*(z-5))))])
def build(i):
    if i==0:
        house(0,.4,6,4.5,4.7,2.35,blue,stone,False)
        tower(-2.9,-1.4,4.9,1.22);tower(2.9,-1.4,5.5,1.28);tower(1.65,1.95,6.55,1.19)
        flag(-1,0,7.1);box(0,-2.2,1.45,1.94,.43,2.9,dark)
        for j in [-1,1]:box(j*1.28,-2.16,2.36,.49,.11,2.23,'af2022')
    if i in (1,2,3,4):
        house(0,0,4.8,3.6,[2.9,3.25,4.7,3][i-1],2,[red,'b7762e',blue,'844027'][i-1])
        if i==2:fence(-2.4,-3.0,5)
        if i==3:flag(-1,0,6.8)
        for j in range(3):barrel(2.9,-1.8+j*.82)
    if i==5:
        house(-.8,.7,4,3,2.5,1.75,'855031')
        for j in range(4):
            for k in range(4-j):cyl(1.97+k*.54+j*.27,-1,.1+j*.54,.32,.32,.53,'b78241')
        for j in range(4):
            for k in range(3):box(-1,-2.18+j*.31,.2+k*.29,4,.28,.28,'b78241')
    if i==6:
        house(-1,1,4,3,2.6,1.6,'ab502b');fence(-3,-3.3,7)
        for k in range(5):
            for j in range(7):cyl(-2.6+k*1.13,-2.78+j*.32,0,.24,.18,.67+r()*.24,'e7b746',6)
    if i==7:
        tower(0,0,5,1.87,'9a4224');box(0,-1.93,1.1,1.12,.15,2.2,timber)
        for j in range(4):
            a=pi*.2+j*pi/2
            beam((0,-2.28,4.7),(3.9*cos(a),-2.28,4.7+3.9*sin(a)),.17,timber)
            box(2.5*cos(a),-2.28,4.7+2.5*sin(a),2.7,.13,.72,white,(0,-a,0))
        barrel(2,-1)
    if i==8:
        house(-.86,.5,5,3.8,3.1,1.8,'514238',stone)
        box(2.2,.5,2,.92,.95,4,grey);box(2.2,.5,4,.99,1,.24,dark)
        for j in range(6):box(-2+j*.78,-2.35,.24,.7,.65,.48,stone)
    if i==9:
        house(0,.57,5.6,4.2,3.8,2.4,'80402a','b88a53')
        for j in range(4):barrel(-1.7+j*.8,-2.34)
    if i==10:
        stall(-1.8,-1,red);stall(1.7,-.55,'326552');stall(-.5,2,'cb822d');flag(-3.4,1,1.6)
    if i==11:
        tower(.3,0,6.2,1.85,None);flag(.3,0,6.5);fence(-3,-2,7)
    if i==12:
        house(0,0,5,3.6,4.2,2.4,'526270',pale,False);tower(-1.94,-.92,6.12,1.11,blue)
        for j in [-1,1]:box(1.04*j+.8,-1.98,2.85,.36,.1,1.33,gold)
        box(-1.94,-.92,9.8,.13,.15,1.48,timber);box(-1.94,-.92,10.01,.86,.13,.13,timber)
    if i==13:
        house(.53,0,5,4,3.66,1.98,red,stone);tower(-2.4,1.38,4.7,1.4,None);flag(1.4,0,5.8);fence(-3,-2.8)
    if i==14:pine()
    if i==15:oak(['304d28','4d6c27','7e972d','a8b93b'])
    if i==16:oak(['1d4930','336030','4b7c37','749b36'])
    if i==17:oak(['683925','9b4820','cb6f20','eeac38'])
    if i==18:
        for j in range(4):cyl(j-1.5,0,0,.89,.5,1.34+r(),grey,6)
        beam((-2,-1,.1),(-2,-1,3.89),.2,timber);beam((-2,-1,3.89),(2,-1,4),.24,timber)
        box(1.67,-1,1.84,.18,.21,3.8,timber);box(.4,-1,2.78,.052,.05,2,dark);barrel(.4,-1,1.3)
    if i==19:stall(0,0,blue);barrel(2,0)
camloc=Vector((9,-15,13)).normalized()
rot=(-camloc).to_track_quat('-Z','Y')
right=rot@Vector((1,0,0));up=rot@Vector((0,1,0))
for i in range(20):
    origin=right*((i%5-2)*15)+up*((1.5-i//5)*15-3.1)
    build(i)
mesh=bpy.data.meshes.new('Thornmere');mesh.from_pydata(v,[],fs);mesh.update()
ob=bpy.data.objects.new('Village',mesh);sc.collection.objects.link(ob)
for m in mats.values():mesh.materials.append(m)
for f,i in zip(mesh.polygons,ids):f.material_index=i
bpy.ops.object.camera_add(location=camloc*100);sc.camera=bpy.context.object;sc.camera.rotation_euler=rot.to_euler();sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=75;sc.camera.data.clip_end=400
bpy.ops.object.light_add(type='SUN',location=(0,0,50));sun=bpy.context.object;sun.rotation_euler=Vector((4,5,-8)).to_track_quat('-Z','Y').to_euler();sun.data.energy=4;sun.data.angle=.14;sun.data.color=(1,.87,.69)
sc.world=bpy.data.worlds.new('Sky');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.68,.78,1,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.13
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.max_bounces=2;sc.cycles.use_denoising=False;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.render.resolution_x=2000;sc.render.resolution_y=1600;sc.render.resolution_percentage=100;sc.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)
