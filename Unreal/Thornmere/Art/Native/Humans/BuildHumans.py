"""Original Thornmere native human character production.
Run: blender -b --factory-startup -t 4 -P BuildHumans.py
Outputs eight skinned FBX roles and one shared armature's in-place animation FBXs.
Geometry is original, metres, +X forward, +Z up; Unreal should import at 1x
with FBX unit conversion, no additional mesh scale. No downloaded assets.
"""
import bpy, math, json, os, sys
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector, Quaternion, Matrix
from pathlib import Path
OUT=Path(__file__).resolve().parent
if '--' in sys.argv:
    OUT=Path(sys.argv[sys.argv.index('--')+1]).resolve()
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.0
scene.render.fps=30
scene.render.fps_base=1
MAT={}
def mat(name,color,rough=.65,metal=0):
    m=bpy.data.materials.new(name); rgb=[((color>>i)&255)/255 for i in (16,8,0)]
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*rgb,1)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    MAT[name]=m
    return name
skin=mat('TM_Skin',0xb8896d,.77)
skin2=mat('TM_SkinShade',0x9b6762,.8)
socket=mat('TM_EyeSocket',0x76504a,.88)
iris=mat('TM_Iris',0x56594a,.47)
pupil=mat('TM_Pupil',0x201c1a,.5)
eye=mat('TM_Sclera',0xd3cab9,.59)
hair=mat('TM_Hair',0x4a3628,.86)
beard=mat('TM_Beard',0x513c32,.9)
wool=mat('TM_OchreWool',0x8a8065,.86)
sage=mat('TM_SageWool',0x58644e,.86)
russet=mat('TM_RussetWool',0x795448,.87)
cream=mat('TM_NaturalLinen',0xc4b99a,.91)
blue=mat('TM_IndigoWool',0x385865,.83)
lordcloth=mat('TM_LordWool',0x713b3b,.83)
darkwool=mat('TM_DarkWool',0x464942,.86)
leather=mat('TM_TanLeather',0x79523a,.78)
darkleather=mat('TM_DarkLeather',0x44382b,.85)
sole=mat('TM_Sole',0x2e2824,.84)
steel=mat('TM_HammeredSteel',0x949fa2,.39,.80)
darksteel=mat('TM_DarkSteel',0x657075,.55,.70)
edge=mat('TM_BrightSteel',0xbfc6c3,.31,.9)
mail=mat('TM_Mail',0x666a65,.62,.63)
gold=mat('TM_Brass',0xc39c53,.38,.76)
wood=mat('TM_AshTimber',0xaa8a58,.78)
# Variant B uses separate dyes and metals, not a tint on the same material slot.
umber=mat('TM_ChestnutWool',0x624b30,.86)
pine=mat('TM_PineWool',0x374c44,.88)
ocher=mat('TM_MadderOchre',0x9a6739,.84)
navy=mat('TM_StormBlue',0x314654,.82)
pewter=mat('TM_BlackenedPlate',0x515757,.42,.81)
brightbrass=mat('TM_OldBronze',0x946638,.48,.75)
copperhair=mat('TM_CopperHair',0x75452c,.88)
blackhair=mat('TM_BlackHair',0x292622,.86)
ashhair=mat('TM_AshHair',0x78695a,.87)
warmface=mat('TM_WarmSkin',0x94654f,.77)
lightface=mat('TM_LightSkin',0xc29b80,.77)
# A single compatible hierarchy used by every role and animation.
BONES={}
def addbone(n,h,t,parent=None):
    BONES[n]=(Vector(h),Vector(t),parent)
addbone('root',(0,0,0),(0,0,.10))
addbone('pelvis',(0,0,.965),(0,0,1.06),'root')
addbone('spine_01',(0,0,1.06),(0,0,1.235),'pelvis')
addbone('spine_02',(0,0,1.235),(0,0,1.415),'spine_01')
addbone('neck_01',(0,0,1.415),(0,0,1.545),'spine_02')
addbone('head',(0,0,1.545),(0,0,1.785),'neck_01')
addbone('cape_01',(-.125,0,1.42),(-.160,0,1.16),'spine_02')
addbone('cape_02',(-.160,0,1.16),(-.185,0,.88),'cape_01')
addbone('cape_03',(-.185,0,.88),(-.22,0,.59),'cape_02')
for side,sg in [('l',-1),('r',1)]:
    addbone('clavicle_'+side,(-.015,sg*.043,1.386),(-.020,sg*.196,1.391),'spine_02')
    addbone('upperarm_'+side,(-.020,sg*.196,1.391),(-.01,sg*.337,1.147),'clavicle_'+side)
    addbone('lowerarm_'+side,(-.01,sg*.337,1.147),(.008,sg*.426,.892),'upperarm_'+side)
    addbone('hand_'+side,(.008,sg*.426,.892),(.012,sg*.467,.786),'lowerarm_'+side)
    addbone('thigh_'+side,(0,sg*.088,.936),(.022,sg*.096,.505),'pelvis')
    addbone('calf_'+side,(.022,sg*.096,.505),(-.018,sg*.097,.078),'thigh_'+side)
    addbone('foot_'+side,(-.018,sg*.097,.078),(.125,sg*.097,.045),'calf_'+side)
    addbone('ball_'+side,(.125,sg*.097,.045),(.19,sg*.097,.032),'foot_'+side)
    addbone('weapon_'+side,(.053,sg*.455,.823),(.053,sg*.455,.951),'hand_'+side)
def rig(name):
    arm=bpy.data.armatures.new(name+'_Data')
    obj=bpy.data.objects.new(name,arm);scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj;obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(h,t,p) in BONES.items():
        e=arm.edit_bones.new(key);e.head=h;e.tail=t;e.roll=0
        if p:
            e.parent=arm.edit_bones[p];e.use_connect=False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in obj.pose.bones:pb.rotation_mode='QUATERNION'
    obj.show_in_front=True
    return obj
def weight(w):
    if isinstance(w,str):return {w:1.}
    sw=sum(w.values()) or 1
    return {k:v/sw for k,v in w.items() if v>.00001}
def blendweights(a,b,t):
    a,b=weight(a),weight(b)
    return {k:a.get(k,0)*(1-t)+b.get(k,0)*t for k in a.keys()|b.keys()}
def lerp(a,b,t):return Vector(a).lerp(Vector(b),t)
def P(a,x=0,y=0,z=0):return Vector(a)+Vector((x,y,z))
def basis(dir):
    d=Vector(dir).normalized()
    u=Vector((0,1,0))-d*d.y
    if u.length<.03:u=Vector((1,0,0))-d*d.x
    u.normalize()
    v=d.cross(u).normalized()
    return u,v
class Builder:
    def __init__(self,name):
        self.name=name;self.vertices=[];self.weights=[];self.faces=[];self.materials=[];self.smooth=[];self.uv=[]
    def vert(self,p,w,uv=(0,0)):
        self.vertices.append(tuple(p));self.weights.append(weight(w));self.uv.append(tuple(uv));return len(self.vertices)-1
    def face(self,f,m,sm=True):
        self.faces.append(tuple(f));self.materials.append(m);self.smooth.append(sm)
    def poly(self,points,m,w,sm=False):
        n=len(points);ids=[self.vert(p,w,(float(i%2),float(i//2))) for i,p in enumerate(points)]
        self.face(ids,m,sm)
    def rings(self,rows,m,n=24,caps=True,smooth=True,kind='z'):
        # rows: centre, two radius dimensions, weights. Auto section frame for limbs.
        rr=[];nr=len(rows)
        for j,(center,rx,ry,w) in enumerate(rows):
            c=Vector(center)
            if kind=='z':u=Vector((1,0,0));v=Vector((0,1,0))
            else:u,v=basis(Vector(rows[min(j+1,nr-1)][0])-Vector(rows[max(0,j-1)][0]))
            r=[self.vert(c+u*(rx*cos(i*2*pi/n))+v*(ry*sin(i*2*pi/n)),w,(i/n,j/max(nr-1,1))) for i in range(n)]
            rr.append(r)
        for a,b in zip(rr,rr[1:]):
            for i in range(n):self.face((a[i],a[(i+1)%n],b[(i+1)%n],b[i]),m,smooth)
        if caps:
            self.face(rr[0][::-1],m,False);self.face(rr[-1],m,False)
        return rr
    def ell(self,c,r,m,w,n=16,bands=9):
        c=Vector(c)
        rows=[]
        for j in range(bands+1):
            q=pi*(j+.001)/(bands+.002)
            rows.append((P(c,0,0,-r[2]*cos(q)),max(.00003,r[0]*sin(q)),max(.00003,r[1]*sin(q)),w))
        self.rings(rows,m,n,True,True)
    def rod(self,a,b,r,m,w,n=12,end=None):
        self.rings([(a,r,r,w),(b,r if end is None else end,r if end is None else end,w)],m,n,True,True,'axis')
    def box(self,c,s,m,w):
        c=Vector(c);s=Vector(s)*.5
        ids=[self.vert(c+Vector((x*s.x,y*s.y,z*s.z)),w) for z in [-1,1] for y in [-1,1] for x in [-1,1]]
        for q in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]:self.face([ids[i] for i in q],m,False)
    def strap(self,a,b,width,m,w,axis=(0,1,0)):
        u=Vector(axis).normalized()*width*.5
        self.poly([Vector(a)-u,Vector(b)-u,Vector(b)+u,Vector(a)+u],m,w)
    def finish(self,arm):
        mesh=bpy.data.meshes.new(self.name+'_Geometry')
        mesh.from_pydata(self.vertices,[],self.faces);mesh.update()
        o=bpy.data.objects.new(self.name,mesh);scene.collection.objects.link(o)
        used=list(dict.fromkeys(self.materials))
        for k in used:mesh.materials.append(MAT[k])
        idx={k:i for i,k in enumerate(used)}
        for p,m,s in zip(mesh.polygons,self.materials,self.smooth):p.material_index=idx[m];p.use_smooth=s
        uv=mesh.uv_layers.new(name='UVMap')
        for li,l in enumerate(mesh.loops):uv.data[li].uv=self.uv[l.vertex_index]
        groups={k:o.vertex_groups.new(name=k) for k in BONES}
        for i,w in enumerate(self.weights):
            for k,x in w.items():groups[k].add([i],x,'REPLACE')
        mod=o.modifiers.new('Armature_Skin','ARMATURE');mod.object=arm
        o.parent=arm
        o['asset_kind']='Original weighted character mesh';o['units']='metre'
        return o
def torso(b,color):
    rows=[(.855,.107,.156,'pelvis'),(.93,.107,.161,'pelvis'),(1.035,.099,.144,{'pelvis':.5,'spine_01':.5}),(1.13,.111,.148,'spine_01'),(1.235,.125,.168,{'spine_01':.45,'spine_02':.55}),(1.34,.135,.194,'spine_02'),(1.405,.105,.173,'spine_02'),(1.457,.068,.078,{'spine_02':.45,'neck_01':.55})]
    b.rings([((.015*sin(z*3),0,z),x,y,w) for z,x,y,w in rows],color,28)
    b.rings([((0,0,1.407),.068,.076,'neck_01'),((0,0,1.525),.066,.060,'neck_01'),((-.003,0,1.556),.057,.049,{'head':.6,'neck_01':.4})],skin,20)
def head(b,variant=0,helmet=False):
    # Anatomical skull matches human cranial proportions (0.23m tall).
    center=1.661;scale=.65;n=36
    prof=[(-.178,.047,.075,.047),(-.157,.108,.113,.078),(-.137,.136,.135,.091),(-.109,.144,.139,.113),(-.082,.151,.148,.126),(-.055,.148,.156,.134),(-.025,.150,.159,.142),(0,.143,.164,.142),(.024,.139,.167,.144),(.045,.147,.168,.145),(.067,.157,.170,.141),(.093,.150,.168,.138),(.120,.136,.155,.128),(.142,.116,.137,.102),(.163,.085,.105,.078),(.177,.042,.061,.039),(.181,.004,.006,.004)]
    def H(x,y,z):return (x*scale,y*scale*(1+.045*variant),center+z*scale)
    rows=[]
    for z,f,back,w in prof:
        row=[]
        for i in range(n):
            a=i*2*pi/n;u=cos(a);y=w*sin(a)
            if u>=0:
                G=lambda x,r:exp(-(x/r)**2)
                x=f*(u**.57)+(.020*G(z-.035,.038)+.055*G(z+.020,.022)+.019*G(z+.046,.017))*G(y,.025)+.012*G(abs(y)-.087,.03)*G(z+.035,.037)-.027*G(abs(y)-.058,.027)*G(z-.023,.020)+.010*G(abs(y)-.059,.045)*G(z-.056,.015)
            else:x=back*u
            row.append(b.vert(H(x,y,z),'head',(i/n,(z+.18)/.36)))
        rows.append(row)
    for a,c in zip(rows,rows[1:]):
        for i in range(n):b.face((a[i],a[(i+1)%n],c[(i+1)%n],c[i]),skin)
    b.face(rows[0][::-1],skin);b.face(rows[-1],skin)
    for sg in [-1,1]:
        b.ell(H(-.016,.142*sg,-.022),(.017,.014,.029),skin,'head',12,6)
        b.ell(H(.000,.158*sg,-.022),(.008,.005,.016),skin2,'head',10,5)
        for y,z,x,rx,ry,rz,ma in [(.057,.024,.135,.009,.019,.0075,socket),(.057,.024,.143,.0035,.013,.004,eye),(.057,.024,.148,.0025,.005,.0045,iris),(.057,.024,.153,.0018,.0021,.003,pupil),(.018,-.036,.186,.003,.004,.003,socket)]:
            b.ell(H(x,y*sg,z),(rx,ry,rz),ma,'head',12,6)
        b.rod(H(.148,sg*.035,.055),H(.151,sg*.081,.052),.0026,hair,'head',7,.0018)
        b.poly([H(.15,sg*.040,-.073),H(.161,sg*.018,-.068),H(.164,0,-.072),H(.163,0,-.078),H(.155,sg*.022,-.079)],skin2,'head',True)
        b.poly([H(.15,sg*.040,-.073),H(.164,0,-.076),H(.160,0,-.086),H(.154,sg*.025,-.082)],skin2,'head',True)
    if not helmet:
        rr=[]
        for j in range(10):
            v=j/9;row=[]
            for i in range(36):
                a=i*2*pi/36;theta=.02+v*(.94+.39*(1-max(0,cos(a)))+.33*max(0,-cos(a)))
                x=-.024+.175*sin(theta)*cos(a);y=.159*sin(theta)*sin(a);z=.012+.18*cos(theta)+.005*cos(a*9)*v
                row.append(b.vert(H(x,y,z),'head',(i/36,v)))
            rr.append(row)
        for a,c in zip(rr,rr[1:]):
            for i in range(36):b.face((a[i],a[(i+1)%36],c[(i+1)%36],c[i]),hair)
        # Small asymmetric beard for archer and guard faces.
        if variant:
            b.ell(H(.095,0,-.13),(.037,.048,.038),beard,'head',18,8)
def limb(b,side,sg,role,color):
    U='upperarm_'+side;L='lowerarm_'+side;H='hand_'+side
    A=BONES[U][0];B=BONES[L][0];C=BONES[H][0];D=BONES[H][1]
    rows=[(A,.072,.070,{U:.76,'spine_02':.24}),(lerp(A,B,.24),.071,.065,U),(lerp(A,B,.66),.060,.053,U),(lerp(A,B,.9),.050,.047,{U:.85,L:.15}),(B,.049,.043,{U:.5,L:.5}),(lerp(B,C,.13),.053,.044,{U:.15,L:.85}),(lerp(B,C,.43),.050,.041,L),(lerp(B,C,.77),.036,.032,L),(C,.029,.027,{L:.88,H:.12})]
    b.rings(rows,color,18,True,True,'axis')
    # Skin or glove palm in relaxed grip, thumb and fingers follow hand bone.
    d=(D-C).normalized();u,v=basis(d)
    handmat=darkleather if role in ['Guard','Lord'] else skin
    b.rings([(C,.034,.024,H),(lerp(C,D,.33),.037,.023,H),(lerp(C,D,.67),.034,.021,H),(D,.026,.015,H)],handmat,16,True,True,'axis')
    for j in range(4):
        base=D+u*((j-1.5)*.016)
        tip=base+d*(.043-abs(j-1)*.003)+Vector((.023,0,0))
        mid=lerp(base,tip,.5)+Vector((.009,0,.005))
        b.rod(base,mid,.009,handmat,H,9,.0075)
        b.rod(mid,tip,.0075,handmat,H,9,.006)
        b.ell(tip,(.006,.006,.007),handmat,H,8,4)
    thumb=C+d*.065+u*(-.036*sg)
    b.rod(thumb,thumb+d*.035+Vector((.026,0,0)),.012,handmat,H,10,.009)
    # Layered elbow protection and forearm sleeve/brace.
    if role in ['Guard','Lord']:
        for j in range(3):
            a=lerp(A,B,.035+j*.14);c=lerp(A,B,.26+j*.14)
            b.rings([(a,.089-j*.008,.083-j*.008,U),(c,.084-j*.008,.079-j*.008,U)],steel,18,True,True,'axis')
            b.rings([(a,.091-j*.008,.085-j*.008,U),(lerp(a,c,.19),.091-j*.008,.085-j*.008,U)],gold if role=='Lord' else darksteel,18,False,True,'axis')
        b.rings([(lerp(B,C,.16),.058,.052,L),(lerp(B,C,.42),.055,.050,L),(lerp(B,C,.80),.039,.035,L)],steel,18,True,True,'axis')
        b.ell(B,(.048,.048,.051),darksteel,{U:.5,L:.5},14,8)
    elif role=='Archer':
        b.rings([(lerp(B,C,.24),.055,.048,L),(lerp(B,C,.83),.041,.037,L)],leather,14,True,True,'axis')
        for q in [.28,.54,.80]:
            b.rings([(lerp(B,C,q),.057-(q-.28)*.025,.051-(q-.28)*.025,L),(lerp(B,C,q+.045),.056-(q-.28)*.025,.050-(q-.28)*.025,L)],darkleather,14,False,True,'axis')
    else:
        b.rings([(lerp(B,C,.78),.039,.035,L),(lerp(B,C,.89),.038,.032,L)],cream,14,False,True,'axis')
def legs(b,side,sg,role):
    A='thigh_'+side;B='calf_'+side;C='foot_'+side;D='ball_'+side
    h,k,f=BONES[A][0],BONES[B][0],BONES[C][0]
    rows=[(h,.098,.079,{'pelvis':.3,A:.7}),(lerp(h,k,.19),.092,.076,A),(lerp(h,k,.65),.064,.061,A),(lerp(h,k,.9),.053,.052,{A:.85,B:.15}),(k,.053,.049,{A:.5,B:.5}),(lerp(k,f,.13),.059,.052,{A:.15,B:.85}),(lerp(k,f,.35),.065,.053,B),(lerp(k,f,.68),.042,.039,B),(f,.032,.033,{B:.7,C:.3})]
    b.rings(rows,darkwool if role in ['Villager','Archer'] else mail,18,True,True,'axis')
    # Boot last: rounded toe, distinct sole and defined instep; ball bone
    # weights articulate the forefoot instead of bending a complete rigid shoe.
    profile=[(-.084,.040,.075),(-.065,.052,.115),(-.027,.052,.136),(.025,.056,.102),(.091,.057,.069),(.146,.051,.050),(.179,.035,.041),(.183,.011,.039)]
    n=16;rr=[]
    for x,width,z in profile:
        w=blendweights(C,D,max(0,min(1,(x-.07)/.08)))
        rr.append([b.vert((x,sg*.097+width*sin(j*2*pi/n),.012+(z-.012)*(.5+.5*cos(j*2*pi/n))),w,(x,j/n)) for j in range(n)])
    for a,c in zip(rr,rr[1:]):
        for j in range(n):b.face((a[j],a[(j+1)%n],c[(j+1)%n],c[j]),darkleather)
    b.face(rr[0][::-1],darkleather);b.face(rr[-1],darkleather)
    # Flat worn sole on ground, heel and toe rounded in plan rather than
    # an elliptical sole that floats 12 mm above the world origin.
    soles=[]
    for x,width,z in profile:
        w=blendweights(C,D,max(0,min(1,(x-.07)/.08)))
        soles.append([b.vert((x,sg*.097+y*width,h),w,(x,y*.5+.5)) for y,h in [(-.92,0),(.92,0),(1,.017),(-1,.017)]])
    for A0,B0 in zip(soles,soles[1:]):
        for j in range(4):b.face((A0[j],A0[(j+1)%4],B0[(j+1)%4],B0[j]),sole,False)
    b.face(soles[0][::-1],sole,False);b.face(soles[-1],sole,False)
    b.rings([((-.015,sg*.097,.08),.043,.047,C),((-.012,sg*.097,.175),.049,.051,B),((-.006,sg*.097,.24),.051,.056,B)],leather,16)
    b.rings([((-.006,sg*.097,.224),.053,.059,B),((-.006,sg*.097,.254),.054,.060,B)],darkleather,16,False)
    if role in ['Guard','Lord']:
        for a0,b0 in [(lerp(k,f,.12),lerp(k,f,.38)),(lerp(k,f,.35),lerp(k,f,.74))]:
            b.rings([(a0,.069,.061,B),(b0,.048,.041,B)],steel,18,True,True,'axis')
        b.ell(P(k,.038),(.052,.059,.061),steel,{A:.5,B:.5},18,8)
        b.rod(P(k,.082,0,-.03),P(lerp(k,f,.7),.049),.008,edge,B,7,.004)
def skirt(b,role,dye):
    # Four draped panels with center split, leg blends and sewn hem.
    length={'Villager':.34,'Archer':.22,'Guard':.29,'Lord':.30}[role]
    n=24;rr=[]
    for j in range(5):
        t=j/4;row=[]
        for i in range(n):
            a=2*pi*i/n;sg=1 if sin(a)>0 else -1;side='r' if sg>0 else 'l'
            pleat=.012*sin(a*8+.3)*t
            x=(.112+.043*t+pleat)*cos(a)
            y=(.151+.044*t+pleat)*sin(a)
            z=1.05-length*t+.02*cos(a*2)*t
            w=blendweights('pelvis','thigh_'+side,.56*t)
            row.append(b.vert((x,y,z),w,(i/n,t)))
        rr.append(row)
    for j,(a,c) in enumerate(zip(rr,rr[1:])):
        for i in range(n):
            if j>=2 and i in [n//2-1,n-1]:continue
            b.face((a[i],a[(i+1)%n],c[(i+1)%n],c[i]),cream if j==3 and role=='Lord' else dye)
    b.rings([((0,0,1.036),.119,.158,'pelvis'),((0,0,1.078),.115,.154,'pelvis')],darkleather,26)
    b.box((.127,0,1.057),(.025,.061,.047),gold if role!='Villager' else darksteel,'pelvis')
    # Seam and satchel (single sewn leather mesh) on safe waist exterior.
    b.rings([((-.062,.18,.895),.057,.066,'pelvis'),((-.062,.18,.93),.077,.069,'pelvis'),((-.062,.18,.994),.072,.064,'pelvis'),((-.062,.18,1.033),.061,.06,'pelvis')],leather,16)
    b.box((-.061,.25,.996),(.076,.012,.035),darkleather,'pelvis')
    b.ell((-.059,.259,.984),(.012,.006,.012),gold,'pelvis',10,5)
def chest_armor(b,role,dye):
    if role=='Villager':
        b.poly([(.133,-.091,1.31),(.133,.091,1.31),(.115,0,1.416)],cream,'spine_02')
        for side in [-1,1]:
            b.strap((.12,side*.034,1.10),(.145,side*.066,1.34),.014,cream,'spine_02')
        # Draped leather apron, open hem and shoulder straps.
        rows=[((.121,0,1.32),.011,.107,'spine_02'),((.132,0,1.20),.015,.130,{'spine_01':.6,'spine_02':.4}),((.123,0,1.05),.016,.145,'pelvis'),((.138,0,.79),.014,.134,{'pelvis':.65,'thigh_l':.175,'thigh_r':.175})]
        b.rings(rows,leather,18,False)
    elif role=='Archer':
        # Riveted brigandine vest with cloth overlay; light shoulders.
        b.rings([((0,0,1.07),.117,.153,'pelvis'),((0,0,1.18),.126,.161,'spine_01'),((0,0,1.33),.145,.202,'spine_02'),((0,0,1.433),.086,.119,'spine_02')],sage,28,True)
        for h in [1.11,1.19,1.27,1.35]:
            for j in range(8):
                a=2*pi*j/8
                b.ell((.147*cos(a),(.173+.035*(h-1.1)/.25)*sin(a),h),(.005,.005,.005),darksteel,'spine_01' if h<1.23 else 'spine_02',8,4)
        b.strap((.087,-.122,1.419),(.155,.073,1.245),.033,leather,'spine_02')
        b.strap((.155,.073,1.245),(.117,.137,1.092),.033,leather,'spine_01')
    else:
        rings=[((0,0,1.08),.122,.156,'pelvis'),((0,0,1.173),.134,.160,'spine_01'),((0,0,1.29),.155,.199,'spine_02'),((-.005,0,1.36),.144,.205,'spine_02'),((0,0,1.425),.101,.179,'spine_02'),((0,0,1.455),.078,.089,'spine_02')]
        b.rings(rings,steel,30)
        b.rod((.165,0,1.288),(.108,0,1.412),.009,edge,'spine_02',10,.006)
        b.rod((.165,0,1.288),(.133,0,1.142),.009,edge,'spine_02',10,.006)
        for sg in [-1,1]:
            b.rod((.097,sg*.149,1.407),(.125,sg*.131,1.25),.012,gold if role=='Lord' else darksteel,'spine_02',10)
            b.ell((.135,sg*.126,1.25),(.013,.013,.012),gold,'spine_02',10,5)
            for j in range(3):
                z=1.03-j*.069
                w=blendweights('pelvis','thigh_'+('r' if sg>0 else 'l'),.22+.20*j)
                b.poly([(.144,sg*.024,z+.03),(.125,sg*.13,z+.041),(.152,sg*.138,z-.025),(.165,sg*.031,z-.034)],steel,w)
                b.rod((.166,sg*.033,z-.033),(.150,sg*.138,z-.026),.006,gold if role=='Lord' else darksteel,w,7)
        # Original geometric badge stamped on the breastplate.
        c=(.17,0,1.305);w='spine_02'
        for j in range(6):
            a=j*pi/3
            b.poly([c,P(c,.005,.05*cos(a),.05*sin(a)),P(c,.005,.023*cos(a+.35),.023*sin(a+.35))],gold,w)
def cowl(b,role,alt=False):
    center=1.66
    if alt and role=='Villager':
        # Broad, short, asymmetric felt cap and a raised seam, unlike the A skullcap.
        b.rings([((-.015,0,1.735),.143,.140,'head'),((-.018,0,1.750),.163,.167,'head'),((-.022,0,1.765),.149,.147,'head')],umber,28)
        b.rings([((-.02,0,1.754),.113,.112,'head'),((-.015,0,1.80),.110,.100,'head'),((-.025,.014,1.834),.077,.068,'head')],dye_alt(role),26)
        b.rings([((-.02,0,1.763),.118,.116,'head'),((-.012,0,1.779),.112,.111,'head')],darkleather,26)
        return
    if alt and role=='Archer':
        # Open kettle cap with side flares; keeps face/ear aperture open for archery.
        b.rings([((-.020,0,1.731),.147,.139,'head'),((-.017,0,1.746),.150,.138,'head'),((-.020,0,1.769),.118,.115,'head'),((-.027,0,1.805),.103,.098,'head'),((-.034,0,1.846),.036,.039,'head'),((-.036,0,1.851),.009,.01,'head')],pewter,30)
        b.rings([((-.013,0,1.725),.148,.141,'head'),((-.015,0,1.739),.151,.141,'head')],leather,30)
        for sg in [-1,1]:
            b.strap((-.016,sg*.114,1.732),(.022,sg*.075,1.586),.013,leather,'head',axis=(1,0,0))
        return
    if alt and role=='Guard':
        # Rounded bascinet and a lower, separated cheek visor with sight opening.
        b.rings([((-.013,0,1.703),.128,.119,'head'),((-.019,0,1.736),.120,.125,'head'),((-.027,0,1.805),.102,.107,'head'),((-.032,0,1.853),.065,.066,'head'),((-.048,0,1.876),.009,.011,'head')],pewter,32)
        b.rings([((-.008,0,1.548),.112,.106,'head'),((-.013,0,1.577),.121,.117,'head'),((-.008,0,1.612),.130,.123,'head'),((-.010,0,1.643),.121,.117,'head')],mail,30)
        for sg in [-1,1]:
            b.poly([(.012,sg*.122,1.711),(.092,sg*.093,1.688),(.126,sg*.053,1.641),(.078,sg*.098,1.570),(-.021,sg*.123,1.588)],pewter,'head')
            b.ell((.040,sg*.128,1.696),(.010,.006,.010),brightbrass,'head',10,5)
        b.rod((.106,0,1.706),(.139,0,1.647),.008,edge,'head',10,.005)
        return
    if alt and role=='Lord':
        # Barrel greathelm with a real narrow visor gap and a separate crest band.
        n=36;rr=[]
        for z,rx,ry,cx in [(1.545,.131,.130,-.003),(1.646,.137,.135,-.008),(1.675,.137,.135,-.008),(1.759,.132,.129,-.012),(1.814,.113,.113,-.015),(1.837,.091,.093,-.017),(1.849,.078,.081,-.017)]:
            rr.append([b.vert((cx+rx*cos(i*2*pi/n),ry*sin(i*2*pi/n),z),'head',(i/n,(z-1.545)/.304))for i in range(n)])
        for j,(a,c) in enumerate(zip(rr,rr[1:])):
            for i in range(n):
                if j==1 and (i<5 or i>n-6):continue
                b.face((a[i],a[(i+1)%n],c[(i+1)%n],c[i]),pewter if j>1 else steel)
        b.face(rr[-1],pewter)
        b.rings([((-.015,0,1.754),.138,.135,'head'),((-.016,0,1.776),.135,.133,'head')],brightbrass,32,False)
        b.rod((.130,0,1.745),(.134,0,1.572),.012,brightbrass,'head',12)
        for sg in [-1,1]:
            for j in range(5):
                b.ell((.112,sg*(.027+.015*j),1.592),(.003,.003,.004),darkleather,'head',8,4)
        return
    if role=='Villager':
        # Cloth cap with shaped brim, not a helmet.
        b.rings([((-.019,0,1.744),.106,.105,'head'),((-.028,0,1.81),.093,.097,'head'),((-.028,0,1.824),.061,.062,'head')],wool,28)
        b.rings([((-.014,0,1.739),.119,.111,'head'),((-.017,0,1.755),.119,.111,'head')],darkwool,28)
    elif role=='Archer':
        # Open face hood. Build a curved three-quarter shell with cloth hem.
        n=24;rr=[]
        for j in range(7):
            v=j/6;row=[]
            for i in range(n+1):
                a=.62+(2*pi-1.24)*i/n
                p=(-.02+(.128-.033*v)*cos(a),(.11-.025*v)*sin(a),1.545+.23*v)
                row.append(b.vert(p,blendweights('neck_01','head',.56+.44*v),(i/n,v)))
            rr.append(row)
        for a,c in zip(rr,rr[1:]):
            for i in range(n):b.face((a[i],a[i+1],c[i+1],c[i]),sage)
        b.ell((-.036,0,1.757),(.089,.092,.057),sage,'head',24,10)
        b.rings([((-.014,0,1.425),.144,.181,'spine_02'),((-.02,0,1.519),.089,.099,'neck_01')],sage,26,False)
    elif role=='Guard':
        b.rings([((-.023,0,1.71),.119,.118,'head'),((-.029,0,1.775),.101,.102,'head'),((-.04,0,1.861),.035,.038,'head'),((-.048,0,1.878),.004,.006,'head')],steel,32)
        b.rings([((-.014,0,1.697),.129,.128,'head'),((-.018,0,1.714),.126,.125,'head')],darksteel,32)
        b.rod((.113,0,1.735),(.125,0,1.624),.011,steel,'head',10,.008)
        for sg in [-1,1]:
            b.poly([(-.090,sg*.108,1.72),(.045,sg*.118,1.705),(.04,sg*.115,1.585),(-.095,sg*.105,1.56)],mail,'head')
    else:
        # Actual front slot in the visor; dark space behind aperture.
        n=36;rr=[]
        for z,rx,ry,cx in [(1.545,.122,.119,-.012),(1.642,.125,.123,-.01),(1.665,.125,.123,-.008),(1.729,.123,.123,-.017),(1.805,.107,.110,-.039),(1.854,.051,.057,-.046),(1.866,.005,.009,-.045)]:
            rr.append([b.vert((cx+rx*cos(i*2*pi/n),ry*sin(i*2*pi/n),z),'head',(i/n,(z-1.54)/.33))for i in range(n)])
        for j,(a,c) in enumerate(zip(rr,rr[1:])):
            for i in range(n):
                if j==1 and (i<5 or i>n-6):continue
                b.face((a[i],a[(i+1)%n],c[(i+1)%n],c[i]),steel)
        b.rod((.125,0,1.722),(.13,0,1.571),.009,gold,'head',10)
        b.rings([((-.01,0,1.727),.131,.127,'head'),((-.013,0,1.74),.130,.127,'head')],gold,32,False)
        for sg in [-1,1]:
            for j in range(4):b.ell((.105,sg*(.023+.016*j),1.59),(.003,.004,.003),darksteel,'head',8,4)
def cape(b):
    rr=[]
    for j in range(10):
        v=j/9;row=[]
        for i in range(15):
            u=i/14-.5
            p=(-.126-.08*v+.010*cos(u*13)*v,u*(.34+.17*v),1.43-.86*v+.02*cos(u*5))
            if v<.30:w=blendweights('cape_01','cape_02',v/.3)
            elif v<.67:w=blendweights('cape_02','cape_03',(v-.30)/.37)
            else:w='cape_03'
            row.append(b.vert(p,w,(i/14,v)))
        rr.append(row)
    for j,(a,c) in enumerate(zip(rr,rr[1:])):
        for i in range(14):b.face((a[i],a[i+1],c[i+1],c[i]),gold if j==8 or i in (0,13) else lordcloth)
    for sg in [-1,1]:b.ell((.018,sg*.163,1.412),(.020,.021,.017),gold,'spine_02',12,6)
def equipment(b,role):
    if role=='Villager':return
    if role=='Archer':
        w='spine_02';a=(-.205,.14,1.07);c=(-.21,.15,1.545)
        b.rings([(a,.058,.052,w),(P(a,0,0,.045),.066,.062,w),(c,.070,.065,w)],leather,20,True,True,'axis')
        b.rings([(P(c,0,0,-.022),.075,.069,w),(P(c,0,0,.004),.075,.069,w)],gold,20,False,True,'axis')
        for j in range(7):
            th=j*2.4
            p=P(c,.04*cos(th),.037*sin(th));q=P(p,-.02,0,.16+.014*(j%3))
            b.rod(p,q,.0045,wood,w,8,.004)
            for u in [-1,1]:b.poly([P(q,0,u*.017,-.05),q,P(q,0,0,-.067)],cream,w)
        # Bow geometry, grip aligned with left hand weapon socket.
        g=BONES['weapon_l'][0];w='weapon_l';points=[P(g,-.12,0,-.58),P(g,-.041,0,-.44),P(g,.045,0,-.21),g,P(g,.045,0,.21),P(g,-.041,0,.44),P(g,-.12,0,.58)]
        for j,(a,c) in enumerate(zip(points,points[1:])):b.rod(a,c,.014+.007*(1-abs(j-2.5)/3),wood,w,10,.013)
        b.rod(points[0],points[-1],.0025,cream,w,6,.0025)
    else:
        g=BONES['weapon_r'][0];w='weapon_r'
        # Blade points forward from the resting grip to remain above ground.
        a=P(g,.03);c=P(a,.81);h=P(a,.07)
        b.rod(P(a,-.09),h,.020,darkleather,w,12,.018)
        b.rod(P(a,.064,-.116),P(a,.064,.116),.016,gold if role=='Lord' else steel,w,10)
        b.ell(P(a,-.104),(.030,.024,.024),gold,w,14,7)
        for sg in [-1,1]:
            b.poly([P(h,0,sg*.031),P(h,.37,sg*.025),c,P(h,.27,0,.012)],steel,w)
            b.poly([P(h,0,sg*.031),c,P(h,.32,0,-.013)],edge,w)
        # Curved heater shield carried via the left hand socket.
        g=BONES['weapon_l'][0];w='weapon_l';boss=P(g,.04,-.062,.05)
        panel=[(-.22,.25),(.22,.25),(.20,-.07),(0,-.33),(-.20,-.07)]
        rr=[P(boss,y,0,z) for y,z in panel]
        for i in range(5):
            j=(i+1)%5;b.poly([P(boss,0,-.052,0),rr[i],rr[j]],blue if role=='Guard' else lordcloth,w)
            b.rod(rr[i],rr[j],.014,gold if role=='Lord' else darksteel,w,10,.014)
        b.ell(P(boss,0,-.068,0),(.052,.016,.052),steel,w,16,8)
def dye_alt(role):
    return {'Villager':ocher,'Archer':pine,'Guard':navy,'Lord':navy}[role]
def variant_details(b,role):
    # Purpose-specific wearable geometry. All weights and placements reuse the
    # original bind pose; accessories do not alter skeleton compatibility.
    if role=='Villager':
        # A wrapped shawl, book-like waist pouch and cross-body band.
        b.rings([((-.005,0,1.434),.108,.125,'neck_01'),((-.002,0,1.463),.077,.083,'neck_01'),((-.001,0,1.48),.073,.079,'neck_01')],cream,26,False)
        b.strap((.09,.12,1.414),(.161,-.137,1.13),.036,darkleather,'spine_02')
        b.strap((.161,-.137,1.13),(.105,-.162,1.052),.036,darkleather,'spine_01')
        b.box((.024,-.205,.93),(.10,.074,.151),darkleather,'pelvis')
        b.box((.083,-.203,.957),(.026,.057,.105),leather,'pelvis')
    elif role=='Archer':
        # Quiver's extra hanging tool pouch, thigh exterior and thicker chest strap.
        b.rings([((-.012,-.18,.86),.042,.05,'pelvis'),((-.012,-.18,.902),.066,.058,'pelvis'),((-.012,-.18,.99),.062,.056,'pelvis'),((-.012,-.18,1.025),.046,.046,'pelvis')],darkleather,16)
        b.strap((.092,-.128,1.423),(.164,.079,1.247),.042,darkleather,'spine_02')
    else:
        # Visually distinct breastplate badge, gilded broad rim and asymmetrical mail drape.
        for s,sg in [('l',-1),('r',1)]:
            c=BONES['upperarm_'+s][0];w='upperarm_'+s
            b.ell(P(c,-.004,sg*.023,.012),(.083,.081,.073),pewter,w,18,8)
            b.rod(P(c,.066,sg*.035,-.011),P(c,.033,sg*.065,.052),.008,brightbrass,w,8)
        for sg in [-1,1]:
            for j in range(2):
                z=1.035-j*.08
                b.rod((.168,sg*.039,z),(.150,sg*.139,z+.014),.008,brightbrass,blendweights('pelvis','thigh_'+('r' if sg>0 else 'l'),.22+.2*j),8)
        g=BONES['weapon_l'][0];w='weapon_l';c=P(g,.040,-.14,.05)
        # A simple diagonal inlaid shield motif and surrounding studs, not a copied heraldic device.
        for x,z in [(-.13,.16),(.13,.16),(-.10,-.11),(.10,-.11)]:
            b.ell(P(c,x,.026,z),(.012,.008,.012),brightbrass,w,8,5)
        b.rod(P(c,-.155,.020,-.14),P(c,.155,.020,.16),.012,brightbrass,w,9)
def create_role(role,alt=False):
    name=role+('_B' if alt else '')
    b=Builder('Human_'+name)
    dye=dye_alt(role) if alt else {'Villager':wool,'Archer':sage,'Guard':blue,'Lord':lordcloth}[role]
    torso(b,dye);head(b,{'Villager':0,'Archer':1,'Guard':2,'Lord':1}[role]+(2 if alt else 0),role in ['Guard','Lord'])
    for side,sg in [('l',-1),('r',1)]:
        limb(b,side,sg,role,dye);legs(b,side,sg,role)
    skirt(b,role,dye);chest_armor(b,role,dye);cowl(b,role,alt)
    if role=='Lord':cape(b)
    equipment(b,role)
    if alt:
        variant_details(b,role)
        swaps={wool:ocher,sage:pine,blue:navy,lordcloth:navy,hair:ashhair if role=='Villager' else blackhair if role=='Archer' else copperhair,beard:ashhair if role=='Villager' else copperhair,skin:lightface if role in ('Villager','Lord') else warmface,steel:pewter, gold:brightbrass,leather:umber if role=='Villager' else darkleather}
        b.materials=[swaps.get(m,m) for m in b.materials]
    return b
def export(path,objects,anim=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.export_scene.fbx(filepath=str(path),use_selection=True,
        object_types={'ARMATURE','MESH'},global_scale=1.0,apply_unit_scale=True,
        apply_scale_options='FBX_SCALE_UNITS',axis_forward='-Y',axis_up='Z',
        add_leaf_bones=False,use_armature_deform_only=False,
        mesh_smooth_type='FACE',use_mesh_modifiers=True,bake_anim=anim,
        bake_anim_use_all_bones=True,bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=False,bake_anim_force_startend_keying=True,
        bake_anim_step=1.0,bake_anim_simplify_factor=.025,path_mode='AUTO')
manifest=[]
role_objs=[]
for name in ['Villager','Archer','Guard','Lord','Villager_B','Archer_B','Guard_B','Lord_B']:
    role=name.split('_')[0];alt=name.endswith('_B')
    arm=rig('Armature')
    # Keep all FBX scene node skeleton names literally identical at export.
    b=create_role(role,alt);o=b.finish(arm)
    before=arm.name;arm.name='Armature'
    path=OUT/('Human_'+name+'.fbx')
    export(path,[arm,o])
    arm.name='TM_HumanRig_'+name;arm.hide_set(True);o.hide_set(True)
    role_objs.append((name,arm,o))
    entry={'source':path.name,'destination':'/Game/Native/Humans','asset_name':path.stem,'kind':'skeletal_mesh','vertices':len(b.vertices),'faces':len(b.faces),'bone_count':len(BONES)}
    if name!='Villager':entry['skeleton']='/Game/Native/Humans/Human_Villager_Skeleton'
    manifest.append(entry)
    print('ROLE',name,len(b.vertices),len(b.faces),len(BONES),path.stat().st_size,flush=True)
# Motion authored via world-target IK; animation bone hierarchy remains shared.
arm=rig('Armature')
# FBX animation-only files without skin clusters omit the bind-pose record
# in Blender's exporter. Including this canonical bind mesh makes FBX readers
# recover precisely the same rest matrices. The Unreal importer ignores its
# mesh for kind=animation (import_mesh=False).
anim_mesh=role_objs[0][2].copy();anim_mesh.data=role_objs[0][2].data
scene.collection.objects.link(anim_mesh);anim_mesh.name='TM_AnimationBindMesh'
anim_mesh.parent=arm;anim_mesh.matrix_parent_inverse=Matrix.Identity(4)
anim_mesh.hide_set(False)
for mod in anim_mesh.modifiers:
    if mod.type=='ARMATURE':mod.object=arm
I=Quaternion((1,0,0,0))
def reset():
    for pb in arm.pose.bones:pb.rotation_quaternion=I;pb.location=(0,0,0);pb.scale=(1,1,1)
    bpy.context.view_layer.update()
def upd():bpy.context.view_layer.update()
def rotate_world(name,axis,angle):
    pb=arm.pose.bones[name]
    q=Quaternion(Vector(axis),angle)
    m=q.to_matrix().to_4x4()@pb.matrix
    m.translation=pb.head
    pb.matrix=m
def aim(name,target):
    pb=arm.pose.bones[name];h=pb.head.copy();v=pb.tail-h;desired=Vector(target)-h
    if desired.length<1e-6:return
    q=v.rotation_difference(desired)
    m=q.to_matrix().to_4x4()@pb.matrix;m.translation=h;pb.matrix=m
def translate(name,xyz):
    pb=arm.pose.bones[name];m=pb.matrix.copy();m.translation+=Vector(xyz);pb.matrix=m
def solve(a,b,l1,l2,pole):
    a,b,p=Vector(a),Vector(b),Vector(pole)
    d=b-a;ln=max(.0001,d.length);D=d/ln
    reach=min(l1+l2-.0005,max(abs(l1-l2)+.0005,ln))
    b=a+D*reach
    x=(l1*l1-l2*l2+reach*reach)/(2*reach)
    h=sqrt(max(0,l1*l1-x*x))
    p=p-D*p.dot(D)
    if p.length<.001:p=Vector((1,0,0))-D*D.x
    p.normalize()
    return a+D*x+p*h,b
def boneik(first,second,end,target,pole,enddir):
    a=arm.pose.bones[first].head
    k,b=solve(a,target,arm.data.bones[first].length,arm.data.bones[second].length,pole)
    aim(first,k);upd();aim(second,b);upd()
    if end and enddir:
        aim(end,arm.pose.bones[end].head+Vector(enddir));upd()
def smooth(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
def key(t,rows):
    for (a,x),(b,y) in zip(rows,rows[1:]):
        if t<=b:return x+(y-x)*smooth((t-a)/(b-a))
    return rows[-1][1]
def stride(t,duty,L,lift):
    q=t%1
    if q<duty:return L*(duty*.5-q),0.
    v=(q-duty)/(1-duty);r=-(1-duty)/duty
    x=L*(-duty*.5+duty*(3*v*v-2*v*v*v)+duty*r*(v-3*v*v+2*v*v*v))
    return x,lift*sin(pi*v)**2
def pose(name,t):
    reset()
    cyc=name in ['Walk','Run'];run=name=='Run'
    shift=sin(2*pi*t)
    zoff=0;f1=f2=0;attack=0;wind=0;crouch=0;roll=0
    if cyc:
        L=1.55 if not run else 2.1;duty=.61 if not run else .49
        targets={side:stride(t+(sg+1)*.25,duty,L,.113 if not run else .205) for side,sg in [('l',-1),('r',1)]}
        low=min(.936-.09,.854)
        height=min(sqrt(max(.032,.847**2-x*x))+.078+lift for x,lift in targets.values())
        zoff=min(0,height-.936)+.021*cos(4*pi*t)
    elif name=='Idle':
        zoff=.004*sin(2*pi*t)
    elif name in ['Attack','Work','Guard','Bow','Harvest','Fall','Parry']:
        attack=key(t,[(0,0),(.23,0),(.42,1),(.55,.9),(.7,.35),(1,0)]) if name in ('Attack','Work') else 0
        wind=key(t,[(0,0),(.22,1),(.35,.9),(.43,0),(1,0)]) if name in ('Attack','Work') else 0
        crouch=key(t,[(0,0),(.24,1),(.62,1),(.82,.55),(1,0)]) if name=='Harvest' else .36 if name=='Guard' else 0
        if name=='Fall':roll=key(t,[(0,0),(.2,.14),(.55,1.22),(1,1.49)])
        zoff=-.21*crouch-.09*wind + (-.72*sin(roll) if name=='Fall' else 0)
    lateral=.016*shift if cyc else .005*shift
    translate('pelvis',(0,lateral,zoff));upd()
    rotate_world('pelvis',(0,0,1),(.09 if run else .072)*shift if cyc else -.19*wind+.24*attack);upd()
    rotate_world('spine_01',(0,1,0),(.11 if run else .04) if cyc else .23*crouch+.18*attack-.15*wind);upd()
    rotate_world('spine_02',(0,0,1),-.13*shift if cyc else -.24*wind+.24*attack);upd()
    rotate_world('head',(0,0,1),.04*shift if cyc else -.08*attack);upd()
    for side,sg in [('l',-1),('r',1)]:
        if cyc:
            x,lift=targets[side];foot=(x,sg*.103,.078+lift);pitch=.13*sin(2*pi*((t+(sg+1)*.25)%1))*max(0,lift/.15)
        elif name=='Guard':foot=(.16*sg,sg*.14,.078);pitch=0
        elif name=='Attack':foot=(.10+sg*.14,sg*.11,.078);pitch=0
        else:foot=(-.018,sg*.097,.078);pitch=0
        boneik('thigh_'+side,'calf_'+side,'foot_'+side,foot,(1,0,.05),(.143,sg*.002,-.033+pitch*.14))
        if cyc:
            a=sin(2*pi*t+sg*pi*.5);wrist=(.055+.24*a*(1 if not run else 1.35),sg*.24,1.0+(.07 if not run else .17)+abs(a)*.035+zoff)
        elif name=='Attack':
            # Two-stage sword swing: wind-up near shoulder then diagonal pull-through.
            wrist=(.145-.31*wind+.32*attack,sg*(.23+.10*wind)-.13*attack,1.035+.42*wind-.04*attack+zoff)
            if sg<0:wrist=(.23+.03*attack,-.24,1.13+zoff)
        elif name=='Work':wrist=(.21-.12*wind+.25*attack,sg*.16,1.10+.34*wind-.27*attack+zoff)
        elif name=='Harvest':wrist=(.08+.38*crouch,sg*.18,.99-.31*crouch+zoff)
        elif name=='Guard':wrist=(.23,sg*.17,1.23+zoff)
        elif name=='Bow':
            q=key(t,[(0,0),(.19,.3),(.45,1),(.62,1),(.65,.6),(1,0)])
            wrist=(.26+.25*q,-.15,1.31) if sg<0 else (.22-.105*q,.21-.25*q,1.22+.15*q)
        elif name=='Parry':
            q=key(t,[(0,0),(.25,1),(.45,1),(.75,0),(1,0)])
            wrist=(.18+.18*q,sg*(.25-.15*q),1.04+.28*q)
        elif name=='Fall':
            wrist=(.16,sg*(.25+.17*sin(roll)),1.0+zoff)
        else:wrist=(.04+.009*shift,sg*.271,.889+zoff)
        boneik('upperarm_'+side,'lowerarm_'+side,'hand_'+side,wrist,(-1,sg*.54,-.3),(.02,sg*.01,-.101))
    if name in ['Attack','Work']:
        # Weapon arc is driven by the wrist, independent of elbow IK. This
        # completes the wind-up -> contact -> extension -> recovery, rather
        # than pushing a rigid sword horizontally through the swing.
        rotate_world('hand_r',(0,1,0),-1.14*wind+.95*attack);upd()
        rotate_world('hand_r',(0,0,1),-.33*wind+.49*attack);upd()
    if name=='Fall':
        # Rotate the visual rig around its fallen pelvis, not root motion.
        rotate_world('pelvis',(0,1,0),-roll);upd()
    # Keyframed cloth inertia: taper phase and amplitude along cape chain.
    for j in range(3):
        rotate_world('cape_0'+str(j+1),(0,1,0),(.14 if run else .055)*sin(2*pi*t-j*.8) if cyc else .05*sin(2*pi*t-j*.4)+.20*wind-.12*attack)
        upd()
    for pb in arm.pose.bones:
        # FK skinning values recorded explicitly; no runtime constraints required.
        pb.rotation_quaternion.normalize()
def make_anim(name,seconds,loop=False):
    reset();scene.frame_start=1;scene.frame_end=1+round(30*seconds)
    filetag='GuardPose' if name=='Guard' else name
    act=bpy.data.actions.new('Human_'+filetag);arm.animation_data_create();arm.animation_data.action=act
    frames=range(scene.frame_start,scene.frame_end+1)
    for f in frames:
        scene.frame_set(f);t=(f-1)/(scene.frame_end-1)
        # Loop endpoints are exactly identical, not a blend approximation.
        pose(name,0 if loop and f==scene.frame_end else t)
        for pb in arm.pose.bones:
            pb.keyframe_insert(data_path='rotation_quaternion',frame=f,group=pb.name)
            pb.keyframe_insert(data_path='location',frame=f,group=pb.name)
    act.use_fake_user=True
    scene.frame_set(1);path=OUT/('Human_'+filetag+'.fbx')
    export(path,[arm,anim_mesh],True)
    manifest.append({'source':path.name,'destination':'/Game/Native/Humans','asset_name':path.stem,'kind':'animation','skeleton':'/Game/Native/Humans/Human_Villager_Skeleton','seconds':seconds,'loop':loop})
    print('ANIMATION',name,scene.frame_end,path.stat().st_size,flush=True)
    arm.animation_data.action=None
for n,sec,loop in [('Idle',2.,True),('Walk',1.1,True),('Run',.74,True),('Attack',.9,False),('Work',1.4,True),('Guard',1.6,True),('Fall',1.1,False),('Bow',1.4,False),('Harvest',1.35,False),('Parry',.65,False)]:
    make_anim(n,sec,loop)
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Compact editable source retains all eight rigs and authored actions.
bpy.data.objects.remove(anim_mesh,do_unlink=True)
arm.name='TM_HumanRig_Animation';arm.hide_set(True)
for role,a,o in role_objs:
    a.hide_set(role!='Villager');o.hide_set(role!='Villager')
scene.frame_start=1;scene.frame_end=61;scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'ThornmereHumans.blend'),compress=True)
print('DONE',len(manifest),'FBXs',flush=True)
