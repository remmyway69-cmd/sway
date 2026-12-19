"""Original procedural woodland meshes for Thornmere Native (Unreal 5.9).

Run: blender -b -t 2 -P BuildForest.py
The scene uses true metre units; FBX exports with centimetre conversion.
Native V25: true intersecting masked branch planes, no solid crown lobes.
Re-run this source to recreate every diffuse map, LOD and collision hull.
"""
import bpy, math, random, zlib, struct, json
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, sqrt
OUT=Path(__file__).resolve().parent / "Forest"
OUT.mkdir(exist_ok=True)
TAU=2*pi

def clamp(v,a=0,b=255): return max(a,min(b,v))
def noise(x,y,seed):
    xi,yi=math.floor(x),math.floor(y); a=x-xi; b=y-yi
    a=a*a*(3-2*a); b=b*b*(3-2*b)
    def h(i,j):
        q=(i*374761393+j*668265263+seed*1274126177)&0xffffffff
        q=((q^(q>>13))*1274126177)&0xffffffff
        return (q^(q>>16))/4294967295
    return ((1-a)*h(xi,yi)+a*h(xi+1,yi))*(1-b)+((1-a)*h(xi,yi+1)+a*h(xi+1,yi+1))*b

def png(name,w,h,pixel):
    def chunk(tag,data):return struct.pack('!I',len(data))+tag+data+struct.pack('!I',zlib.crc32(tag+data)&0xffffffff)
    rows=bytearray()
    for j in range(h):
        rows.append(0)
        for i in range(w): rows.extend(int(clamp(x)) for x in pixel(i/w,j/h))
    p=OUT/(name+'.png')
    p.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows,7))+chunk(b'IEND',b''))
    return p

# Directional bark fissures, sapwood marks and weathering. Separate birch
# pigment pattern rather than sharing the oak texture.
def bark_px(u,v,birch=False):
    x=40*u+1.3*sin(v*7+u*10)+.8*noise(u*11,v*3,4)
    ridge=noise(x,v*3.2,7)
    flake=noise(u*88,v*32,12); broad=noise(u*9,v*5,21)
    crack=max(0,.34-ridge)*3.4
    fine=(flake-.5)*22+(broad-.5)*31
    if birch:
        stripe=max(0,noise(u*18,v*95,19)-.69)*3.2
        f=1-crack*.45-stripe*.66
        return (181*f+fine,179*f+fine,162*f+fine)
    f=1-crack*.48
    return (99*f+fine,76*f+fine*.84,55*f+fine*.67)

def leaf_px(u,v,needle=False,core=False):
    broad=noise(u*7,v*9,61); spot=noise(u*42,v*37,51); grain=noise(u*140,v*126,58)
    if core:
        # Many small oval leaf shadows with a coherent crown-scale palette.
        angle=TAU*noise(u*14,v*14,11)
        leaf=sin((u*cos(angle)+v*sin(angle))*147)*sin((u*sin(angle)-v*cos(angle))*181)
        n=15*leaf+31*(spot-.5)+16*(grain-.5)+32*(broad-.5)
    else:
        # Individual tapered leaf with a central vein and fine diagonal veins.
        d=abs(u-.5); mid=max(0,1-d*35); side=max(0,1-abs(sin((v+d*.57)*pi*19))*8)*.6
        n=18*mid+8*side+31*(broad-.5)+12*(grain-.5)
    if needle:return (45+n*.65,83+n,47+n*.68)
    return (66+n*.68,99+n,43+n*.60)

tex={}
for name,fn in [('ForestOakBark',lambda u,v:bark_px(u,v)),('ForestBeechBark',lambda u,v:bark_px(u,v,True)),
                ('ForestLeaf',lambda u,v:leaf_px(u,v)),('ForestLeafCrown',lambda u,v:leaf_px(u,v,False,True)),
                ('ForestNeedle',lambda u,v:leaf_px(u,v,True)),('ForestNeedleCrown',lambda u,v:leaf_px(u,v,True,True))]:
    tex[name]=OUT/(name+'.png');
    if not tex[name].exists() or tex[name].read_bytes()[16:24]!=struct.pack('!2I',512,512): tex[name]=png(name,512,512,fn)

bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.context.scene.unit_settings.system='METRIC';bpy.context.scene.unit_settings.scale_length=1.0

def mat(name,p,default):
    m=bpy.data.materials.new(name);m.use_nodes=True
    m.diffuse_color=(*default,1)
    n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*default,1)
    n.inputs['Roughness'].default_value=.86
    t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(p),check_existing=True)
    m.node_tree.links.new(t.outputs['Color'],n.inputs['Base Color'])
    if 'Leaf' in name or 'Needle' in name:
        m.node_tree.links.new(t.outputs['Alpha'],n.inputs['Alpha'])
    return m

MATS={
    'Oak':[mat('TM_OakBark',tex['ForestOakBark'],(.16,.11,.07)),mat('TM_LeafCrown',tex['ForestLeafCrown'],(.09,.16,.05)),mat('TM_Leaf',tex['ForestLeaf'],(.12,.23,.07))],
    'Beech':[mat('TM_BeechBark',tex['ForestBeechBark'],(.45,.43,.36))],
    'Pine':[]}
MATS['Beech']+=MATS['Oak'][1:]
MATS['Pine']=[MATS['Oak'][0],mat('TM_NeedleCrown',tex['ForestNeedleCrown'],(.045,.12,.045)),mat('TM_Needle',tex['ForestNeedle'],(.06,.17,.07))]

class Mesh:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.uv=[];self.s=[]
    def vertex(self,p):self.v.append(tuple(p));return len(self.v)-1
    def face(self,idx,material,uv,smooth=True):
        self.f.append(tuple(idx));self.m.append(material);self.uv.append(uv);self.s.append(smooth)
    def tri(self,a,b,c,mat,uv=((0,0),(1,0),(.5,1)),smooth=True):self.face((a,b,c),mat,uv,smooth)
    def quad(self,a,b,c,d,mat,uv=((0,0),(1,0),(1,1),(0,1)),smooth=True):
        self.tri(a,b,c,mat,(uv[0],uv[1],uv[2]),smooth);self.tri(a,c,d,mat,(uv[0],uv[2],uv[3]),smooth)
    def tube(self,points,radii,sides,seed=0):
        points=list(map(Vector,points));rng=random.Random(seed);rows=[]
        # Shared rings at branch joints produce continuous, tapered bark.
        for i,p in enumerate(points):
            t=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            x=t.cross(Vector((0,1,0)))
            if x.length<.001:x=t.cross(Vector((1,0,0)))
            x.normalize();y=t.cross(x).normalized()
            row=[]
            for j in range(sides):
                a=TAU*j/sides;variation=.88+.24*rng.random()
                q=p+(x*cos(a)+y*sin(a))*radii[i]*variation
                row.append(self.vertex(q))
            rows.append(row)
        l=0.
        for i in range(1,len(rows)):
            L=l+((points[i]-points[i-1]).length*.42)
            for k in range(sides):
                j=(k+1)%sides;a=k/sides;b=(k+1)/sides
                self.quad(rows[i-1][k],rows[i-1][j],rows[i][j],rows[i][k],0,((a,l),(b,l),(b,L),(a,L)))
            l=L
        self.face(tuple(reversed(rows[0])),0,tuple((.5+.45*cos(TAU*i/sides),.5+.45*sin(TAU*i/sides)) for i in range(sides)),False)
        self.face(rows[-1],0,tuple((.5+.45*cos(TAU*i/sides),.5+.45*sin(TAU*i/sides)) for i in range(sides)),False)
    def lobe(self,pos,scale,seed,lod):
        rng=random.Random(seed);p=Vector(pos);rx,ry,rz=scale
        n=(8,6,5)[lod];bands=((-0.59,.64),(-.05,1.0),(.59,.67)) if lod==0 else ((-.37,.84),(.32,.82)) if lod==1 else ((0,1.0),)
        rows=[];a=rng.random()*TAU
        for k,(z,r) in enumerate(bands):
            row=[]
            for i in range(n):
                ang=a+TAU*i/n+(k%2)*.12
                rr=(.83+.32*rng.random())*(.92+.09*sin(ang*3+a))*r
                v=p+Vector((cos(ang)*rx*rr,sin(ang)*ry*rr,(z+.10*sin(ang*2+k))*rz))
                row.append(self.vertex(v))
            rows.append(row)
        top=self.vertex(p+Vector((.10*rx,-.09*ry,rz)));base=self.vertex(p+Vector((0,0,-rz*.88)))
        for j in range(n):
            k=(j+1)%n;u=j/n;w=(j+1)/n
            self.tri(rows[0][k],rows[0][j],base,1,((w,.1),(u,.1),((u+w)/2,0)))
            for i in range(1,len(rows)):
                y=i/(len(rows)+1);z=(i+1)/(len(rows)+1)
                self.quad(rows[i-1][j],rows[i-1][k],rows[i][k],rows[i][j],1,((u,y),(w,y),(w,z),(u,z)))
            self.tri(rows[-1][j],rows[-1][k],top,1,((u,.9),(w,.9),((u+w)/2,1)))
    def leaf(self,pos,heading,pitch,roll,length,width,seed):
        # True thin lenticular leaf: tapered outline, midrib relief, opposite
        # surfaces both visible to the camera without translucent alpha sort.
        p=Vector(pos);u=Vector((cos(heading)*cos(pitch),sin(heading)*cos(pitch),sin(pitch)))
        v=Vector((-sin(heading),cos(heading),0));n=u.cross(v).normalized()
        v=(v*cos(roll)+n*sin(roll)).normalized();n=u.cross(v).normalized()
        r=self.vertex(p);tip=self.vertex(p+u*length)
        left=self.vertex(p+u*(length*.51)-v*width*.5);right=self.vertex(p+u*(length*.58)+v*width*.5)
        mid=self.vertex(p+u*length*.53+n*width*.11);bottom=self.vertex(p+u*length*.53-n*width*.075)
        uv=[(.5,0),(.5,1),(0,.51),(1,.58),(.5,.53)]
        for center,triangles in [(mid,[(r,left),(left,tip),(tip,right),(right,r)]),(bottom,[(left,r),(tip,left),(right,tip),(r,right)])]:
            for a,b in triangles:
                ids={r:uv[0],tip:uv[1],left:uv[2],right:uv[3]}
                self.tri(a,b,center,2,(ids[a],ids[b],uv[4]),True)
    def foliage(self,pos,radii,seed,lod,pine=False):
        # Each foliage cluster is built from angled branch planes. These have
        # an original photographic-style branch and alpha silhouette; no
        # opaque rock-shaped crown remains at any LOD.
        p=Vector(pos); rx,ry,rz=radii; rng=random.Random(seed*23+435)
        count=(10,6,4)[lod] if not pine else (9,5,3)[lod]
        for i in range(count):
            yaw=i*2.399963+rng.uniform(-.28,.28)
            pitch=rng.uniform(-.85,.85)
            horizontal=Vector((cos(yaw),sin(yaw),0))
            across=Vector((-sin(yaw)*sin(pitch),cos(yaw)*sin(pitch),cos(pitch)))
            center=p+Vector((rng.uniform(-.42,.42)*rx,rng.uniform(-.42,.42)*ry,rng.uniform(-.40,.40)*rz))
            a=horizontal*(rx*.93+ry*.35)*rng.uniform(.83,1.12)
            b=across*(rz*.98+ry*.30)*rng.uniform(.83,1.12)
            ids=[self.vertex(center-a-b),self.vertex(center+a-b),self.vertex(center+a+b),self.vertex(center-a+b)]
            self.quad(*ids,1 if i%3 else 2,((0,0),(1,0),(1,1),(0,1)),True)
    def object(self,name,materials):
        me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update()
        ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
        for m in materials:ob.data.materials.append(m)
        layer=me.uv_layers.new(name='UVMap')
        col=me.color_attributes.new(name='WindWeight',type='BYTE_COLOR',domain='POINT')
        max_z=max(v.co.z for v in me.vertices)
        for v in me.vertices:
            # R: root-to-tip flex. The trunk and every attached leaf share
            # the same smooth displacement function; rooted vertices stay put.
            root=max(0,min(1,v.co.z/max(.1,max_z)))
            col.data[v.index].color=(root*root,0,0,1)
        me.color_attributes.active_color=col
        for i,p in enumerate(me.polygons):
            p.material_index=self.m[i];p.use_smooth=self.s[i]
            for loop,uv in zip(p.loop_indices,self.uv[i]):layer.data[loop].uv=uv
        return ob

def stem_pos(points,z):
    for i in range(1,len(points)):
        if points[i][2]>=z:
            a,b=points[i-1],points[i];t=(z-a[2])/(b[2]-a[2])
            return Vector(a).lerp(Vector(b),t)
    return Vector(points[-1])

def tree(name,lod):
    m=Mesh();pine=name=='Pine';beech=name=='Beech';rng=random.Random({'Oak':345121,'Beech':652116,'Pine':775711}[name])
    h=12.6 if pine else 11.8 if beech else 10.7
    spread=3.0 if pine else 3.25 if beech else 4.65
    base=.39 if pine else .36 if beech else .47
    points=[]
    for i in range(7):
        f=i/6;points.append((sin(i*.8)*f*.37,cos(i*.71)*f*.29,h*f))
    radii=[base*(1-f*.92)**1.14 for f in [0,1/6,2/6,3/6,4/6,5/6,1]]
    m.tube(points if lod<2 else points[::2],radii if lod<2 else radii[::2],(12,7,5)[lod],16)
    # Buttress roots taper into the ground; leave the mesh origin at soil.
    for i in range(9 if lod==0 else 5 if lod==1 else 0):
        a=i*TAU/(9 if lod==0 else 5 if lod==1 else 3)+.21;r=base*(2.1+.6*sin(i*7.1))
        m.tube([(0,0,.45),(cos(a)*r*.65,sin(a)*r*.65,.14),(cos(a)*r,sin(a)*r,-.035)],
            [base*.34,base*.21,base*.06],(7,5,4)[lod],i+24)
    if pine:
        stages=10
        for k in range(stages):
            f=k/(stages-1);z=h*(.22+.69*f);count=8 if k<6 else 6
            for i in range(count):
                a=i*TAU/count+k*1.31+rng.uniform(-.17,.17);angle=a
                r=spread*(1-f*.85)**1.07*rng.uniform(.84,1.12)
                root=stem_pos(points,z+rng.uniform(-.18,.18));dx,dy=cos(a),sin(a)
                sag=.37*(1-f);dest=Vector((root.x+dx*r,root.y+dy*r,z-sag+rng.uniform(-.15,.13)))
                mid=root.lerp(dest,.52)+Vector((0,0,.13-.34*(1-f)))
                if lod==2 and (i%2 or k in (1,4,7)):continue
                if lod<2 or k<2:
                    m.tube([root,mid,dest] if lod==0 else [root,dest],[.10*(1-f*.7),.053*(1-f*.64),.008] if lod==0 else [.075*(1-f*.6),.008],(6,5,3)[lod],k*43+i)
                # Flattened, drooping, overlapping boughs break the conical
                # outline; branch tips taper toward the upright leader.
                for si in (0,2) if lod==0 else (1,2) if lod==1 else (1,):
                    t=(si+1)/4;P=root.lerp(dest,t)+Vector((0,0,.15))
                    frac=(1-t*.47)*(1-f*.18)
                    rr=(.51+r*.21*frac)*(1.35 if lod==2 else 1.08 if lod==1 else 1.)
                    m.foliage(tuple(P),(rr,rr*.82,.33+r*.079),k*237+i*17+si,lod,True)
                if lod==0 and k<5 and i%2==0:
                    for side in [-1,1]:
                        a2=angle+side*.76;P=mid+Vector((cos(a2)*r*.38,sin(a2)*r*.38,.03))
                        m.tube([mid,P],[.033*(1-f*.5),.005],4,k*803+i*11+side)
                        m.foliage(tuple(P),(.35+r*.11,.31+r*.1,.25),k*1223+i*541+side,lod,True)
        for i in range(4 if lod<2 else 2):
            p=(points[-1][0]+cos(i*2.4)*.14,points[-1][1]+sin(i*2.4)*.14,h-.35+i*.12)
            m.foliage(p,(.36-.05*i,.31-.045*i,.48),7100+i,lod,True)
    else:
        # A mature broadleaf trunk has many ascending primary forks,
        # each splitting into two or three irregular terminal crowns.
        count=11 if beech else 10
        for i in range(count):
            f=i/(count-1);z=h*(.30+.43*f);a=i*2.399963+rng.uniform(-.19,.19)
            r=spread*(.94-.37*f)*rng.uniform(.78,1.07)
            root=stem_pos(points,z);dest=Vector((root.x+cos(a)*r,root.y+sin(a)*r,z+h*(.13+.07*rng.random())))
            elbow=root.lerp(dest,.32)+Vector((0,0,.20));mid=root.lerp(dest,.70)+Vector((0,0,-.20))
            if lod<2 or i%2==0:
                m.tube([root,elbow,mid,dest] if lod==0 else [root,dest],
                      [base*(.49-.20*f),base*(.27-.11*f),base*.13,.023] if lod==0 else [base*(.40-.16*f),.023],(8,6,4)[lod],i+512)
            for j in range(4):
                ang=a+(j-1.5)*.82+rng.uniform(-.18,.18)
                t=.48+.15*j;stem=root.lerp(dest,min(.95,t))
                radius=(1.05+.34*rng.random())*(.78 if beech else 1.)
                P=stem+Vector((cos(ang)*radius,sin(ang)*radius,rng.uniform(.55,1.28)))
                if lod==0:
                    m.tube([stem,stem.lerp(P,.57)+Vector((0,0,.1)),P],[.075*(1-f*.45),.039,.012],6,i*38+j)
                elif lod==1 and j%2==1:
                    m.tube([stem,P],[.049,.012],4,i*38+j)
                # Keep each crown's structure across LODs, only reduce the
                # number of leaf sprays, ring segments and terminal twigs.
                l=(1.02+.38*rng.random())*(.79 if beech else 1.)*(1-.13*f)
                ry=l*rng.uniform(.74,.97);rz=l*rng.uniform(.67,.90)
                if lod<2 or j%2==1:m.foliage(tuple(P),(l*(1.23 if lod==2 else 1),ry*(1.27 if lod==2 else 1),rz*(1.17 if lod==2 else 1)),i*217+j*61+600,lod)
                for si in range(2):
                    turn=ang+(si-.5)*1.4;Q=P+Vector((cos(turn)*l*.81,sin(turn)*l*.81,l*(.34+.16*si)))
                    if lod==0:
                        m.tube([P,Q],[.022,.003],4,i*29+j*7+si)
                    if lod==0 or lod==1 and si==0:m.foliage(tuple(Q),(l*.62,l*.54,l*.49),i*97+j*7+si+933,lod)
        # Central irregular dome knits the converging branch tips together.
        for i in range(9 if lod<2 else 6):
            a=i*2.399963;f=.3+.7*rng.random();r=spread*.38*f
            p=(cos(a)*r+.2,sin(a)*r,h-.92+rng.uniform(-.30,.65))
            m.foliage(p,(1.05 if beech else 1.22,1.0 if beech else 1.20,.85),i*57+710,lod)
    return m

def select_only(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]

def collision(name,size):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=size,depth=2.8,location=(0,0,1.4))
    ob=bpy.context.object;ob.name='UCX_'+name+'_00'
    # Export collision at the same origin with world geometry.
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);return ob

manifest={'version':1,'post_import':'BuildForestMaterials.py','assets':[]}
for name in ['Oak','Beech','Pine']:
    for lod in range(3):
        base=name if lod==0 else name+'_LOD'+str(lod)
        g=tree(name,lod);ob=g.object(name if lod==0 else base,MATS[name])
        ob.name=name if lod==0 else base
        objs=[ob]
        if lod==0:objs.append(collision(name,.52 if name=='Oak' else .42))
        select_only(objs)
        # Binary FBX with relative image references. No editor dependencies;
        # Unreal's importer creates matching material slots and UV channels.
        bpy.ops.export_scene.fbx(filepath=str(OUT/(base+'.fbx')),use_selection=True,object_types={'MESH'},axis_forward='-Y',axis_up='Z',
            apply_unit_scale=True,apply_scale_options='FBX_SCALE_UNITS',use_mesh_modifiers=True,path_mode='RELATIVE',embed_textures=False,
            mesh_smooth_type='FACE',add_leaf_bones=False,bake_anim=False,colors_type='LINEAR')
        print(name,'LOD',lod,'vertices',len(g.v),'polygons',len(g.f),flush=True)
        for q in objs:bpy.data.objects.remove(q,do_unlink=True)
    manifest['assets'].append({'source':name+'.fbx','destination':'/Game/Native/Forest','asset_name':name,'kind':'static_mesh','lods':[name+'_LOD1.fbx',name+'_LOD2.fbx']})
manifest['assets']=[{'source':name+'.png','destination':'/Game/Native/Forest','asset_name':name,'kind':'texture'} for name in tex]+manifest['assets']
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print('Original forest assets complete:',OUT,flush=True)
