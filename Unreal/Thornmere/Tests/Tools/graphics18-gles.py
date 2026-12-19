#!/usr/bin/env python
"""Render actual engine3.js GLSL and captured M buffers on OpenGL ES 3.
Usage: python /tmp/detail18-gpu.py [engine3.js] [street|vista|rain] [capture directory] [atlas file|none]
Exports raw screenshots as evidence and reports CPU software render timings if running on llvmpipe.
"""
import ctypes as C,os,sys,re,json,math,time,struct,tempfile
os.environ['EGL_PLATFORM']='surfaceless'
E=C.CDLL("libEGL.so.1");G=C.CDLL("libGLESv2.so.2")
from pathlib import Path
from PIL import Image
i=C.c_int;uint=C.c_uint;ptr=C.c_void_p;char=C.c_char_p;fl=C.c_float
def fn(lib,name,ret,args):
 f=getattr(lib,name);f.restype=ret;f.argtypes=args;return f
def egl(name,ret,args):return fn(E,name,ret,args)
def gl(name,ret,args):return fn(G,name,ret,args)
d=egl('eglGetDisplay',ptr,[ptr])(None)
a,b=i(),i()
assert egl('eglInitialize',uint,[ptr,C.POINTER(i),C.POINTER(i)])(d,C.byref(a),C.byref(b)),hex(E.eglGetError())
assert egl('eglBindAPI',uint,[uint])(0x30A0)
cfg=ptr();n=i()
attrs=(i*13)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3025,24,0x3038)
assert egl('eglChooseConfig',uint,[ptr,C.POINTER(i),C.POINTER(ptr),i,C.POINTER(i)])(d,attrs,C.byref(cfg),1,C.byref(n)) and n.value
sourcefile=Path(sys.argv[1] if len(sys.argv)>1 else str(Path(__file__).resolve().parent.parent.parent/'Content/Valley/engine3.js'))
mode=sys.argv[2] if len(sys.argv)>2 else 'vista'
directory=Path(sys.argv[3] if len(sys.argv)>3 else str(Path(tempfile.gettempdir())/'thornmere-graphics18'))
atlasfile=Path(sys.argv[4]) if len(sys.argv)>4 else sourcefile.parent/'material18.webp'
meta=json.loads((directory/(mode+'.json')).read_text())
sx,sy=meta['width'],meta['height']
surface=egl('eglCreatePbufferSurface',ptr,[ptr,ptr,C.POINTER(i)])(d,cfg,(i*5)(0x3057,sx,0x3056,sy,0x3038))
ctx=egl('eglCreateContext',ptr,[ptr,ptr,ptr,C.POINTER(i)])(d,cfg,None,(i*3)(0x3098,3,0x3038))
assert egl('eglMakeCurrent',uint,[ptr,ptr,ptr,ptr])(d,surface,surface,ctx),hex(E.eglGetError())
print("GL:",gl('glGetString',char,[uint])(0x1F02),gl('glGetString',char,[uint])(0x1F01))
shaderstr=re.findall(r'shader\(gl\.(VERTEX_SHADER|FRAGMENT_SHADER),`([\s\S]+?)`(?:,shadowProgram)?\)',sourcefile.read_text())
assert len(shaderstr)==4,len(shaderstr)
create=gl('glCreateShader',uint,[uint])
source=gl('glShaderSource',None,[uint,i,C.POINTER(char),ptr])
compile=gl('glCompileShader',None,[uint])
get=gl('glGetShaderiv',None,[uint,uint,C.POINTER(i)])
info=gl('glGetShaderInfoLog',None,[uint,i,C.POINTER(i),ptr])
pg=gl('glCreateProgram',uint,[])
attach=gl('glAttachShader',None,[uint,uint])
link=gl('glLinkProgram',None,[uint])
progget=gl('glGetProgramiv',None,[uint,uint,C.POINTER(i)])
proginfo=gl('glGetProgramInfoLog',None,[uint,i,C.POINTER(i),ptr])
programs=[]
for k,(kind,code) in enumerate(shaderstr):
 assert '${' not in code,'Shader interpolated: adapt test harness'
 if kind=='VERTEX_SHADER':programs.append(pg())
 sh=create(0x8B31 if kind=='VERTEX_SHADER' else 0x8B30)
 src=char(("#version 300 es\nprecision highp float;\n"+code).encode())
 source(sh,1,C.byref(src),None);compile(sh)
 ok=i();get(sh,0x8B81,C.byref(ok))
 log=C.create_string_buffer(8192);info(sh,8192,None,C.byref(log))
 print('Shader',k,kind,'OK' if ok.value else 'FAIL',log.value.decode())
 assert ok.value
 attach(programs[-1],sh)
 if kind=='FRAGMENT_SHADER':
  link(programs[-1]);progget(programs[-1],0x8B82,C.byref(ok));proginfo(programs[-1],8192,None,C.byref(log))
  print('Link',k,'OK' if ok.value else 'FAIL',log.value.decode())
  assert ok.value
print('PASS: Both production GLSL programs compile and link in real GLES')
clearcolor=gl('glClearColor',None,[fl,fl,fl,fl]);clear=gl('glClear',None,[uint]);viewport=gl('glViewport',None,[i,i,i,i])
enable=gl('glEnable',None,[uint]);enable(0x0B71)
def create_obj(name):
 v=uint();gl('glGen'+name,None,[i,C.POINTER(uint)])(1,C.byref(v));return v.value
def use(p):gl('glUseProgram',None,[uint])(p)
def unif(p,name,*vals):
 u=gl('glGetUniformLocation',i,[uint,char])(p,name.encode())
 if u==-1:return False
 if len(vals)==1 and type(vals[0]) in (int,bool):gl('glUniform1i',None,[i,i])(u,int(vals[0]))
 else:gl('glUniform%df'%len(vals),None,[i]+[fl]*len(vals))(u,*vals)
 return True
bind=gl('glBindBuffer',None,[uint,uint]);bufferdata=gl('glBufferData',None,[uint,C.c_size_t,ptr,uint])
vattr=gl('glVertexAttribPointer',None,[uint,i,uint,C.c_ubyte,i,ptr])
enablea=gl('glEnableVertexAttribArray',None,[uint]);disablea=gl('glDisableVertexAttribArray',None,[uint])
divisor=gl('glVertexAttribDivisor',None,[uint,uint])
def gpu_buffer(payload,usage=0x88E4):
 buf=create_obj('Buffers');bind(0x8892,buf);bufferdata(0x8892,len(payload),char(payload),usage);return buf
def base_pointers(buf):
 bind(0x8892,buf);vattr(0,3,0x1406,0,16,None);vattr(1,4,0x1401,1,16,ptr(12))
mesh=(directory/meta['sceneMesh']).read_bytes()
buf=gpu_buffer(mesh,0x88E0);base_pointers(buf)
for n in (0,1):enablea(n)
groups=[]
for group in meta['entries']:
 # Exact template and transformed instance arrays from M.
 b=(directory/group['mesh']).read_bytes()
 x=(directory/group['transforms']).read_bytes()
 assert len(x)==group['n']*24 and len(b)==group['vertices']*16
 groups.append((gpu_buffer(b),gpu_buffer(x,0x88E0),group['vertices'],group['n']))
assert len(mesh)%48==0
print('Render',mode+':',len(mesh)//48,'stream triangles +',len(groups),'groups')
bindtex=gl('glBindTexture',None,[uint,uint]);texparam=gl('glTexParameteri',None,[uint,uint,i]);TEX=0x0DE1
teximage=gl('glTexImage2D',None,[uint,i,i,i,i,i,uint,uint,ptr]);mipmap=gl('glGenerateMipmap',None,[uint])
active=gl('glActiveTexture',None,[uint]);active(0x84C0)
tx=create_obj('Textures');bindtex(TEX,tx)
earth=(directory/'earth.raw').read_bytes()
assert len(earth)==2048*2048*4
teximage(TEX,0,0x1908,2048,2048,0,0x1908,0x1401,char(earth));mipmap(TEX)
for pname,tmode in ((0x2800,0x2601),(0x2801,0x2703),(0x2802,0x812F),(0x2803,0x812F)):texparam(TEX,pname,tmode)
active(0x84C2)
mx=create_obj('Textures');bindtex(TEX,mx)
has_atlas=atlasfile.exists() and meta['textured']
if has_atlas:
 m=Image.open(atlasfile).convert('RGBA')
 atlas_w,atlas_h=m.size
 teximage(TEX,0,0x1908,atlas_w,atlas_h,0,0x1908,0x1401,char(m.tobytes()))
 print('Material atlas',atlasfile.name,atlas_w,atlas_h,'alpha extrema',m.getchannel('A').getextrema())
else:
 teximage(TEX,0,0x1908,1,1,0,0x1908,0x1401,char(bytes((128,128,128,255))))
 print('Procedural fallback material texture')
mipmap(TEX)
for pname,tmode in ((0x2800,0x2601),(0x2801,0x2703),(0x2802,0x812F),(0x2803,0x812F)):texparam(TEX,pname,tmode)
active(0x84C1);ds=create_obj('Textures');bindtex(TEX,ds)
S=2048
teximage(TEX,0,0x81A6,S,S,0,0x1902,0x1405,None)
for pname,tmode in ((0x2800,0x2601),(0x2801,0x2601),(0x2802,0x812F),(0x2803,0x812F),(0x884C,0x884E),(0x884D,0x0203)):texparam(TEX,pname,tmode)
fb=create_obj('Framebuffers');boundFB=gl('glBindFramebuffer',None,[uint,uint]);boundFB(0x8D40,fb)
gl('glFramebufferTexture2D',None,[uint,uint,uint,uint,i])(0x8D40,0x8D00,TEX,ds,0)
gl('glDrawBuffers',None,[i,C.POINTER(uint)])(1,(uint*1)(0))
gl('glReadBuffer',None,[uint])(0)
assert gl('glCheckFramebufferStatus',uint,[uint])(0x8D40)==0x8CD5
bindtex(TEX,0);draw=gl('glDrawArrays',None,[uint,i,i]);drawInst=gl('glDrawArraysInstanced',None,[uint,i,i,i]);finish=gl('glFinish',None,[])
def draw_groups(p):
 if not groups:return
 unif(p,'grouped17',1);enablea(2);enablea(3);divisor(2,1);divisor(3,1)
 for b,x,v,n in groups:
  base_pointers(b);bind(0x8892,x);vattr(2,4,0x1406,0,24,None);vattr(3,2,0x1406,0,24,ptr(16));drawInst(4,0,v,n)
 divisor(2,0);divisor(3,0);disablea(2);disablea(3);unif(p,'grouped17',0)
def settings(p):
 for name in ('center','camera','street','scale','lens','bounds','extent','sunLean','stamp','wetness','shadowPower','mist','daylight','atmosphere18','actualSun18','horizon18','zenith18','skyFill18','season20','textureQuality20'):
  if name not in meta:continue
  vals=meta[name];vals=tuple(float(v) for v in vals) if isinstance(vals,list) else (float(vals),)
  unif(p,name,*vals)
 for name,no in [('earth',0),('depthMap',1),('materialAtlas18',2)]:unif(p,name,no)
 unif(p,'textured18',int(has_atlas))
 # Defaults are turned into actual values in preview capture as shader inputs settle.
 sky=meta.get('sky',{})
 if 'actualSun18' not in meta:unif(p,'actualSun18',*sky.get('sun',[-.45,.3,.8]))
 if 'atmosphere18' not in meta:unif(p,'atmosphere18',.2,.08,.00010,.88)
 if 'horizon18' not in meta:unif(p,'horizon18',.72,.8,.84)
 if 'zenith18' not in meta:unif(p,'zenith18',.27,.47,.7)
 if 'skyFill18' not in meta:unif(p,'skyFill18',.43)
def error(label):
 err=gl('glGetError',uint,[])();assert err==0,f'{label}: {hex(err)}'
def frame():
 boundFB(0x8D40,fb);active(0x84C1);bindtex(TEX,0)
 start=time.perf_counter();p=programs[1];use(p);settings(p);unif(p,'grouped17',0)
 viewport(0,0,S,S);clear(0x100);base_pointers(buf)
 startVertex=min(len(mesh)//16,meta['shadowFirst']);draw(4,startVertex,len(mesh)//16-startVertex);draw_groups(p)
 finish();depth_ms=(time.perf_counter()-start)*1000;error('depth')
 boundFB(0x8D40,0);bindtex(TEX,ds)
 p=programs[0];use(p);settings(p);unif(p,'grouped17',0)
 start=time.perf_counter();viewport(0,0,sx,sy);clearcolor(.52,.62,.61,1.);clear(0x4000|0x100);base_pointers(buf)
 draw(4,0,len(mesh)//16);draw_groups(p)
 finish();shade_ms=(time.perf_counter()-start)*1000;error('shaded')
 return depth_ms,shade_ms
samples=[frame() for _ in range(3)]
print('Depth / shaded software milliseconds (not GPU FPS):',[(round(x),round(y)) for x,y in samples])
image=C.create_string_buffer(sx*sy*4)
gl('glReadPixels',None,[i,i,i,i,uint,uint,ptr])(0,0,sx,sy,0x1908,0x1401,image);error('readPixels')
# Check actual frame output is not blank or a single color.
im=Image.frombytes('RGBA',(sx,sy),image.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
px=im.load();unique={px[x,y] for x in range(0,sx,13) for y in range(0,sy,11)}
assert len(unique)>=300,f'Blank/constant frame {len(unique)}'
outfile=directory/(mode+('gpu' if has_atlas else 'fallback')+'.png');im.save(outfile)
print('PASS: Actual world geometry, including',len(groups),'GPU-instanced groups, depth + color at',sx,sy,'with',len(unique),'sampled colors; 0 GL errors')
print('Screenshot',outfile)
# An additional deterministic synthetic scene exercises alpha rejection in
# production shaded AND shadow programs. Fully transparent leaf textures
# must be equivalent to the same scene with no leaf geometry, including
# a leaf that is drawn as an instance. Opaque versions must change pixels.
if 'materialAtlas18' in sourcefile.read_text() and has_atlas and os.environ.get('CUTOUT_TEST18','1')=='1':
 print('Running transparent-versus-no-geometry shadow/color oracle')
 def vert(x,y,z,r,g,b,a):return struct.pack('<fffBBBB',x,y,z,r,g,b,a)
 def quad(x1,y1,x2,y2,z,rgba,mat):
  points=[(x1,y1,z),(x2,y1,z),(x2,y2,z),(x1,y2,z)]
  uv=[(0,0),(255,0),(255,255),(0,255)]
  return b''.join(vert(*points[k],*([*uv[k],211,mat] if mat in (16,17) else [*rgba,mat])) for k in [0,1,2,2,3,0])
 floor=quad(-70,-50,70,50,0,[130,110,80],0)
 oak=quad(-25,-14,25,14,18,[0,0,0],16)
 needle=quad(-4,-5,4,5,17,[0,0,0],17)
 xforms=b''.join(struct.pack('<ffffff',x,y,0,1,1,0) for y in (-33,33) for x in (-40,0,40))
 groups_leaf=[(gpu_buffer(needle),gpu_buffer(xforms),6,6)]
 meta={'center':[0,0,0],'camera':[1,0,1,0],'scale':[.012,.018],'extent':95,'bounds':[-100,-100,200,200],
       'sky':{},'street':[0,0,200,0],'lens':[1,1],'sunLean':[.724,-.322],'stamp':57,'wetness':0,'shadowPower':1,
       'mist':0,'daylight':[1,1,1],'shadowFirst':0,'atmosphere18':[.15,.045,.0001,.88],
       'actualSun18':[-.567,.252,.784],'horizon18':[.73,.79,.82],'zenith18':[.27,.48,.68],'skyFill18':.43}
 def set_alpha_atlas(alpha):
  # Test fixture: plain opaque or all-transparent 3x3 atlas, no user asset edit.
  active(0x84C2);bindtex(TEX,mx)
  teximage(TEX,0,0x1908,1536,1536,0,0x1908,0x1401,char(bytes((94,129,67,alpha))*1536*1536));mipmap(TEX);active(0x84C1)
 def render_bytes(with_leaves,alpha):
  global buf,mesh,groups
  mesh=floor+oak if with_leaves else floor
  buf=gpu_buffer(mesh)
  groups=groups_leaf if with_leaves else []
  set_alpha_atlas(alpha);frame()
  storage=C.create_string_buffer(sx*sy*4)
  gl('glReadPixels',None,[i,i,i,i,uint,uint,ptr])(0,0,sx,sy,0x1908,0x1401,storage);error('alpha oracle read')
  return storage.raw
 no_leaves=render_bytes(False,255)
 invisible=render_bytes(True,0)
 opaque=render_bytes(True,255)
 assert no_leaves==invisible,'Fully transparent foliage must not paint color or write shadow depth'
 changed=sum(a!=b for a,b in zip(no_leaves,opaque))
 assert changed>sx*sy*.05,'Opaque leaves did not produce visible direct + instanced geometry'
 print('PASS: Alpha-cutout oracle, fully transparent direct/instanced foliage leaves no color OR shadow trace; opaque coverage changes',changed,'channel values.')
