// 珊瑚浅湾。世界坐标 y 向上，z 指向玩家，沙面为 y=0。
const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const gl = canvas.getContext('webgl2',{alpha:true,antialias:true})
if(naiHost){
  naiHost.host.bay?.probe(!!gl)
  if(!gl){
    // 不支持 WebGL2 的浏览器仍可切换到其他物种，不伪造互动和解锁。
    naiHost.decoding=true
    const still=new Image()
    still.src='../assets/images/loading-v51/octopus.webp'
    naiHost.images.add(still)
    $('bay').style.background='center/cover url('+reef.src+')'
    still.style.cssText='position:absolute;width:44%;bottom:14%;left:28%'
    $('bay').append(still)
    $('route').hidden=true
    $('hint').textContent='当前浏览器不支持 WebGL 2，仅能预览。请换浏览器或选择其他奶物。'
    naiHost.decode([reef,still]).then(ok=>{
      if(!ok)return
      naiHost.ready({
        canvas,volume(){},tool(){},draw(){},
        background(ctx,pad,w,h){
          ctx.drawImage(reef,pad,pad,w,h)
          const height=.44*w*still.height/still.width
          ctx.drawImage(still,pad+.28*w,pad+.86*h-height,.44*w,height)
        },
        dispose(){ $('bay').style.backgroundImage='none' }
      })
    })
  }else{
    // 切走时首帧可能还在等海床解码，此时 view 尚未注册。
    naiHost.releaseGL=()=>gl.getExtension('WEBGL_lose_context')?.loseContext()
    naiHost.decode([reef]).then(ok=>{if(ok)start()}).catch(()=>{
      if(naiHost.frame.isConnected)parent.dispatchEvent(new parent.Event('nai:scene-error'))
    })
  }
}

function start(){
const {sin,cos,PI,hypot,max,min,pow,exp} = Math
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s]
const sub=(a,b)=>add(a,mul(b,-1))
const unit=a=>mul(a,1/(hypot(...a)||1))
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t))
const clamp=x=>max(0,min(1,x))
const ease=(x,a,b)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
const up=[0,1,0],right=[1,0,0],front=[0,0,1]
const gold=[1,.783,.274],cream=[1,.834,.64],sucker=[1,.856,.638],coal=[.067,.032,.018]

// 所有曲面与贴地阴影共用一组可复用缓冲。
const verts=new Float32Array(25000*10),indices=new Uint16Array(128000)
let sun,moon,build,skin,reveal,heading,passage,jar,flight,alarm,view,turn,lids,gaze
function setupGL(){
  const program=gl.createProgram()
  function shader(type,src){
    const s=gl.createShader(type)
    gl.shaderSource(s,src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 tint;
layout(location=3) in float part;
uniform vec4 view;
uniform vec3 sun;
uniform vec3 passage;
uniform vec2 heading;
uniform vec2 turn;
uniform vec3 flight;
uniform float build;
uniform vec4 jar;
out float depthInJar;
uniform vec4 skin;
out vec2 localView;
out vec3 N,C,P;
out float K;
vec3 camera(vec3 v){
  float z=dot(v.xz,vec2(-turn.y,turn.x));
  return vec3(dot(v.xz,turn),.954*v.y-.30*z,.30*v.y+.954*z);
}
void main(){
  // 上下两批索引绘制不能依赖驱动返回的顶点起始编号。7 是唇缘，沿用皮肤材质。
  bool torso=part==3. || part==1. || part==7.;
  float kind=part==7.?0.:part;
  if(kind< -1.5){
    gl_Position=vec4(p.xy,0.,1.);
    N=n;C=tint;P=p;K=kind;
    return;
  }
  vec3 pos=p, normal=n;
  // 面部保留模型坐标。躯干以腕根为轴倾转，腕足和沙面投影独立计算。
  if(torso){
    mat2 tilt=mat2(flight.x,-flight.y,flight.y,flight.x);
    pos.xz*=1.-.39*abs(flight.y)*(1.-smoothstep(.25,1.95,p.y));
    pos.xy=tilt*(pos.xy-vec2(0,.48))+vec2(0,.48+flight.z);
    normal.xy=tilt*n.xy;
    if(passage.x>0.){
      mat2 yaw=mat2(heading.x,-heading.y,heading.y,heading.x);
      pos.xz=yaw*pos.xz;
      normal.xz=yaw*normal.xz;
    }
    // 罐口挤压沿身体从腕根移动到头顶，过口之后恢复厚度。
    if(jar.w>0.){
      float neck=jar.w*(1.-smoothstep(.0,1.75,abs(pos.z-jar.z)));
      pos.x*=1.-.29*neck;
      pos.z*=1.+.21*neck;
      normal.x*=1.+.34*neck;
    }
    // 藏身时外套膜贴低、底部横向铺开，眼睛和嘴保留局部的厚度。
    if(skin.a>0.){
      pos.y-=skin.a*(.68*min(p.y,2.25)+.23*max(p.y-2.25,0.));
      pos.xz*=1.+skin.a*(.49-.28*smoothstep(.85,2.52,p.y));
    }
    pos.x*=build;
  }
  depthInJar=jar.z-pos.z;
  vec3 tone=tint;
  vec3 v=camera(pos);
  // -1.25 是跟随奶章鱼穿行的投影。椰壳和道具的 -1 投影留在原处。
  if(passage.x>0. && ((kind>=0. && kind<3.5) || kind== -1.25)){
    v.xy=v.xy*passage.x+vec2(0.,passage.y);
    v.z=v.z*passage.x-5.*(1.-passage.x);
    if(kind==0. || kind==3.){
      float under=smoothstep(.02,.25,1.-passage.x)*(1.-smoothstep(.26,.49,1.-passage.x));
      vec3 coral=tint*vec3(1.,.74,.76);
      tone=mix(tint,coral,passage.z)*mix(vec3(1.),vec3(.68,.83,.93),under);
    }
  }
  localView=v.xy;
  // 给近景腕足和后排椰壳留出完整的深度范围。
  gl_Position=vec4(v.xy*view.xy+view.zw,-v.z*.10,1.);
  // 腕背和外套膜只接收柔和的水光，眼睛与吸盘保留原有材质。
  if(sun.z>0. && kind==0. && skin.a==0.){
    float x=v.x+sun.y+view.z/view.x;
    float glint=sin(x*2.4+pos.z*3.+sin(3.*v.y+sun.x)+sun.x*.85);
    tone+=vec3(.045,.064,.085)*glint*max(0.,normal.y)*sun.z;
  }
  N=camera(normal);C=tone;P=p;K=kind;
}`)
  shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 N,C,P;
in float K;
uniform vec3 lids;
uniform vec4 jar;
in float depthInJar;
uniform vec4 skin;
uniform vec3 reveal;
in vec2 localView;
uniform vec2 gaze;
uniform float alarm;
uniform float moon;
out vec4 color;
// 喷流的局部坐标。墨离开身体后留在水里，外缘卷起的速度快于中心。
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float inkNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y)-.5;
}
float swirls(vec2 p){
  mat2 rot=mat2(1.63,1.32,-1.32,1.63);
  return inkNoise(p)+.49*inkNoise(rot*p)+.24*inkNoise(rot*rot*p)+.12*inkNoise(rot*rot*rot*p);
}
vec4 plume(vec2 p,float age){
  float burst=1.-exp(-6.*age);
  float bloom=smoothstep(.05,1.12,age);
  float spread=.09+.64*burst+.63*bloom+.29*age;
  vec2 c=vec2(1.93*burst-.3*bloom+.22*age,.16*burst+.45*age);
  vec2 q=(p-c)/spread;
  // 水流沿喷射方向拉长，近端形成弯曲的稀墨尾迹。
  q.y-=.09*q.x+.075*sin(3.7*q.x+age*3.);
  if(abs(q.y)>2.5||abs(q.x)>3.)return vec4(0.);
  vec2 flow=vec2(.22*age,-.41*age);
  vec2 warp=vec2(swirls(q*1.52+flow),swirls(q*1.43-flow+7.5));
  vec2 r=q+warp*(.15+.35*bloom);
  float f=swirls(3.5*r+flow);
  float head=1.-length(r*vec2(.81,1.56-.49*bloom));
  float trail=.64-.37*bloom-length((r+vec2(.87,-.08))*vec2(.56,1.69));
  float mass=max(head,trail)+.43*f+.14*swirls(9.*r-flow);
  // 出口先细后宽。停止喷射时水柱从根部脱开。
  float along=clamp(p.x/max(c.x,.01),0.,1.);
  float stream=abs(p.y-.085*p.x-.19*along*warp.y);
  float core=(1.-smoothstep(.015,.12+along*.38+.1*bloom,stream))
    *smoothstep(-.22,.02,p.x)*(1.-smoothstep(c.x,c.x+.16,p.x))
    *(1.-smoothstep(.12,.29,age-.14*along));
  float fade=smoothstep(.68,3.04,age);
  float dye=smoothstep(-.17-.29*fade,.54+.36*fade,mass-.48*fade);
  float depth=max(dye,core);
  float opacity=(1.-exp(-4.6*depth))*(1.-fade)*smoothstep(0.,.055,age);
  vec3 ink=mix(vec3(.115,.204,.259),vec3(.029,.028,.065),smoothstep(.01,.89,depth));
  ink+=vec3(.049,.041,.065)*(f+.28*warp.x);
  return vec4(ink,opacity);
}

// 近景喷墨。先从漏斗出墨，向镜头扩散，擦过的部分固定在屏幕上。
uniform sampler2D wiped;
vec4 inkScreen(vec2 uv,float age,vec3 origin){
  float bloom=smoothstep(0.,.52,age);
  vec2 center=mix(origin.xy,vec2(.5,.49),bloom);
  float radius=.017+.606*smoothstep(0.,.54,age)+.048*smoothstep(.38,1.26,age);
  vec2 q=(uv-center)/radius;
  if(dot(q,q)>2.6)return vec4(0.);
  float drift=.14*age+.49*(1.-exp(-2.9*age));
  vec2 flow=vec2(-.11,.74)*drift;
  vec2 warp=vec2(swirls(q*2.1+flow),swirls(q*2.46-flow+5.3));
  vec2 p=q+.48*warp;
  float folds=swirls(p*4.1+flow);
  float threads=swirls(p*10.7+folds-flow);
  float density=.74-length(p*vec2(.97,1.05))+.34*folds+.12*threads;
  float body=smoothstep(-.22,.34,density);
  float depth=1.-exp(-3.7*body);
  vec3 ink=mix(vec3(.1,.24,.29),vec3(.026,.026,.07),body);
  ink+=vec3(.072,.082,.119)*(folds+.57*threads+.44*warp.x+.24);
  float clear=texture(wiped,uv+.013*warp).r;
  return vec4(ink,depth*(1.-clear)*origin.z*smoothstep(0.,.08,age));
}

// 与背景使用同一组海床坐标。上方是穿过波面的扇形光束，下方是受水波折射的焦散。
vec4 waterLight(vec2 p,float t,float amount){
  float y=p.y;
  if(y<.64){
    float u=(p.x+2.)/(1.+.52*y);
    float shift=.26*sin(1.33*u+.84*t)+.18*sin(2.4*u-.7*t);
    float x=u+shift;
    float streak=.5+.5*sin(3.7*x+sin(1.56*u+.65*t)-.34*t);
    float fine=.5+.5*cos(10.5*x+.81*t+sin(3.2*u-.54*t));
    float wide=.5+.5*sin(1.62*x+.48*t);
    float rays=wide*wide*(.34+.66*streak*streak)*(.62+.38*fine);
    float glow=(.014+.38*rays)*(1.-smoothstep(.23,.64,y));
    return vec4(.82,1.,.97,glow*amount);
  }
  vec2 q=vec2(p.x*1.65,(y-.84)*67.)/(.45+y*.68);
  q+=.52*sin(q.yx*1.78+vec2(.8,-.64)*t)+.65*sin(q.yx*.66+vec2(-.58,.75)*t);
  vec3 waves=sin(vec3(q.x,q.y,.76*q.x-.9*q.y)+vec3(.52,-.76,.38)*t);
  float ridge=min(abs(waves.x-waves.y),abs(waves.y-waves.z));
  float lines=1.-smoothstep(.0,.24,ridge);
  float pool=.5+.5*sin(.95*q.x+.61*q.y+.68*t);
  float strength=amount*smoothstep(.64,.82,y);
  float lit=lines*(.18+.33*pool)+.075*pool;
  return vec4(mix(vec3(.05,.47,.58),vec3(1.,1.,.92),smoothstep(.02,.11,lit)),
              strength*(lit+.085*(1.-pool)));
}

void main(){
  if(K< -3.5){color=waterLight(N.xy,N.z,C.r);return;}
  if(K< -2.5){color=inkScreen(N.xy,N.z,C);return;}
  if(K< -1.5){color=plume(N.xy,N.z);return;}
  if(K<-.5){
    float a=C.r*pow(max(0.,1.-dot(N,N)),2.);
    color=vec4(.23,.102,.014,a);
    return;
  }
  vec3 n=normalize(N);
  vec3 l=normalize(vec3(-.54,.84,.54));
  float d=dot(n,l);
  float soft=smoothstep(-1.,1.,d);
  float edge=pow(1.-abs(n.z),2.);
  float rim=pow(max(0.,dot(n,normalize(vec3(.54,.9,-.16)))),3.);
  if(K>5.5){
    // 只补底图里被珍珠挡住的内壁，保留原来的壳沿和铰链。
    vec2 p=C.xy;
    float r=length(p);
    float hinge=smoothstep(-.38,-.09,p.y+.24*p.x*p.x);
    float ray=cos(23.*atan(p.x,max(.1,p.y+.74)));
    vec3 nacre=mix(vec3(.97,.72,.63),vec3(.89,.79,.86),hinge);
    nacre+=vec3(.045,.065,.075)*ray*hinge;
    nacre+=vec3(.03,.10,.12)*cos(7.*r-1.8*C.z);
    float bed=length(vec2(p.x,(p.y+.41)*3.8));
    nacre-=vec3(.19,.23,.24)*(1.-smoothstep(.04,.58,bed));
    nacre+=vec3(.09,.11,.09)*C.z;
    nacre*=mix(vec3(1.),vec3(.34,.52,.88),moon);
    nacre+=moon*vec3(.13,.32,.45)*(1.-smoothstep(.05,.95,r));
    color=vec4(nacre,1.-smoothstep(.61,1.06,max(r,-p.y*1.41)));
    return;
  }
  if(K>4.5){
    // 珍珠的海面反光、沙底暖光和冷色边缘。
    vec3 pearl=mix(vec3(.95,.72,.62),vec3(.67,.8,.94),smoothstep(-.28,.7,n.y));
    pearl+=vec3(.19,.04,.06)*sin(5.*n.y+2.6*n.x);
    pearl+=vec3(.1,.17,.22)*smoothstep(.0,.64,-n.y);
    pearl-=vec3(.13,.19,.19)*exp(-25.*pow(abs(n.y+.19-.22*n.x),2.));
    pearl=mix(pearl,pearl*vec3(.49,.82,1.)+vec3(.13,.23,.28),moon);
    pearl+=.61*pow(max(0.,dot(n,normalize(vec3(-.38,.54,.86)))),25.);
    pearl+=.29*pow(max(0.,dot(n,normalize(vec3(.53,.56,.67)))),47.);
    pearl=mix(pearl,vec3(1.,.94,.81),.87*edge);
    color=vec4(pearl,1.);
    return;
  }
  if(K>3.5){
    // 纤维和三枚凹眼使用壳自身的坐标，翻转时纹路不会在表面滑动。
    vec3 q=normalize(C);
    vec2 uv=q.xz/(1.-q.y*.5);
    float strands=inkNoise(uv*96.+4.*q.y);
    float flecks=inkNoise(uv*32.+strands*.8);
    float fur=sin(133.*atan(q.x,q.z)+2.7*flecks+3.*q.y);
    vec3 bark=mix(vec3(.26,.112,.052),vec3(.63,.34,.17),.49+.38*flecks+.28*strands+.15*fur);
    vec2 spot=vec2(abs(q.x)-.125,q.z-.45);
    float pits=min(length(spot),length(q.xz-vec2(0.,.26)));
    bark*=.33+.67*smoothstep(.059,.097,pits);
    bark*=mix(vec3(1.),vec3(.64,.75,.98),moon);
    color=vec4(bark*(.51+.75*soft)+.12*rim+.06*edge,1.);
    return;
  }
  vec3 tint=K<0.?C*mix(vec3(1.),vec3(.51,.66,.92),moon):C;
  vec3 base=tint*(mix(vec3(.79,.63,.49),vec3(1.045,1.03,1.04),soft));
  base+=vec3(.09,.09,.06)*pow(max(0.,-n.y),2.);
  base+=edge*vec3(.24,.24,.2)+vec3(.052,.105,.152)*rim;
  base+=vec3(.05,.072,.11)*pow(max(0.,dot(n,normalize(l+vec3(0,0,1)))),14.);
  if(K==2.)base=C+.05*edge;
  if(K==1.)base=C;
  float eyeMask=0.;
  // 眼睛使用头部表面的局部坐标，旋转到侧面时跟随轮廓消失。
  if(K>2.5 && P.z>.25 && P.y>2.3){
    float side=sign(P.x-lids.x);
    vec3 delta=P-vec3(lids.x+.47*side,2.713+lids.y,.664);
    vec2 uv=vec2(dot(delta,vec3(.887,0.,-.462*side)),
                 dot(delta,vec3(-.188*side,.913,-.36)));
    uv*=1.-.14*alarm;
    float r=length(uv*vec2(.92,1.));
    float aa=clamp(fwidth(r)*.72,.003,.026);
    float line=.037-1.23*uv.x*uv.x;
    float lid=abs(uv.y-line*lids.z);
    float visible=1.-smoothstep(.239*(1.-lids.z)-aa,.239*(1.-lids.z)+aa,lid);
    float disk=1.-smoothstep(.217-aa,.217+aa,r);
    vec2 p=uv-gaze*vec2(.062,.053)+vec2(side*.019,0.);
    float pupil=length(p*vec2(.92,1.))*(1.+.66*alarm);
    vec3 green=mix(vec3(.51,.584,.235),vec3(.732,.774,.416),smoothstep(-.21,.177,-uv.y));
    green=mix(green,vec3(.849,.872,.643),.78*(1.-smoothstep(.117,.175,pupil)));
    green*=1.-.118*smoothstep(.177,.22,r);
    vec3 iris=mix(vec3(.023,.018,.009),vec3(.13,.096,.052),smoothstep(-.014,.13,-p.y));
    iris+=.081*exp(-190.*dot(p-vec2(-.04,.064),p-vec2(-.04,.064)));
    vec2 glint=p-vec2(-.048,.062);
    iris+=.295*exp(-3400.*dot(glint,glint));
    vec3 eye=mix(iris,green,smoothstep(.121-aa,.121+aa,pupil));
    base*=1.-.093*(1.-lids.z)*exp(-abs(r-.219)*66.);
    eyeMask=disk*visible;
    base=mix(base,eye,eyeMask);
    float smile=(1.-smoothstep(.012,.014+aa,lid))*(1.-smoothstep(.142,.179,abs(uv.x)));
    base=mix(base,vec3(.153,.067,.016),smile*smoothstep(.78,.97,lids.z));
  }
  float grit=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
  base*=mix(vec3(.66,.48,.33),vec3(1),smoothstep(.0,.21,P.y));
  base+=(grit-.5)*.034;
  // 陶罐只遮挡奶章鱼和小虾。椰壳内壁和断面使用负编号，始终保留。
  if(K>=0. && jar.y!=0. && depthInJar>0. && (jar.z> -1.5 || localView.y>jar.y-2.35)){
    vec2 uv=localView-jar.xy;
    uv.x-=.16+.11*uv.y;
    uv=(uv+vec2(0.,.16))/vec2(1.38,1.92);
    float r=length(uv);
    if(r>1.)discard;
    float dark=smoothstep(.0,1.52,depthInJar);
    base*=mix(vec3(1.),vec3(.46,.31,.21),dark*(1.-eyeMask*.82));
    base*=1.-.81*smoothstep(.72,1.,r)*smoothstep(.0,.4,depthInJar);
  }
  color=vec4(base,1.);
  if(skin.a>0. && K>=0.){
    // 保留海床本身的沙纹和水光。皮肤随受光和斑纹保留半透明轮廓。
    float mottled=swirls(localView*3.6);
    float grain=inkNoise(localView*41.);
    float wave=smoothstep(reveal.z-.32,reveal.z+.14,length(localView-reveal.xy)+mottled*.28);
    float mask=skin.a*wave;
    float patchiness=smoothstep(.04,.44,abs(mottled+.22*grain));
    vec2 mound=(localView-vec2(0.,.89))*vec2(.7,1.48);
    float head=1.-smoothstep(.37,1.,length(mound)+.16*mottled);
    float strength=.4+.18*patchiness+.16*head+.12*edge;
    vec3 reef=skin.rgb+vec3(.22*mottled+.14*grain+.4*(soft-.77)+head*(.3*mound.y-.08)-.32*edge);
    // 只露出半睁的眼睛。点击后按距离恢复底色与原有眼神。
    float peek=eyeMask*.8;
    float alpha=mix(1.,mix(strength,1.,peek),mask);
    vec3 tintOverSand=mix(clamp(reef,0.,1.)*strength,base,peek);
    color=vec4(mix(base,tintOverSand,mask),alpha);
  }
}`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  // 只在擦动时更新单通道擦痕。普通场景也要绑定完整纹理供共用着色器使用。
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,null)
  const location=name=>gl.getUniformLocation(program,name)
  sun=location('sun');moon=location('moon')
  build=location('build')
  skin=location('skin');reveal=location('reveal')
  heading=location('heading');passage=location('passage');jar=location('jar')
  flight=location('flight');alarm=location('alarm')
  view=location('view');turn=location('turn');lids=location('lids');gaze=location('gaze')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,verts.byteLength,gl.DYNAMIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.byteLength,gl.DYNAMIC_DRAW)
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12)
  }
}
setupGL()
canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
canvas.addEventListener('webglcontextrestored',setupGL)
let count=0,idx=0,small=false
function point(p,n,c,k=0){
  const t=count++*10
  verts[t]=p[0];verts[t+1]=p[1];verts[t+2]=p[2]
  verts[t+3]=n[0];verts[t+4]=n[1];verts[t+5]=n[2]
  verts[t+6]=c[0];verts[t+7]=c[1];verts[t+8]=c[2];verts[t+9]=k
}
function join(m){
  for(let j=0;j<m;j++){
    const a=count-2*m+j,b=count-2*m+(j+1)%m
    indices[idx++]=a;indices[idx++]=a+m;indices[idx++]=b
    indices[idx++]=b;indices[idx++]=a+m;indices[idx++]=b+m
  }
}
function ball(c,rx,ry,rz,col,k=0,steps=14,X=right,Y=up,Z=front){
  if(small&&steps>10)steps=2*Math.round(steps/3)
  for(let i=0;i<=steps/2;i++){
    const v=PI*(2*i/steps-.5)
    for(let j=0;j<steps;j++){
      const u=2*PI*j/steps
      const a=mul(X,cos(v)*sin(u)),b=mul(Y,sin(v)),d=mul(Z,cos(v)*cos(u))
      point(add(c,add(mul(a,rx),add(mul(b,ry),mul(d,rz)))),add(mul(a,1/rx),add(mul(b,1/ry),mul(d,1/rz))),col,k)
    }
    if(i)join(steps)
  }
}
// 三次样条，最后一个分量为局部半径。
function at(path,u){
  const f=clamp(u)*(path.length-1),i=min(path.length-2,Math.floor(f)),t=f-i
  const a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(path.length-1,i+2)]
  return b.map((v,j)=>v+.5*t*(c[j]-a[j]+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j]))))
}
function shade(x,z,rx,rz,alpha,kind=-1){
  for(const i of [-1,1])for(const j of [-1,1])point([x+i*rx,0,z+j*rz],[i,j,0],[alpha,0,0],kind)
  const n=count-4
  for(const k of [0,1,2,1,2,3])indices[idx++]=n+k
}
function shadow(path,strength){
  for(let i=3;i<=26;i++){
    const [x,y,z,r]=at(path,i/26),h=max(0,y-r)
    shade(x+.045*y,z-.04*y,1.7*r+.21+h*.55,1.8*r+.28+h*.55,.15*strength/(1+6*h),-1.25)
    shade(x,z,1.14*r+.157,1.07*r+.173,.36*strength/(1+22*h),-1.25)
  }
}
// 吸盘的外沿、内壁和凹心沿同一法向移动。
function cup(c,n,x,r){
  const y=cross(n,x),m=small?6:9
  const profile=small?[[1,-.15,.89],[.76,.32,1],[0,.08,.55]]:[[1,-.18,.72],[.95,.21,.97],[.6,.34,1],[.44,.07,.69],[0,.06,.65]]
  for(const [w,h,lit] of profile){
    for(let j=0;j<m;j++){
      const u=2*PI*j/m,q=add(mul(x,cos(u)),mul(y,sin(u)))
      point(add(c,mul(add(mul(n,h),mul(q,w)),r)),add(n,mul(q,w*.76)),mul(sucker,lit))
    }
    if(w<1)join(m)
  }
}
function arm(path,index,air,press=0,grip){
  const cups=[]
  const m=small?10:16
  let axis
  for(let i=0;i<=40;i++){
    const t=i/40,a=at(path,t),p=a.slice(0,3),r=a[3]
    const tangent=unit(sub(at(path,t+.005),at(path,t-.005)))
    // 沿腕传递截面方向。越过壳沿或竖起接珠时，固定向上取叉积会让相邻两圈翻面。
    const projected=axis?cross(tangent,cross(axis,tangent)):cross(tangent,up)
    const X=unit(hypot(...projected)>.0001?projected:cross(tangent,Math.abs(tangent[1])>.9?right:up))
    const Y=cross(tangent,X)
    axis=X
    const col=mix(gold,[.96,.68,.25],ease(t,.89,1)*.46)
    const light=.875+.125*ease(t,.14,.45)
    const lit=mul(col,light),tip=mul(tangent,.08+ease(t,.95,1)*2)
    for(let j=0;j<m;j++){
      const u=2*PI*j/m,N=add(mul(X,cos(u)),mul(Y,sin(u)))
      const v=add(p,mul(N,r))
      v[1]=max(.003,v[1])
      const blend=(1-air)*(1-ease(hypot(v[0],v[2]),1.23,1.83))
      if(!blend){point(v,add(N,tip),lit);continue}
      const normal=mix(N,unit([v[0],.175,v[2]/.75]),blend)
      const root=mix(gold,cream,bellyAt(...v))
      point(v,add(normal,tip),mix(lit,mul(root,shadeRoot(v[1])),blend))
    }
    if(i)join(m)
    if(i>=12&&i<39&&i%2===0){
      const side=index%2?1:-1
      const under=[.2*side,-.16,index<2||index>5?-1:1]
      const contact=i===30?press:0
      const facing=grip?mix(under,unit(sub(grip.p,p)),grip.amount*ease(t,.48,.68)):under
      const dir=unit(mix(cross(tangent,cross(facing,tangent)),[0,.3,.954],contact))
      const size=r*(.32+.49*contact)
      const center=add(p,mul(dir,r*.99))
      if(center[1]>size)cups.push([center,dir,contact?unit(cross(dir,cross(tangent,dir))):tangent,size])
    }
  }
  for(const args of cups)cup(...args)
}
// 左右成对，依次为侧后、侧前、正前、背后。曲线锚点从腕根延伸到腕尖。
const paths=[
[[-.6,.37,-.14,.4],[-1.24,.263,-.38,.3],[-1.97,.191,-.61,.224],[-2.65,.157,-.66,.18],[-3.12,.154,-.86,.15],[-3.18,.24,-1.22,.112],[-2.95,.375,-1.41,.077],[-2.67,.37,-1.37,.047],[-2.61,.35,-1.32,0]],
[[.59,.37,-.13,.4],[1.25,.263,-.29,.3],[1.92,.2,-.51,.24],[2.58,.17,-.56,.19],[3.12,.14,-.86,.146],[3.27,.16,-1.13,.108],[3.2,.25,-1.47,.074],[3.04,.37,-1.5,.046],[2.98,.39,-1.44,0]],
[[-.67,.4,.17,.46],[-1.14,.33,.25,.35],[-1.7,.246,.39,.29],[-2.34,.207,.52,.231],[-2.92,.16,.45,.173],[-3.29,.125,.62,.125],[-3.42,.096,.85,.084],[-3.44,.078,1.04,.047],[-3.41,.074,1.12,0]],
[[.7,.4,.12,.46],[1.27,.331,.18,.36],[1.92,.264,.46,.29],[2.61,.203,.58,.23],[3.17,.16,.46,.183],[3.57,.13,.22,.127],[3.79,.104,.35,.09],[3.89,.08,.57,.048],[3.91,.07,.62,0]],
[[-.43,.38,.39,.47],[-.85,.33,.98,.372],[-1.6,.28,1.47,.314],[-2.21,.22,1.89,.254],[-2.43,.185,2.53,.216],[-2.08,.164,2.92,.169],[-1.51,.148,2.99,.139],[-1,.129,2.78,.113],[-.8,.162,2.4,.09],[-.96,.201,2.18,.064],[-1.125,.191,2.21,0]],
[[.34,.4,.42,.485],[.41,.34,1.1,.38],[.59,.29,1.82,.32],[1.07,.248,2.39,.273],[1.78,.211,2.69,.221],[2.5,.177,2.69,.18],[3.11,.151,2.51,.145],[3.51,.146,2.24,.117],[3.61,.202,1.89,.092],[3.54,.274,1.68,.064],[3.45,.3,1.64,0]],
[[-.26,.417,-.63,.487],[-.58,.339,-1.26,.398],[-.84,.285,-1.95,.315],[-.87,.231,-2.72,.254],[-1.21,.181,-3.34,.204],[-1.83,.148,-3.64,.164],[-2.39,.117,-3.45,.13],[-2.61,.115,-3.09,.095],[-2.49,.101,-2.84,.073],[-2.32,.116,-2.82,.051],[-2.25,.135,-2.91,0]],
[[.27,.416,-.61,.488],[.56,.34,-1.32,.39],[.75,.284,-2.03,.314],[1.14,.232,-2.67,.26],[1.77,.176,-3.06,.212],[2.16,.144,-3.57,.166],[2.01,.112,-4.07,.133],[1.58,.101,-4.24,.096],[1.19,.093,-4.1,.076],[1.09,.149,-3.88,.054],[1.17,.201,-3.76,0]]
]
const lift=[
[.34,.4,.42],[.49,.34,1.15],[.77,.36,1.83],[1.24,.67,2.22],[1.47,1.18,2.36],[1.37,1.78,2.36],[1.09,2.14,2.14],[.72,2.32,1.9],[.45,2.52,1.66],[.22,2.48,1.43],[.059,2.335,1.15]]
const stretch=[
[.34,.4,.42],[.47,.34,1.13],[.73,.291,1.78],[1.18,.245,2.23],[1.78,.21,2.54],[2.42,.18,2.78],[3,.15,2.86],[3.47,.13,2.81],[3.83,.13,2.67],[4.08,.18,2.49],[4.17,.27,2.33]]
function pose(t,reach,carry,plant=0){
  return paths.map((path,i)=>path.map(([x,y,z,r],j)=>{
    const u=j/(path.length-1),phase=t*1.81+i*2.13-u*5
    const wave=u*u*(1-plant*ease(u,.2,.53)*(1-ease(u,.68,1)))
    const side=i%2?1:-1
    const turn=i<2?-.212:i<4?.117:i<6?.14:0
    const scale=i<6?1+.095*u:1
    const dx=(x*cos(turn)-side*z*sin(turn))*scale
    const dz=(z*cos(turn)+side*x*sin(turn))*scale
    let p=[dx+.105*wave*sin(phase),y+.045*wave*(1+sin(phase+.5)),dz+.148*wave*cos(phase)]
    if(i===5){
      p=mix(p,stretch[j],reach)
      const s=clamp(carry+(1-u)*.52*sin(PI*carry))
      p=mix(p,lift[j],s)
      p[0]+=.55*sin(s*PI)*u
      p[2]+=.64*sin(s*PI)*u
    }
    return [...p,r]
  }))
}
const body=[[0,.38],[.12,.9],[.38,1.26],[.77,1.315],[1.17,1.269],[1.53,1.159],[1.86,1.078],[2.16,1.05],[2.48,.98],[2.71,.90],[2.92,.746],[3.08,.54],[3.18,.282],[3.216,0]]
const bellyAt=(x,y,z)=>(1-ease(hypot(x/.741,(y-1.223)/.722),.74,1.06))*ease(z,0,.7)*.85
const shadeRoot=y=>1-.17*(1-ease(y,.105,.75))
function torso(lean,breathe){
  const rings=small?26:42,cols=small?28:48
  for(let i=0;i<=rings;i++){
    const t=i/rings,[y,r]=at(body,t),a=at(body,t-.003),b=at(body,t+.003)
    const dy=(a[1]-b[1])/(b[0]-a[0]),s=ease(y,1.33,2.81)
    for(let j=0;j<cols;j++){
      const angle=2*PI*j/cols,x=r*sin(angle),z=.865*r*cos(angle)
      const ny=y<.76?.14:dy
      point([x+lean*s,y+breathe*s,z],[sin(angle),ny,cos(angle)/.865],mul(mix(gold,cream,bellyAt(x,y,z)),shadeRoot(y)),3)
    }
    if(i)join(cols)
  }
}
function mouth(lean,breathe,open,stress){
  const width=1-.59*stress
  // 唇缘朝前凸出，嘴角收窄，吞咽只改变唇间的开度。
  for(let i=0;i<=24;i++){
    const u=i/12-1,w=max(.001,1-u*u)
    const y=2.398+breathe+.018*u*u,z=.811+.1*w
    const gap=(.014+.068*open+.034*stress)*w
    for(let j=0;j<12;j++){
      const v=j*PI/6
      point([lean+.309*u*width,y+gap*cos(v),z+.05*sin(v)*w],[0,cos(v),sin(v)],coal,1)
    }
    if(i)join(12)
  }
  for(const side of [-1,1]){
    for(let i=0;i<=24;i++){
      const u=i/12-1,w=max(.001,1-u*u)
      for(let j=0;j<12;j++){
        const v=j*PI/6
        point([lean+.317*u*width,2.398+breathe+.018*u*u+((.054+.068*open+.034*stress)*side+.041*cos(v))*w,.807+(.063+.086*sin(v))*w],[u*.3,cos(v),sin(v)],side>0?gold:[1,.777,.332],7)
      }
      if(i)join(12)
    }
  }
}
// 直径 4.12，内径 3.74。两半共用剖面，外壳、断面和内壁都有实际厚度。
function coconut({p,spin,pitch}){
  const m=small?32:48,steps=small?10:14
  const c=cos(spin),s=sin(spin),a=cos(pitch),b=sin(pitch)
  function rotate(x,y,z){
    const h=x*s+y*c
    return [x*c-y*s,h*a+z*b,z*a-h*b]
  }
  function ring(v,r,sign,lip){
    for(let j=0;j<m;j++){
      const u=2*PI*j/m,x=cos(v)*sin(u),y=-sin(v),z=cos(v)*cos(u)
      const d=r*(1+.008*sin(11*u)*cos(v)+.006*sin(7*u+v))
      const pos=rotate(x*d,y*d,z*d)
      const normal=lip?rotate(0,1,0):rotate(sign*x,sign*y,sign*z)
      const col=lip?[.97,.77,.48]:sign<0?mul([1,.89,.73],.87+.33*y):[x,y,z]
      point(add(p,pos),normal,col,sign>0&&!lip?4:-.25) // 内壁沿用普通光照，不参与伪装
    }
  }
  for(let i=steps;i>=0;i--){
    ring(PI*.5*i/steps,2.06,1,false)
    if(i<steps)join(m)
  }
  ring(0,2.06,1,true);ring(0,1.87,-1,true);join(m)
  for(let i=0;i<=steps;i++){
    ring(PI*.5*i/steps,1.87,-1,false)
    if(i)join(m)
  }
}
// 内壳绕底部铰链张合，覆盖全景中原有的珍珠，留出外圈壳沿。
function scallop(c,opening){
  // 沿海床投影贴合珠座。取珠时仅让内壁反光移动，外壳保持在原位。
  for(const x of [-1.06,1.06])for(const y of [-1.06,1.06]){
    point(add(c,[x,(y-.21)/.954,-.7]),front,[x,y,opening],6)
  }
  const n=count-4
  for(const k of [0,1,2,1,2,3])indices[idx++]=n+k
}
function shrimp(center,size,side=1,angle=0,steps=12){
  const red=[.99,.308,.114]
  function part([x,y,z],a,b,c,col,k=0){
    const p=[side*(x*cos(angle)-y*sin(angle)),x*sin(angle)+y*cos(angle),z]
    ball(add(center,mul(p,size)),a*size,b*size,c*size,col,k,steps)
  }
  for(let i=4;i>=0;i--){
    const r=.106+.013*i
    part([.075*i-.155,.132*sin(i*.72),0],r*.9,r,r,i%2?red:[1,.58,.291])
  }
  for(const j of [-1,1])part([.32,-.06,.056*j],.107,.077,.064,red)
  part([-.179,.044,.094],.028,.028,.028,coal,2)
}
let lookX=0,lookY=0
const touchScreen=matchMedia('(pointer: coarse)')
function resize(){
  const dpr=min(2,devicePixelRatio,1700/canvas.clientWidth)
  canvas.width=Math.round(canvas.clientWidth*dpr)
  canvas.height=Math.round(canvas.clientHeight*dpr)
  gl.viewport(0,0,canvas.width,canvas.height)
}
const viewportObserver=new ResizeObserver(resize)
viewportObserver.observe(canvas)
resize()
function render(lower,lean,breathe,blink,open,food,size,angle,width,cx,cy,motion){
  count=idx=0
  small=(canvas.clientWidth<600||canvas.clientHeight<450&&touchScreen.matches)
  const disguise=motion?.camouflage
  if(disguise){
    gl.uniform4f(skin,...disguise.color,disguise.flat)
    gl.uniform3f(reveal,...disguise.tap,disguise.reveal)
  }else gl.uniform4f(skin,0,0,0,0)
  const pot=motion?.pot
  if(pot)gl.uniform4f(jar,...pot.rim,pot.squeeze)
  else gl.uniform4f(jar,0,0,0,0)
  // 两个三角形并入投影批次，沿用透明画布，墨水和躲藏遮罩仍在最上层。
  const light=motion?.sun
  if(light){
    const {t,camera,height,amount}=light
    gl.uniform3f(sun,t,camera,amount)
    for(const u of [0,1])for(const v of [0,1]){
      const depth=1.-(1.-v)*height/max(16,height)
      point([2*u-1,1-2*v,0],[camera+(u-.5)*width,depth,t],[amount,0,0],-4)
    }
    for(const k of [0,1,2,1,2,3])indices[idx++]=k
  }else gl.uniform3f(sun,0,0,0)
  const shadowStrength=pot?pot.shadow:1-(disguise?.flat||0)*.61
  const lift=motion?.lift||0,tilt=motion?.tilt||0
  if(motion?.passage)shade(0,.16,2.48,2.13,.53*(1-motion.passage.zoom),-1.25)
  shade(.72*sin(tilt),0,2.68+lift*.38,2.61+lift*.29,.44*shadowStrength/(1+lift),-1.25)
  shade(0,.32,1.87,1.78,.63*shadowStrength/(1+lift*7),-1.25)
  for(const p of lower)shadow(p,shadowStrength)
  const crossing=motion?.passage
  if(crossing){
    gl.uniform3f(passage,crossing.zoom,crossing.rise,crossing.coral)
    gl.uniform2f(heading,cos(crossing.yaw),sin(crossing.yaw))
  }else gl.uniform3f(passage,0,0,0)
  if(size>0&&!pot)shade(food[0],food[2],.52,.43,.45/(1+food[1]*2))
  if(motion?.snacks)for(const {food:[x,y,z],size} of motion.snacks){
    if(size>0)shade(x,z,.52,.43,.45*size/(1+2*y))
  }
  // 两端的椰壳通常在视野外。给壳沿和贴地阴影都留出余量。
  const visibleShells=motion?.shells?.filter(({p})=>Math.abs((cx-.5)*width+p[0])<width/2+2.75)
  if(visibleShells)for(const {p:[x,y,z]} of visibleShells){
    shade(x,z,2.72,2.54,.46/max(1,y-1))
    shade(x,z,1.58,1.46,.67/(1+max(0,y-2.06)*4))
  }
  const gem=motion?.gem
  if(gem&&gem.active){
    const [x,y,z]=gem.p
    shade(x,z,.62,.56,.79/(1+6*y*y))
  }
  if(gem?.balls)for(const {p:[x,y,z],size} of gem.balls){
    shade(x,z,.7*size,.58*size,.66/(1+2*y*y))
  }
  const shadows=idx
  torso(lean,breathe)
  const stress=motion?.alert||0
  gl.uniform1f(alarm,stress)
  gl.uniform1f(moon,naiHost.night?1:0)
  mouth(lean,breathe,open,stress)
  gl.uniform1f(build,1+(naiHost.width-1)*.55)
  gl.uniform3f(flight,cos(tilt),sin(tilt),lift)
  const air=ease(lift,0,.88)
  // 托虾的腕尖抬到嘴边时仍用自己的材质，不和肚皮混色。
  lower.forEach((path,i)=>{
    const grip=gem?.hands?.[i]
    const raised=(i===motion?.feedingArm||path.feeding)?ease(path.at(-1)[1],.58,1.28):air
    arm(path,i,grip?grip.amount:raised,i===5?motion?.press:0,grip)
  })
  const props=idx
  if(gem){
    scallop(gem.home,gem.opening)
    if(gem.balls){
      for(const {p,size} of gem.balls){
        const r=.4*size
        if(r>0)ball(p,r,r,r,cream,5,20)
      }
    }else ball(gem.p,.4,.4,.4,cream,5,32)
  }
  if(size>0)shrimp(food,size,motion?.shrimpSide,motion?.shrimpTilt)
  if(motion?.snacks)for(const {food,size,side,tilt} of motion.snacks){
    if(size>0)shrimp(food,size,side,tilt,small?6:8)
  }
  visibleShells?.forEach(coconut)
  const solid=idx
  if(motion?.cloud||motion?.ink){
    const n=count
    if(motion.ink){
      const {x,y,age,fade,mask}=motion.ink
      if(mask.dirty){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,mask.size,mask.size,0,gl.RED,gl.UNSIGNED_BYTE,mask.data)
        mask.dirty=false
      }
      for(const u of [0,1])for(const v of [0,1]){
        point([2*u-1,1-2*v,0],[u,v,age],[x,y,fade],-3)
      }
    }else{
      const {x,y,age,dir}=motion.cloud
      for(const a of [-3.4,7.5])for(const b of [-4,6.8]){
        point([2*(x-dir*a/width)-1,1-2*y+2*b*canvas.clientWidth/canvas.clientHeight/width,0],
          [a,b,age],coal,-2)
      }
    }
    for(const k of [0,1,2,1,2,3])indices[idx++]=n+k
  }
  gl.uniform3f(lids,lean,breathe,max(blink,.46*(disguise?.flat||0)))
  gl.uniform2f(gaze,lookX,lookY)
  gl.uniform2f(turn,cos(angle),sin(angle))
  gl.uniform4f(view,2/width,2*canvas.clientWidth/canvas.clientHeight/width,2*cx-1,1-2*cy)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.bufferSubData(gl.ARRAY_BUFFER,0,verts,0,count*10)
  gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices,0,idx)
  gl.depthMask(false)
  gl.drawElements(gl.TRIANGLES,shadows,gl.UNSIGNED_SHORT,0)
  gl.depthMask(true)
  // 只有伪装中的章鱼输出预乘颜色。扇贝的透明边缘仍需和海床混合。
  let from=shadows
  if(disguise){
    gl.disable(gl.BLEND)
    gl.drawElements(gl.TRIANGLES,props-shadows,gl.UNSIGNED_SHORT,shadows*2)
    gl.enable(gl.BLEND)
    from=props
  }
  if(solid>from)gl.drawElements(gl.TRIANGLES,solid-from,gl.UNSIGNED_SHORT,from*2)
  if(idx>solid){
    gl.disable(gl.DEPTH_TEST)
    gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,solid*2)
    gl.enable(gl.DEPTH_TEST)
  }
}
startBay({canvas,viewportObserver,pose,at,ease,mix,add,sub,mul,draw(state){
  lookX=state.lookX;lookY=state.lookY
  const {lower,lean,breathe,blink,open,food,size,width,cx,cy}=state
  render(lower,lean,breathe,blink,open,food,size,0,width,cx,cy,state.motion)
}})
}
