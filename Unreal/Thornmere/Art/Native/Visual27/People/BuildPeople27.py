"""Thornmere V27. Run in Blender with -b --factory-startup -P BuildPeople27.py.
Reuses the project's body, exporter and original bind hierarchy. Only writes
new FBXs and a slot manifest beside this script. Does not bake animations.
"""
from pathlib import Path

body = Path(__file__).resolve().parents[2] / 'Humans' / 'BuildHumans.py'
prefix, marker, _ = body.read_text(encoding='utf-8').partition('\nmanifest=[]')
if not marker:
    raise RuntimeError('The expected shared human rig was not found')
exec(compile(prefix, str(body), 'exec'), globals())
original_head, original_cowl = head, cowl
old_chest = chest_armor
old_equipment = equipment
H = 'head'
S = 'spine_02'
N = 'neck_01'


def section(b, specs, material, w=H, n=24, caps=True):
    b.rings([((x, 0, z), a, d, w) for z,x,a,d in specs], material, n, caps)


def lock(b, points, m=hair):
    b.rings([((x,y,z),r,r*.78,H) for x,y,z,r in points],m,8,True,True,'axis')


def head(b, variant=0, helmet=False):
    if role == 'Lord':
        return  # The enclosed helm has its own inner lining.
    original_head(b, int(alt), True)
    # A continuous nose bridge and shaded alar folds over the original
    # shallow face relief. Keep nostrils on the surface beneath the tip.
    section(b,[(1.632,.109,.013,.009),(1.641,.114,.022,.018),
               (1.65,.116,.023,.016),(1.661,.103,.018,.012),
               (1.682,.093,.014,.010),(1.701,.089,.009,.014)],skin,n=16)
    for side in (-1,1):
        b.ell((.111,side*.015,1.64),(.013,.009,.009),skin,H,10,6)
        b.ell((.122,side*.011,1.636),(.004,.004,.0028),socket,H,8,4)
    # Fitted swept hairline below the brim, with a longer cut at the nape.
    section(b, [(1.577,-.061,.035,.046),(1.652,-.058,.067,.091),
                (1.694,-.043,.081,.098),(1.724,-.011,.119,.098),
                (1.764,-.021,.082,.080),(1.787,-.023,.034,.032)],hair)
    for sg in [-1,1]:
        for i in range(8):
            a=.99+i*.285
            x,y=-.015+.107*cos(a),.097*sg*sin(a)
            z=1.575+.072*(i==0)+.019*cos(i*4.7)
            lock(b,[(x*.78,y*.8,1.735,.023),(x,y,1.679,.026),
                    (x-.005,y*.99,z+.026,.021),(x-.017,y*.92,z,.003)])
        # Cut eyebrow, lid, cheekbone-to-chin beard locks and parted moustache.
        b.rod((.098,sg*.016,1.691),(.090,sg*.059,1.698),.005,hair,H,8,.003)
        b.rod((.094,sg*.021,1.681),(.087,sg*.054,1.682),.0025,socket,H,7,.0015)
        for j in range(4):
            a=.19+j*.33
            x=.102*cos(a)
            y=.081*sin(a)*sg
            z=1.507+.052*sin(a)+(.026 if role=='Archer' else 0)
            lock(b,[(x*.85,y,1.613+.035*j/3,.013),(x,y,1.576+.019*j/3,.022),
                    (x*.91,y*.88,z+.014,.015),(x*.69,y*.77,z,.002)],beard)
        lock(b,[(.104,sg*.001,1.626,.006),(.106,sg*.021,1.617,.009),
                (.088,sg*.046,1.598,.006),(.084,sg*.05,1.584,.001)],hair)
    b.ell((.067,0,1.565),(.041,.061,.034 if role=='Archer' else .05),beard,H,16,7)
    b.rod((.103,-.016,1.608),(.103,.016,1.608),.0035,socket,H,8)


def scarf(b, fabric):
    # Shoulder yoke hugs the torso, upper folds bend with neck rotation.
    for j in range(4):
        row=[]
        for i in range(32):
            a=i*pi/16
            fold=cos(8*a+j*.65)*.005
            t=max(0,j-1)*.5
            x=(.184-.070*t+fold)*cos(a)-.003
            y=(.198-.093*t+fold)*sin(a)
            z=1.383+.081*t-.031*cos(2*a)*(1-t)+.004*sin(5*a)-.011*(j==0)
            row.append(b.vert((x,y,z),blendweights(S,N,.3*j),(i/32,j/2)))
        if j:
            for i in range(32):
                k=(i+1)%32
                b.face((prev[i],prev[k],row[k],row[i]),(gold if role=='Lord' else darkleather) if j==1 else fabric)
        prev=row
    for j in range(3):
        r=.116-.012*j
        z=1.426+.038*j
        section(b,[(z,-.005,r,r+.018),(z+.026,-.003,r+.006,r+.012),
                   (z+.054,0,r-.013,r-.006)],fabric,blendweights(S,N,.31+j*.31))
    # Collar stays continuous in head turns and sword swings.
    section(b,[(1.483,0,.082,.083),(1.539,0,.079,.078),(1.586,0,.071,.070)],
            mail if role in ('Lord','Guard') else fabric,N)
    b.ell((.159,-.088,1.39),(.013,.029,.028),gold if role=='Lord' else darkleather,S,12,6)
    b.ell((.17,-.088,1.39),(.008,.015,.015),steel,S,10,5)


def helm(b):
    # Fully sealed visor channel, rounded skull and swept brow. Leave a
    # continuous dark opening for vision without showing sky through the head.
    section(b,[(1.542,-.008,.099,.098),(1.657,-.004,.122,.119),
               (1.713,-.008,.119,.121)],pupil,n=32)
    section(b,[(1.54,-.009,.108,.106),(1.558,-.006,.121,.113),
               (1.603,.002,.135,.121),(1.657,.003,.146,.126),
               (1.664,.003,.142,.124)],steel,n=32)
    top = [(1.793,-.017,.105,.104),(1.823,-.023,.083,.080),
           (1.837,-.025,.075,.07)] if alt else [
           (1.786,-.022,.102,.103),(1.837,-.038,.064,.065),(1.87,-.043,.008,.009)]
    section(b,[(1.683,-.003,.143,.13),(1.705,-.006,.134,.13),
               (1.754,-.014,.123,.12)]+top,steel,n=32)
    for z,x,r,d,h,m in [(1.548,-.007,.119,.114,.011,gold),(1.654,.004,.147,.128,.009,edge),
                        (1.684,-.003,.145,.133,.011,gold),(1.739,-.013,.13,.126,.012,gold)]:
        section(b,[(z,x,r,d),(z+h,x,r-.002,d-.001)],m,n=32,caps=False)
    line=[(.116,1.55),(.154,1.657),(.145,1.691),(.114,1.753),(.084,1.789),
          (.051,1.823)] + ([(.048,1.84),(-.1,1.84)] if alt else [(-.043,1.87)])
    for (x,z),(u,v) in zip(line,line[1:]):
        b.rod((x,0,z),(u,0,v),.008,gold,H,8)
    # Breathing ports follow the curved cheek plates.
    for sg in (-1,1):
        for i in range(5):
            a=.24+i*.174
            for j in range(2):
                z=1.596+.026*j
                b.ell((.002+(.136+.006*j)*cos(a),sg*(.122+.003*j)*sin(a),z),
                      (.005,.004,.009),pupil,H,7,4)
        b.ell((.004,.125*sg,1.683),(.025,.012,.025),gold,H,12,6)
        b.ell((.004,.135*sg,1.683),(.013,.006,.013),darksteel,H,10,5)
        for i in range(5):
            a=.3+i*.56
            b.ell((-.011+.13*cos(a),sg*.129*sin(a),1.731),(.006,.006,.006),gold,H,7,4)


def cowl(b,role,alt=False):
    if role=='Lord':
        helm(b)
        scarf(b,lordcloth)
    elif role=='Guard':
        crown=[(1.727,-.014,.133,.126),(1.762,-.019,.124,.116),
               (1.80,-.027,.105,.095),(1.832,-.031,.068,.059)]
        crown += [(1.841,-.039,.038,.04),(1.845,-.04,.01,.01)] if alt else [
                  (1.87,-.044,.027,.029),(1.884,-.052,.004,.004)]
        section(b,[(1.703,-.011,.127,.124)]+crown,steel,n=32)
        b.rod((.124,0,1.731),(.147,0,1.633),.011,steel,H,10,.008)
        b.ell((.135,0,1.719),(.008,.016,.016),gold,H,10,5)
        for sg in (-1,1):
            points=[(-.084,sg*.105,1.718),(.059,sg*.112,1.716),
                    (.072,sg*.099,1.612),(.069,sg*.095,1.579),
                    (.025,sg*.111,1.565),(-.086,sg*.097,1.57)]
            b.poly(points,steel if alt else mail,H)
            b.rod(points[2],points[3],.004,gold,H,8)
            b.rod(points[3],points[4],.004,gold,H,8)
            b.ell((.037,sg*.115,1.68),(.012,.005,.012),gold,H,8,4)
        scarf(b,blue)
        # Riveted brow and side guard overlap the older helmet rim.
        section(b,[(1.699,-.011,.132,.131),(1.714,-.015,.132,.13),
                   (1.729,-.018,.124,.128)],darksteel,n=30)
        for i in range(12):
            a=i*pi/6
            b.ell((-.014+.133*cos(a),.131*sin(a),1.713),(.006,.006,.006),gold,H,7,4)
    elif role=='Archer':
        if alt:
            original_cowl(b,role,True)
        else:
            # Hood folds extend onto the shoulders, with a continuous opening.
            rows=[]
            for j,(z,x,r,w,a0) in enumerate(((1.425,-.012,.16,.18,.64),
                       (1.53,-.022,.132,.128,.76),(1.648,-.015,.145,.122,.65),
                       (1.703,-.011,.147,.117,.48),(1.735,-.008,.14,.11,0),
                       (1.799,-.032,.108,.084,0),(1.824,-.048,.019,.022,0))):
                line=[]
                for i in range(25):
                    a=a0+(2*pi-2*a0)*i/24
                    wgt=(S,N,H)[min(j,2)]
                    line.append(b.vert((x+r*cos(a),w*sin(a),z+.006*cos(5*a)),wgt,(i/24,j/6)))
                if rows:
                    p=rows[-1]
                    for i in range(24):
                        b.face((p[i],p[i+1],line[i+1],line[i]),sage)
                rows.append(line)
            b.face(rows[-1][:-1],sage)
        scarf(b,sage)
    else:
        if alt:
            original_cowl(b,role,True)
        else:
            section(b,[(1.711,-.01,.118,.11),(1.757,-.012,.123,.112),
                       (1.795,-.028,.108,.095),(1.808,-.043,.082,.061),
                       (1.817,-.048,.035,.026)],russet)
            section(b,[(1.706,-.012,.122,.114),(1.724,-.012,.129,.117),
                       (1.742,-.016,.124,.114)],darkleather)
        scarf(b,cream if alt else russet)
    if role in ('Lord','Guard'):
        for side,sg in [('l',-1),('r',1)]:
            u='upperarm_'+side
            shoulder=blendweights('clavicle_'+side,u,.68)
            g=gold if role=='Lord' else darksteel
            elbow=BONES['lowerarm_'+side][0]
            b.ell(elbow,(.060,.058,.064),darksteel,
                  blendweights(u,'lowerarm_'+side,.5),14,7)
            b.ell((-.013,sg*.214,1.392),(.107,.099,.088),steel,shoulder,20,9)
            b.rings([((-.013,sg*.214,z),r,r-.007,shoulder)
                     for z,r in ((1.371,.107),(1.38,.111),(1.388,.108))],g,20,False)
            for i in range(5):
                a=.2+.68*i
                b.ell((-.013+.104*cos(a),sg*(.214+.097*sin(a)),1.402),
                      (.006,.006,.006),g,shoulder,7,4)
    else:
        for side,sg in [('l',-1),('r',1)]:
            u='upperarm_'+side
            b.ell((-.014,sg*.187,1.377),(.084,.083,.067),
                  sage if role=='Archer' else wool,blendweights('clavicle_'+side,u,.7),14,7)


def variant_details(b, role):
    if role == 'Villager':
        b.box((.024,-.205,.93),(.10,.074,.151),darkleather,'pelvis')
        b.box((.083,-.203,.957),(.026,.057,.105),leather,'pelvis')
    elif role == 'Archer':
        b.rings([((-.012,-.18,.86),.042,.05,'pelvis'),
                 ((-.012,-.18,.902),.066,.058,'pelvis'),
                 ((-.012,-.18,.99),.062,.056,'pelvis'),
                 ((-.012,-.18,1.025),.046,.046,'pelvis')],darkleather,16)


def equipment(b,role):
    start=len(b.vertices)
    old_equipment(b,role)
    if role=='Archer':
        for i in range(start,len(b.vertices)):
            if S in b.weights[i]:
                x,y,z=b.vertices[i]
                # Cant the quiver outward so the fletching clears the hood.
                b.vertices[i]=(x+.053,y+(z-1.08)*.136,z)


def chest_armor(b,role,dye):
    if role == 'Villager':
        # A shaped leather bib and two narrow sewn edge bands, tapering
        # inward at the waist and flaring into the apron over both thighs.
        rows=[]
        for z,x,r,w in [(1.358,.144,.097,S),(1.268,.141,.112,S),
               (1.19,.134,.131,'spine_01'),(1.087,.124,.135,'spine_01'),
               (1.016,.131,.15,'pelvis'),(.926,.153,.164,'pelvis'),
               (.798,.178,.169,{'pelvis':.62,'thigh_l':.19,'thigh_r':.19})]:
            row=[]
            for i,u in enumerate((-1,-.92,-.6,-.3,0,.3,.6,.92,1)):
                row.append(b.vert((x-.035*u*u,u*r,z+.004*cos(8*u)),w,(u,z)))
            if rows:
                prev=rows[-1]
                for i in range(8):
                    b.face((prev[i],row[i],row[i+1],prev[i+1]),
                           darkleather if i in (0,7) else leather)
            rows.append(row)
        for sg in (-1,1):
            b.ell((.127,sg*.084,1.306),(.006,.008,.008),gold,S,8,4)
    elif role == 'Archer':
        vest=[(1.07,.117,.153,'pelvis'),(1.18,.126,.161,'spine_01'),
              (1.33,.145,.202,S),(1.433,.086,.119,S)]
        b.rings([((0,0,z),x,y,w) for z,x,y,w in vest],dye,28)
        for z,x,y,w in vest[1:3]:
            for j in range(12):
                a=j*pi/6
                b.ell((x*cos(a),y*sin(a),z),(.006,.006,.006),darksteel,w,7,4)
        points=[(.14,-.072,1.361),(.151,-.028,1.303),(.147,.02,1.25),
                (.128,.074,1.191),(.099,.111,1.126),(.079,.127,1.073)]
        for i,(a,c) in enumerate(zip(points,points[1:])):
            b.strap(a,c,.042,leather if not alt else darkleather,
                    blendweights(S,'spine_01',i/4),axis=(0,.77,.63))
        b.ell((.145,.021,1.25),(.012,.026,.026),gold,S,12,5)
    else:
        start=len(b.vertices)
        old_chest(b,role,dye)
        # Tuck the upper ends of the two harness straps inside the collar.
        for i in range(start,len(b.vertices)):
            x,y,z=b.vertices[i]
            if .08 < x < .114 and .132 < abs(y) < .169 and 1.389 < z < 1.423:
                b.vertices[i]=(x-.023,y*.78,z-.012)


def cape(b):
    # Pleats run through three original cloth bones. The outer braid and
    # heraldic lozenges share seams with the cloth so they cannot drift apart.
    rows=[]
    for j in range(31):
        t=j/30
        w=blendweights('cape_01','cape_02',min(1,t/.31)) if t<.31 else blendweights('cape_02','cape_03',min(1,(t-.31)/.36))
        row=[]
        for i in range(33):
            u=i/16-1
            x=-.122-.111*t-.043*sin(pi*t)+.054*u*u*(1-t)+(.011+.009*t)*cos(5*pi*u+.56*t)
            y=u*(.187+.104*t)
            z=1.45-.87*t-.043*u*u+.008*t*cos(16*u)
            row.append(b.vert((x,y,z),w,(i/32,t)))
        if j:
            prev=rows[-1]
            for i in range(32):
                x,y=abs(i-15.5),abs(j-13)
                sigil=(x+y==6.5 or (x+y<4 and (x<1 or not y)))
                m=gold if j==30 or i in (0,31) or sigil else (darkwool if j>=28 or i in (1,30) else lordcloth)
                b.face((prev[i],prev[i+1],row[i+1],row[i]),m)
        rows.append(row)


# Rich but subdued cloth dyes and weathered metal under the native HDR sky.
tints={lordcloth:0x952c23,navy:0x24405e,blue:0x27536d,sage:0x476044,
       russet:0x763f2d,wool:0xbb9868,pewter:0x4e575c,steel:0x889399,
       gold:0xdaaa51,brightbrass:0xc18c4f,skin:0xc89270,leather:0x895437}
data={'meshes':{},'surfaces':{}}
for role in ['Villager','Guard','Archer','Lord']:
    for alt in [False,True]:
        arm=rig('Armature')
        b=create_role(role,alt)
        obj=b.finish(arm)
        path=OUT/(b.name+'.fbx')
        export(path,[arm,obj])
        obj.hide_set(True)
        arm.name='Rig_'+b.name
        arm.hide_set(True)
        labels=[m.name for m in obj.data.materials]
        data['meshes'][b.name]={'slots':labels,'used':list(range(len(labels))),
                                 'vertices':len(b.vertices),'bones':len(BONES)}
        for label in labels:
            props=MAT[label].node_tree.nodes['Principled BSDF'].inputs
            rgb=list(props['Base Color'].default_value[:3])
            if label in tints:
                rgb=[((tints[label]>>i)&255)/255 for i in (16,8,0)]
            linear=[round(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4,6) for x in rgb]
            data['surfaces'][label]=linear+[round(props[k].default_value,4) for k in ('Roughness','Metallic')]
        print('V27',b.name,len(b.vertices),len(labels))
(OUT/'People27.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
