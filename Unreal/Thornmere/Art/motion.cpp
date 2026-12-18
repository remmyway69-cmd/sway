// Thornmere • original skeletal animation bake. Metres, Z up, local X forward.
// From Thornmere: g++ -std=c++17 -O3 -fopenmp Art/motion.cpp -l:libwebp.so.7 -o /tmp/bake
// /tmp/bake Content/Valley/
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>
#include <cstdint>
using namespace std;
extern "C" size_t WebPEncodeRGBA(const unsigned char*,int,int,int,float,unsigned char**);
extern "C" void WebPFree(void*);
constexpr double pi=M_PI;
double sat(double x){return clamp(x,0.,1.);}
double smooth(double t){t=sat(t);return t*t*(3-2*t);}
double wave(double x){return sin(2*pi*x);}
double pulse(double t,double a,double b,double c){return smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));}
struct V{
 double x=0,y=0,z=0;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(double a)const{return {x*a,y*a,z*a};}
 double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this*(1/sqrt(dot(*this)+1e-13));}
};
V lerp(V a,V b,double t){return a+(b-a)*t;}
V X{1,0,0},Y{0,1,0},Z{0,0,1};
V joint(V a,V b,V axis,double len){
 V d=b-a,u=d.unit();return lerp(a,b,.5)+(axis-u*u.dot(axis)).unit()*sqrt(max(.001,len*len-d.dot(d)*.25));
}
using C=unsigned;
C gold=0xeeb558,brass=0xbf7536,steel=0x92a6b0,bright=0xe1eef0,mail=0x45505a,
 dark=0x231f25,leather=0x633521,brown=0x954b28,skin=0xd79157,ivory=0xffdda2,wood=0xba7838;
struct Point{V p,n;};
constexpr int aa=3;
struct Rig{
 int w,h,ax,ay;double size;
 vector<float> depth;vector<C> rgb;
 double co,si,fall=0;
 Rig(int W,int H,int scale,int anchor,double theta):
  w(W*aa),h(H*aa),ax(w/2),ay(anchor*aa),size(scale*aa),depth(w*h,-100),rgb(w*h),co(cos(theta)),si(sin(theta)){}
 V rot(V p){
  double x=p.x*cos(fall)-p.z*sin(fall),z=p.z*cos(fall)+p.x*sin(fall);
  double u=x*si+p.y*co;
  return {x*co-p.y*si,.64*u-.768375*z,.768375*u+.64*z};
 }
 Point project(V v,V n){
  V p=rot(v);return {{ax+p.x*size,ay+p.y*size+size*.075*sin(fall),p.z},rot(n)};
 }
 static C light(V n,C tint,double metal){
  n=n.unit();double key=max(0.,n.dot({-.53,-.775,.35})),f=.53+.68*key-.12*n.y;
  double rim=pow(max(0.,n.dot({.7,-.68,-.12})),4)*.44;
  double spec=max(0.,n.dot({-.327,-.47,.819}));spec=spec*spec;spec*=spec;spec*=spec;spec*=spec;
  double shine=spec*(metal*192+11)+rim*152;
  return (int(min(255.,(tint>>16)*f+shine+5))<<16)|
    (int(min(255.,((tint>>8)&255)*f+shine*.94+5))<<8)|
    int(min(255.,(tint&255)*(f+.05)+shine*.78+10));
 }
 void tri(Point a,Point b,Point c,C color,double metal){
  V u=b.p-a.p,v=c.p-a.p;double det=u.x*v.y-u.y*v.x;if(abs(det)<1e-7)return;
  int left=max(0,int(min({a.p.x,b.p.x,c.p.x}))),right=min(w-1,int(max({a.p.x,b.p.x,c.p.x})));
  int top=max(0,int(min({a.p.y,b.p.y,c.p.y}))),bottom=min(h-1,int(max({a.p.y,b.p.y,c.p.y})));
  V du=b.n-a.n,dv=c.n-a.n;
  for(int j=top;j<=bottom;j++)for(int i=left;i<=right;i++){
   double x=i+.5-a.p.x,y=j+.5-a.p.y,m=(x*v.y-y*v.x)/det,n=(u.x*y-u.y*x)/det;
   if(m<0||n<0||m+n>1)continue;
   int k=j*w+i;double z=a.p.z+m*u.z+n*v.z;if(depth[k]>=z)continue;
   depth[k]=z;rgb[k]=light(a.n+du*m+dv*n,color,metal);
  }
 }
 void face(V a,V b,V c,C color,double metal=0){
  V n=(b-a).cross(c-a).unit();if(rot(n).z<0)n=n*(-1);
  tri(project(a,n),project(b,n),project(c,n),color,metal);
 }
 void panel(V a,V b,V c,V d,C color,double metal=0){face(a,b,c,color,metal);face(c,d,a,color,metal);}
 void band(Point* a,Point* b,int n,C color,double metal){
  for(int i=0;i<n;i++){int j=(i+1)%n;tri(a[i],b[i],b[j],color,metal);tri(b[j],a[j],a[i],color,metal);}
 }
 void rod(V a,V b,double r,double s,C color,double metal=0){
  V u=(b-a).unit(),v=u.cross(abs(u.z)>.93?Y:Z).unit(),l=u.cross(v);
  constexpr int n=10;Point first[n],last[n];V tilt=u*((r-s)/sqrt(.00001+(a-b).dot(a-b)));
  for(int j=0;j<n;j++){V dir=v*cos(j*2*pi/n)+l*sin(j*2*pi/n);
   first[j]=project(a+dir*r,dir+tilt);last[j]=project(b+dir*s,dir+tilt);}
  band(first,last,n,color,metal);
  for(int j=0;j<n;j++){
   int k=(j+1)%n;tri(project(a,u*(-1)),first[j],first[k],color,metal);tri(project(b,u),last[j],last[k],color,metal);
  }
 }
 void ball(V p,double x,double y,double z,C color,double metal=0){
  constexpr int n=14,m=10;Point ring[2][n];
  for(int j=0;j<=m;j++){
   double a=j*pi/m;
   for(int i=0;i<n;i++){
    double b=i*2*pi/n;V d={sin(a)*cos(b),sin(a)*sin(b),cos(a)};
    ring[j%2][i]=project(p+V{x*d.x,y*d.y,z*d.z},V{d.x/x,d.y/y,d.z/z});
   }
   if(j)band(ring[(j+1)%2],ring[j%2],n,color,metal);
  }
 }
 void finish(unsigned char *out,int pitch){
  for(int j=0;j<h;j+=aa)for(int i=0;i<w;i+=aa){
   int r=0,g=0,b=0,count=0;
   for(int y=j;y<j+aa;y++)for(int x=i;x<i+aa;x++){
    int k=y*w+x;if(depth[k]<-90)continue;C col=rgb[k];
    // Fine silhouette and contact ink. Avoid flattening interiors.
    double ink=1;
    if(x>1&&y>1&&x<w-2&&y<h-2){
     if(min({depth[k+2],depth[k-2],depth[k+2*w],depth[k-2*w]})<-90)ink=.52;
     else if(max({depth[k+2],depth[k-2],depth[k+2*w],depth[k-2*w]})>depth[k]+.12)ink=.68;
    }
    r+=(col>>16)*ink;g+=((col>>8)&255)*ink;b+=(col&255)*ink;count++;
   }
   if(count){unsigned char *p=out+((j/aa)*pitch+i/aa)*4;p[0]=r/count;p[1]=g/count;p[2]=b/count;p[3]=255*count/(aa*aa);}
  }
 }
 // Constant ground-relative velocity throughout stance. Recover via a cubic
 // with matched toe-off and heel-strike velocities.
 V step(double phase,double stance,double stride,double lift){
  phase-=floor(phase);double t=sat((phase-stance)/(1-stance));
  return {stride*(stance*.5-phase+smooth(t)),0,lift*pow(sin(pi*t),1.55)};
 }
 void horse(double t,bool moving,bool run,bool jump,double bob){
  C bay=0x914026,shade=0x58281d,tail=0x301e20;
  V body={0,0,1.23+bob};
  for(int side:{-1,1})for(int front:{-1,1}){
   double phase=t+(run?(.14*(side+1)/2+(front>0?.37:0)):(side*front>0?.5:0));
   V foot={front*.64,.158*side,.10};
   if(moving)foot=foot+step(phase,run?.244:.42,run?4.35:2.52,run?.37:.26);
   if(jump)foot=foot+V{front>0?-.28:-.48,0,.50}*sin(pi*t);
   V hip=body+V{front*.52,.157*side,.02};
   V knee=joint(hip,foot,X*front,.653);
   V fet=lerp(knee,foot,.81)-X*.059;
   if(front<0){
    V stifle=lerp(hip,knee,.58)+X*.225;
    rod(hip,stifle,.184,.114,bay);rod(stifle,knee,.115,.069,bay);
   }else rod(hip,knee,.142,.066,bay);
   ball(knee,.076,.072,.078,shade);rod(knee,fet,.067,.046,shade);
   rod(fet,foot,.052,.061,side==front?ivory:shade);
   rod(foot,foot+V{.031,0,-.097},.067,.084,dark);
  }
  ball(body,.818,.331,.36,bay);
  for(int side:{-1,1}){
   ball(body+V{-.54,.128*side,.008},.325,.208,.363,bay);
   ball(body+V{.52,.112*side,.024},.273,.206,.355,bay);
   ball(body+V{-.12,.278*side,.117},.381,.069,.226,gold);
   ball(body+V{-.12,.294*side,.128},.363,.068,.207,0x11616a);
   rod(body+V{.14,.295*side,.17},body+V{.14,.225*side,-.29},.047,.04,leather);
   ball(body+V{-.38,.275*side,.19},.194,.096,.159,leather);
   rod(body+V{-.38,.36*side,.27},body+V{-.38,.37*side,.15},.032,.03,brass);
  }
  ball(body+Z*.316,.346,.283,.112,leather);
  double nod=moving?.082*wave(t*(run?1:2)-.19):.026*wave(t);
  V poll=body+V{.927+nod*.62,0,.74-nod},nose=poll+V{.282,0,-.357-nod*.3};
  rod(body+V{.46,0,.084},poll,.29,.129,bay);rod(poll,nose,.164,.107,bay);
  ball(poll,.17,.157,.15,bay);ball(nose,.129,.13,.11,shade);
  rod(lerp(poll,nose,.77),lerp(poll,nose,.86),.129,.129,leather);
  for(int side:{-1,1}){
   rod(poll+V{-.03,.08*side,.092},poll+V{-.06,.119*side,.263},.053,.008,shade);
   ball(poll+V{.073,.146*side,-.047},.04,.019,.032,dark);
   ball(poll+V{.088,.16*side,-.04},.009,.006,.01,ivory);
   V bit=nose+V{-.05,.12*side,.064};
   rod(bit,poll+V{-.056,.143*side,.07},.021,.023,leather);
   rod(bit,body+V{.356,.13*side,.642},.013,.013,dark);ball(bit,.042,.03,.04,gold,1);
  }
  for(int j=0;j<12;j++){
   V p=lerp(poll,body+V{.35,0,.4},j/12.)+V{-.055,0,.04};
   rod(p,p+V{-.155-(moving?.077:0),.085,.008*wave(t-j*.04)-.08},.077,.045,tail);
  }
  V root=body+V{-.73,0,.148};
  for(int j=0;j<7;j++){
   double a=j/7.;V next=root+V{moving?(run?-.14:-.10):-.038+.024*a,.028*wave(t-.064*j),-.075-.07*a+.033*wave(t-.055*j)};
   rod(root,next,.095-a*.036,.1-a*.058,tail);root=next;
  }
 }
 // phase [0,1), actions with a definite end use [0,1].
 void pose(int kind,int clip,double t){
  bool lord=kind<2,mount=kind==1,worker=kind>=8,pike=kind==2||kind==5,bow=kind==3||kind==6,red=kind>=5&&kind<=7;
  bool walk=clip==1,run=clip==2,jump=clip==3,attack=clip==4,loot=clip==5,hit=clip==6,dead=clip==7,moving=walk||run;
  C dye=lord?0x08757c:worker?(kind==8?0xb25223:0x60723f):red?0xbb2926:0x13749a;
  C trim=worker?0xdbb789:gold;
  C cape=lord?0x982733:red?0x79251b:0x173e5c;
  double breath=moving?0:.014*wave(t),up=jump?sin(pi*t):0;
  double prep=attack?pulse(t,0,.32,.58):0,cut=attack?pulse(t,.31,.56,1):0;
  double take=loot?pulse(t,0,.39,.96):0,lift=loot?pulse(t,.5,.77,1):0;
  double stun=hit?pulse(t,0,.27,1):dead?smooth(t*3):0;
  double force=dead?smooth((t-.11)/.72):0;
  fall=force*1.53-(dead?.083*pulse(t,.76,.88,1):0);
  double bob=moving?(.5-.5*cos(4*pi*(t-(run?.18:.29))))*(run?.115:.067):breath;
  if(mount){bob=moving?.062*wave(t*(run?1:2)):.014*wave(t);horse(t,moving,run,jump,bob);}
  double sway=moving?wave(t)*(run?.038:.029):0;
  V hip={.127*cut-.073*prep-.12*stun,sway,.912+(moving?bob-.074:0)-.40*take-.055*cut-.09*stun};
  if(mount)hip={-.076,0,1.68+bob+(moving?.055*wave(t*2-.24):0.)};
  V lean={(moving?(run?.154:.068):0)+.125*cut-.09*prep+.276*take-.186*stun+.17*up,0,0};
  V neck=hip+lean+Z*(.588+breath-.192*take-.034*cut-.065*up);
  for(int side:{-1,1}){
   V upper=hip+Y*(.113*side);
   V ankle={.08*side,.137*side,.102};
   if(moving)ankle=V{0,.111*side,.102}+step(t+(side<0?.5:0),run?.36:.573,run?2.66:1.52,run?.333:.165);
   if(jump)ankle=ankle+V{side*.29-.12,0,.32+.065*side}*up;
   if(attack||loot)ankle.x+=side*(.135*take+.208*cut+.066*prep);
   if(loot&&side<0)ankle.x-=.16*take;
   if(dead)ankle.z+=force*(.185+.092*side);
   if(mount)ankle=hip+V{-.021,.401*side,-.648};
   V knee=joint(upper,ankle,X+Y*(side*(mount?.64:take*.52)),.435);
   rod(upper,knee,.111,.081,worker?leather:mail,.3);
   rod(knee,ankle,.09,.059,leather);rod(knee,lerp(knee,ankle,.57),.09,.073,worker?brown:steel,.77);
   ball(knee,.095,.097,.094,worker?brown:steel,.74);
   rod(ankle,lerp(ankle,knee,.39),.075,.083,leather);
   rod(lerp(ankle,knee,.36),lerp(ankle,knee,.45),.087,.091,brass,.5);
   ball(ankle+V{.056,0,-.035},.144,.081,.067,leather);
   ball(ankle+V{.144,0,-.044},.083,.079,.05,worker?dark:mail,.65);
   if(mount)rod(ankle-Z*.08,hip+Y*(.314*side),.016,.016,brass);
  }
  // Tabard, chain skirt, girdle and gorget.
  V waist=lerp(hip,neck,.26),chest=lerp(hip,neck,.68);
  rod(hip-Z*.14,waist,.24,.182,dye);rod(hip-Z*.14,hip-Z*.105,.244,.24,trim,.61);
  ball(chest,.184,.258,.247,worker?dye:mail,.42);
  rod(waist,lerp(hip,neck,.79),.191,.221,dye);
  rod(waist-Z*.052,waist+Z*.022,.208,.207,leather);
  ball(waist+X*.209,.028,.054,.043,trim,.96);
  ball(waist+Y*.212,.069,.052,.092,brown);
  if(!worker){
   V sigil=chest+X*.22;
   rod(sigil-Z*.122,sigil+Z*.113,.025,.031,trim,.7);rod(sigil-Y*.077,sigil+Y*.077,.022,.022,trim,.8);
   ball(neck,.226,.258,.097,cape);
   ball(neck+X*.2,.04,.056,.054,gold,1);
  }
  if(lord||(!worker&&!bow)){
   V back=neck-X*.122;
   for(int j=0;j<7;j++){
    auto cloth=[&](double i,double f){
     double y=i/7.-.5;
     return back+V{-(.129+(moving?(run?.62:.33):.13)+up*.35+.042*wave(i*.41+t))*f,
      y*(.42+.25*f)+sway*f,-f*((mount?.51:.865)-(run?.2:0)-.27*take+.075*wave(t+i*.19))};
    };
    for(double f:{0.,.46,.948}){double end=f==0?.46:f==.46?.948:1.;
     panel(cloth(j,f),cloth(j+1,f),cloth(j+1,end),cloth(j,end),f>.9?gold:cape);}
   }
  }
  V head=neck+V{.032+take*.055,0,.193-.037*take};
  ball(head,.158,.144,.187,skin);
  if(!worker){
   ball(head+V{-.035,0,.034},.178,.166,.2,steel,.94);
   rod(head-Z*.046,head+Z*.083,.184,.173,mail,.6);
   rod(head+Z*.042,head+Z*.086,.191,.19,trim,.84);
   ball(head+X*.138,.065,.125,.074,dark);
   rod(head+V{.191,0,.06},head+V{.192,0,-.107},.021,.025,gold,.86);
   if(lord){
    for(int j=0;j<7;j++){
     double a=j/7.;V start=head+V{-.059-a*.39,0,.202+.133*sin(a*pi)-a*a*.18};
     ball(start,.067,.045,.077-.04*a,0xcd3432);
    }
   }
  }else{
   ball(head-X*.05+Z*.016,.163,.169,.171,0x46271f);
   ball(head+Z*.12,.227,.201,.06,kind==8?0xb47940:leather);
   ball(head+Z*.165,.157,.144,.099,kind==8?0xd5a15f:brown);
   ball(head+X*.146,.044,.032,.037,skin);
   for(int side:{-1,1})ball(head+V{.142,.069*side,.017},.014,.011,.014,dark);
  }
  V hand;
  for(int side:{-1,1}){
   double arm=(moving?-cos(2*pi*(t+(run?.07:-.037))):0)*side;
   V shoulder=neck+V{arm*.065+side*(cut-prep)*.097,.233*side,-.051};
   V fist=shoulder+V{.105+.24*arm,.056*side,-.539+abs(arm)*.127};
   if(run)fist=fist+V{.126,0,.201+.095*arm};
   if(jump)fist=fist+V{-.203,.25*side,.365}*up;
   if(side<0&&!worker&&!bow)fist=fist+V{.191,-.041,.221};
   if(side>0&&!worker)fist=fist+V{.124,0,.19};
   if(attack&&!bow){
    V raised=neck+V{-.191,.292*side,.44};
    V down=neck+V{.547,.16*side,worker?-.39:-.234};
    if(side>0){
     if(pike){raised=neck+V{-.205,.29,-.246};down=neck+V{.513,.24,-.185};}
     fist=lerp(lerp(fist,raised,prep),down,cut);
    }else fist=fist+V{-.136,0,.146}*(cut+prep);
   }
   if(bow){
    double focus=attack?pulse(t,0,.33,.94):0;
    fist=lerp(fist,side<0?neck+V{.539,-.17,.045}:neck+V{.031+.355*cut,-.098,.046},focus);
   }
   if(loot)fist=lerp(fist,hip+V{.698,.13*side,-.254},take)+V{-.074,0,.536}*lift;
   if(hit||dead)fist=fist+V{.23,.24*side,.237+.24*side}*stun;
   if(mount)fist={.365,.13*side,1.86+bob};
   V elbow=joint(shoulder,fist,V{-.76,.36*side,-.69},.325);
   rod(shoulder,elbow,.101,.075,dye);
   ball(shoulder,.147,.122,.14,worker?dye:steel,.85);
   if(!worker)rod(shoulder,lerp(shoulder,elbow,.18),.141,.144,brass,.73);
   ball(elbow,.082,.08,.08,worker?dye:mail,.34);
   rod(elbow,fist,.078,.054,worker?ivory:steel,.67);
   rod(lerp(elbow,fist,.63),fist,.076,.065,leather);
   ball(fist,.074,.067,.073,worker?skin:leather);
   if(side>0)hand=fist;
   if(mount||loot||dead)continue;
   if(side<0&&bow){
    V top=fist+V{-.147,0,.667},bot=fist+V{-.147,0,-.66};
    for(V end:{top,bot}){
     V mid=lerp(fist,end,.57)+X*.087;
     rod(fist,mid,.028,.021,wood);rod(mid,end,.023,.012,ivory);
     V pull=fist-X*(.152+.363*prep);rod(end,pull,.009,.008,ivory);
     if(prep>.09)rod(pull,fist+X*.196,.014,.015,steel,.7);
    }
   }else if(side<0&&!worker){
    V boss=fist+V{.118,-.094,.027},out={.63,-.78,0};
    rod(boss,boss+out*.051,.328,.323,brass,.84);
    rod(boss+out*.052,boss+out*.063,.282,.276,dye);
    V center=boss+out*.068;rod(center-Z*.26,center+Z*.26,.03,.03,ivory);
    ball(center+out*.027,.085,.085,.084,gold,1);
   }
  }
  if(bow||mount||dead||loot||(worker&&!attack))return;
  double angle=pike?1.29-.96*prep-1.288*cut:worker?1.24+1.051*prep-1.535*cut:1.04+1.394*prep-1.385*cut;
  V dir={cos(angle),0,sin(angle)},cross={-sin(angle),0,cos(angle)};
  if(lord){
   V guard=hand+dir*.13,tip=guard+dir*.971;
   rod(hand-dir*.14,guard,.032,.032,leather);
   ball(hand-dir*.149,.048,.048,.048,gold,1);
   rod(guard-cross*.176,guard+cross*.176,.032,.024,gold,1);
   rod(guard,tip-dir*.2,.057,.035,bright,1);
   rod(tip-dir*.2,tip,.035,.001,bright,1);
  }else if(pike){
   rod(hand-dir*.718,hand+dir*1.20,.025,.021,wood);
   rod(hand+dir*1.20,hand+dir*1.465,.062,.001,bright,1);
  }else{
   V head=hand+dir*(worker?.474:.71);
   rod(hand-dir*.185,head+dir*.089,.031,.026,wood);
   rod(head+cross*.107,head-cross*.16,.072,worker?.076:.166,steel,1);
   rod(head-cross*.16,head-cross*.192,worker?.077:.17,worker?.076:.162,bright,1);
  }
 }
};
int main(int argc,char **argv){
 string names[]={"sovereign","charger","pikes","bows","axes","redpikes","redbows","redaxes","wright","porter"};
 for(int k=0;k<10;k++){
  if(k==5||(argc>2&&names[k]!=argv[2]))continue;
  bool lord=k<2;
  int counts[]={lord?6:6,lord?24:18,lord?24:0,lord?6:0,k==0?18:k==1?0:12,k==0?18:0,k<2||k>=8?0:6,k<2||k>=8?0:12};
  int frames=0;for(int count:counts)frames+=count;
  int w=lord?184:92,h=lord?184:92,pix=lord?43:20,anchor=lord?138:58;
  int pitch=w*12,height=h*((5*frames+11)/12);
  vector<unsigned char> img(pitch*height*4);
  #pragma omp parallel for schedule(dynamic)
  for(int i=0;i<frames*5;i++){
   int clip=0,f=i%frames;while(f>=counts[clip])f-=counts[clip++];
   Rig r(w,h,pix,anchor,(i/frames-2)*pi/4);
   r.pose(k,clip,f/double(counts[clip]-(clip>=3)));
   r.finish(&img[((i/12)*h*pitch+(i%12)*w)*4],pitch);
  }
  unsigned char *data=nullptr;
  size_t bytes=WebPEncodeRGBA(img.data(),pitch,height,pitch*4,lord?91:87,&data);
  FILE* fp=fopen(((argc>1?string(argv[1]):"")+names[k]+".webp").c_str(),"wb");
  if(!fp||!bytes)return 1;
  fwrite(data,1,bytes,fp);fclose(fp);WebPFree(data);
  printf("%s %d poses, %zd bytes\n",names[k].c_str(),frames*5,bytes);fflush(stdout);
 }
}
