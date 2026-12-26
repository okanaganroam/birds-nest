// Birds Nest — parametric garment cutaway. Y is up, +Z faces the open back.
(() => {
  'use strict'
  const frame = document.querySelector('.diagram')
  const canvas = document.getElementById('nest-view')
  const T = window.NestThree
  if (!T || !canvas) return
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true})
  if (!gl) return
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(20, 1, .1, 40)
  const {sin,cos,abs,pow,PI} = Math
  const tau = 2 * PI, rad = PI/180
  const V = (x,y,z) => new T.Vector3(x,y,z)
  const mix = (a,b,t) => a*(1-t)+b*t
  const clamp = (x,l=0,h=1) => Math.max(l, Math.min(h,x))
  function smooth(a,b,t) {
    const f = clamp((t-a)/(b-a))
    return f*f*(3-2*f)
  }
  let seed = 713
  const random = () => (seed=seed*16807%2147483647)/2147483647
  function texture(w,h,paint,repeatX=1,repeatY=1,color=true) {
    const c = document.createElement('canvas')
    c.width=w; c.height=h
    paint(c.getContext('2d'),w,h)
    const map=new T.CanvasTexture(c)
    if (color) map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.repeat.set(repeatX,repeatY)
    map.anisotropy=4
    return map
  }
  const cloth = (color,extra={}) => new T.MeshStandardMaterial({
    color,roughness:.88,side:T.DoubleSide,...extra
  })
  function mesh(geometry, material, shadows=true) {
    const m = new T.Mesh(geometry, material)
    m.castShadow=shadows
    m.receiveShadow=shadows
    scene.add(m)
    return m
  }
  // Tessellate a two-parameter cloth surface. Duplicate seam vertices for UVs.
  function patch(nx,ny,point,material,shade=()=>1) {
    const g=new T.BufferGeometry(), positions=[],uv=[],indices=[],colors=[]
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
      const a=i/nx,b=j/ny, p=point(a,b), f=shade(a,b)
      positions.push(p.x,p.y,p.z)
      colors.push(f,f,f)
      uv.push(a,b)
      if(i<nx && j<ny) {
        const k=i+j*(nx+1),n=k+nx+1
        indices.push(k,k+1,n, n,k+1,n+1)
      }
    }
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    material.vertexColors=true
    return mesh(g,material)
  }
  function cord(fn,radius,material,n=72) {
    const pts=Array.from({length:n+1},(_,i)=>fn(i/n))
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,radius,7,false),material,false)
  }
  // The real yarn print is embedded so a file:// page works offline.
  const printMap=texture(1254,1254,(ctx,w,h)=>{
    ctx.fillStyle='#103521';ctx.fillRect(0,0,w,h)
  })
  const swallows = new Image()
  swallows.onload = () => {
    const c=printMap.image
    c.getContext('2d').drawImage(swallows,0,0,c.width,c.height)
    printMap.needsUpdate=true
    requestDraw()
  }
  swallows.src=window.NestPrint
  const knit=texture(256,256,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=68+random()*119+45*cos(x*PI/2+1.38*cos(y*PI/4))+15*sin(y*PI/2)
      pixels.data.set([k,k,k,255],4*(x+w*y))
    }
    ctx.putImageData(pixels,0,0)
  },2.1,2.1,false)
  const jersey=cloth(0xffffff,{map:printMap,bumpMap:knit,bumpScale:.19,side:T.BackSide,roughness:.73})
  const inner=cloth('#0e301f',{bumpMap:knit,bumpScale:.24,side:T.FrontSide})
  const seam=cloth('#123122'), stitch=cloth('#37513b')
  function bandPrint(ctx,w,h) {
    ctx.fillStyle='#10281b';ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#f0d4a4';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold 180px Georgia,serif'
    ctx.translate(w/2,0);ctx.scale(.755,1.01);ctx.fillText('birds nest',0,h*.48);ctx.setTransform(1,0,0,1,0,0)
    for(let i=0;i<w;i+=5){
      ctx.fillStyle='rgba(170,193,140,'+(.035+random()*.045)+')'
      ctx.fillRect(i,0,1.5,h)
      ctx.fillStyle='#020e0a28';ctx.fillRect(i+2,0,1,h)
    }
    // Heathered elastic has fine horizontal flecks crossing the vertical ribs.
    const rows=ctx.getImageData(0,0,w,h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const idx=(j*w+i)*4
      const ribbing=1+.073*sin(i*1.26+.28*sin(.48*j))+.08*sin(j*1.1+.3*i)
      const strength=(random()-.5)*17+2.3*cos(j*2.32+i*1.88)
      for(let c=0;c<3;c++)rows.data[idx+c]=rows.data[idx+c]*ribbing+strength
    }
    ctx.putImageData(rows,0,0)
    ctx.setLineDash([7,4]);ctx.strokeStyle='#526448';ctx.lineWidth=2.2
    for(const y of [6,11,h-14,h-7]) {
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()
    }
  }
  const logo=texture(4096,256,bandPrint)
  // Retain a little violet-blue fill in the greens in deep shadows.
  jersey.color.setRGB(1.01,1.13,1.05)
  const rib=texture(256,128,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const value=123+78*sin(x*PI/4+.17*cos(y*PI/2))+13*cos(y*PI/2)+random()*34
      pixels.data.set([value,value,value,255],(x+w*y)*4)
    }
    ctx.putImageData(pixels,0,0)
  },19,1.8,false)
  const elastic=cloth(0xffffff,{map:logo,side:T.FrontSide,bumpMap:rib,bumpScale:.27})
  const reverseLogo=logo.clone()
  reverseLogo.repeat.x=-1
  const reverseElastic=cloth(0xffffff,{map:reverseLogo,side:T.BackSide,bumpMap:rib,bumpScale:.19})
  // The knit catches the long studio light on the crests of folds.
  // Grain is evaluated in fabric space, including across a moving seam.
  function textile(material,kind='jersey'){
    const isBand=kind==='rib', inside=kind==='lining'
    material.onBeforeCompile=shader=>{
      // The printed label on the lining belongs to the cutaway only.
      if(material===elastic){
        shader.uniforms.bandClosed=contactMix
        shader.fragmentShader='uniform float bandClosed;\n'+
          shader.fragmentShader.replace('#include <map_fragment>',`
            vec4 label=texture2D(map,vMapUv);
            vec4 ribOnly=texture2D(map,vec2(fract(vMapUv.x*4.)*.25,vMapUv.y));
            diffuseColor *= mix(label,ribOnly,smoothstep(.025,.53,bandClosed));`)
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye = normalize(vViewPosition);
        float glancing = 1. - saturate(dot(normal,eye));
        vec2 thread = vBumpMapUv;
        float grain = texture2D(bumpMap, thread * .51 + .123).r - .5;
        float yarn = texture2D(bumpMap, thread).r - .5;
        float fiber = .65*grain+.84*yarn;
        vec3 diff = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        vec3 reflection = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
        vec3 strip = normalize(vec3(-.72,.60,.48));
        float slope = max(0.,dot(normal,strip));
        float edge = smoothstep(.06,.84,glancing);
        float satin = .00065 + .024 * pow(slope,5.) + .0095*edge;
        float nap=pow(max(0.,dot(normal,normalize(vec3(-.15,.81,.62)))),5.);
        satin += .021*nap;
        vec3 sheen = vec3(.68,1.,.76)*satin*max(.27,1.+grain*.79);
        outgoingLight = (diff * (1.-.095*smoothstep(.43,1.22,diff.r)) + reflection*${isBand?'.21':'.14'} + sheen*${kind==='inside'?'.96':inside?'.24':isBand?'.85':'1.'})
                        * max(.43,1.+fiber*${isBand?'.83':'.56'});
        #include <opaque_fragment>
      `)
    }
    material.customProgramCacheKey=()=>material===elastic?'label':kind
  }
  textile(jersey)
  textile(inner,'inside')
  textile(elastic,'rib')
  textile(reverseElastic,'rib')
  // The waistband and upper fabric have a raised exterior pose and
  // a pulled-down cutaway pose with the same topology.
  const revealParts=[]
  function convertible(make){
    const m=make(0), closed=make(1)
    for(const attr of ['position','normal']){
      m.geometry.morphAttributes[attr]=[closed.geometry.attributes[attr]]
    }
    m.updateMorphTargets()
    revealParts.push(m)
    scene.remove(closed)
    closed.geometry.dispose()
    return m
  }
  const contactMix={value:0}
  let raised = -1
  function setWaist(amount) {
    if(raised===amount)return
    raised=amount
    for(const panel of revealParts)panel.morphTargetInfluences[0]=amount
    contactMix.value=amount
  }
  function bothFaces(m,outside) {
    const layer=mesh(m.geometry,outside)
    if(m.morphTargetInfluences)revealParts.push(layer)
    outside.vertexColors=true
    return layer
  }
  const gauss=x=>Math.exp(-x*x)
  const seamT=v=>.080+.032*sin(PI*v)+.03*v
  // Room through the front, fuller toward the lower third. Blend the
  // fabric into the gusset and the paired coverstitched seams at the sides.
  const fullness=v=>pow(v/.34,1.05)*pow((1-v)/.66,2.04)
  function shell(u,v,up=0) {
    const a=2*u-1, t=abs(a), s=a<0?-1:1
    const theta=t*PI, rise=smooth(.41,.90,t)
    const crease = smooth(.15,.25,t)*(1-smooth(.76,.91,t))
    const easedV = v*(1-crease*.88*gauss(v/.13))
    const f=1-pow(1-easedV,4.3+5.5*Math.exp(-pow(t/.134,4)))
    const q=t/seamT(v)
    // The front shares a broad curve with the upper thighs. The lining
    // adds a little ease low down, tapering gradually up to the waist.
    const ease=fullness(v)
    const cradle=gauss(t/.153)*ease
    const panelFit=Math.max(0,1-q*q)
    const contour=(1+.13*s*q*gauss((v-.46)/.21))*panelFit*ease
    const pull=.016*sin(12*v+3*q+s*.4)*panelFit*ease*q
    const panel=gauss((q-1)/.06)*sin(v*PI)
    const outer=smooth(.10,.195,t)
    const strain=sin(PI*v)*outer*(1-smooth(.86,1,t))
    // Soft tension lines lead away from the pouch and the hems.
    const line=v-(t-.15)*(.69+s*.17)-.025*sin(14*t+s)+.048*s
    const fan=(.046*gauss((line-.055)/.052)-.038*gauss((line-.117)/.036)+
      .043*gauss((line-.18)/.059)-.031*gauss((line-.253)/.051)+
      .018*gauss((line-.323)/.047))
    const folds=fan*smooth(.005,.15,v)*smooth(.115,.208,t)*(1-smooth(.33,.59,t))
    const wrinkle=sin(theta*14+5*v+s*2)*.029+sin(theta*22-6*v)*.016+
      .018*sin(8*theta+15*v)+.01*sin(theta*42+7*v)
    const diagonal = .013*sin(38*v+theta*19)*gauss((v-.16)/.14)*smooth(.09,.16,t)*(1-smooth(.24,.42,t))
    const foldLine = v-.44+.17*sin(theta*2+1.6*s)-.07*cos(3*theta+s)
    const crease2=(.032*gauss(foldLine/.068)-.022*gauss((foldLine-.07)/.047))
                  *smooth(.14,.27,t)*(1-smooth(.52,.74,t))
    const ripple=.012*sin(54*t+15*v+s)*sin(v*PI)*sin(32*theta-3*v)*outer*(1-smooth(.82,1,t))
    // The lowered back draws the lining taut across the side seams.
    const apex=v+.69*t+.035*s+.015*sin(28*t+2*s)
    const pullLine=t-.174-(1-v)*(.17+.046*s)
    const insideFolds=(.095*gauss((apex-.99)/.068)-.042*gauss((apex-1.07)/.05)
      +.084*gauss(pullLine/.028)-.038*gauss((pullLine-.029)/.022))*
      smooth(.4,.69,v)*smooth(1,.91,v)*smooth(.12,.18,t)*smooth(.51,.33,t)
    const lap=v-1.19*(t-.17)-.12-.025*sin(24*t+1.9*s)
    const gathered=(.067*gauss(lap/.044)-.037*gauss((lap-.06)/.036))
      *smooth(.115,.22,t)*smooth(.47,.32,t)*smooth(.005,.08,v)
    const drape=.8*strain*wrinkle+1.38*folds+.73*diagonal+1.05*crease2+.72*ripple+
      (1-up)*(.65*folds+insideFolds+gathered)
    const side=2.2+.024*sin(v*PI)-.16*v+.8*drape
    const depth=1.25+.084*sin(v*PI)+drape
    const x=s*mix(1.1*(1-cos(theta*2)),side*sin(theta),f)
    const thighDepth=1.06+.12*(1-smooth(.16,.5,t))
    const z=mix(-thighDepth*sin(2*theta),-depth*cos(theta),f)
      -.136*cradle-.114*contour+.012*panel+pull
      -.047*gauss(t/.245)*gauss((v-.21)/.185)*smooth(0,.12,v)
    const tuck=.034*sin(PI*v)*gauss((q-.76)/.25)*sin(6*v+s*1.55)
    const y=-.89+v*(2.35-1.98*rise*(1-up))+.018*sin(theta*2)*v*smooth(0,.14,t)+v*.014*sin(3*PI*a+.2)+.008*v*sin(7*PI*a-1)
      -.103*contour-.19*(gauss(t/.144)+gauss((1-t)/.144))*pow(1-v,2)+.047*strain*sin(4*theta-5*v+s)
    return V(x,y,z+tuck)
  }
  const innerShadow=(t,v)=>1-.43*gauss(t/.182)*gauss(v/.24)
  const upperShade=(u,v)=>{
    const t=abs(2*u-1)
    const rim=gauss((t-seamT(v))/.012)
    const occlusion=(1-.51*rim)*(1-.7*gauss((1-v)/.031))
    const curve = 1+.22*gauss(t/.105)*gauss((v-.48)/.32)
    return innerShadow(t,v)*curve*occlusion*(.87+.12*smooth(0,.24,v)+.11*gauss((v-.5)/.25))
  }
  const body=convertible(up=>patch(256,76,(u,v)=>shell(u,v,up),inner,upperShade))
  function uvAt(panel,columns,rows,remap) {
    const attr=panel.geometry.attributes.uv
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      attr.setXY(j*(columns+1)+i,...remap(i/columns,j/rows))
    }
  }
  const printU=u=>4*u+.081*sin(4*PI*u)+.215
  const printV=u=>.117*sin(tau*u+.22)+.028*sin(tau*3*u-.7)+.072*cos(tau*u*2)+.108*sin(tau*u*1)
  uvAt(body,256,76,(u,v)=>{
    const q=abs(2*u-1)/seamT(v)
    const extra=pow(Math.max(0,1-q*q),1.5)
    return [printU(u)+.06*Math.sign(u-.5)*extra*q*fullness(v),
      v*.846+.089+printV(u)+.026*sin(tau*u*4)*sin(v*PI)-.145*extra*pow(1-v,3)]
  })
  bothFaces(body,jersey)
  function band(u,v,up) {
    const p=shell(u,1,up)
    const t=abs(2*u-1)
    const factor=1.005-.026*v+.004*sin(PI*v)+.002*sin(12*PI*u)*v+.003*sin(6*PI*u)
    p.x*=factor;p.z*=factor
    p.y+=v*(.525-.36*smooth(.43,.85,t)*(1-up))
    return p
  }
  bothFaces(convertible(up=>patch(192,14,(u,v)=>band(u,v,up),elastic)),reverseElastic)
  for(const v of [0,1]) convertible(up=>cord(t=>band(t,v,up),.011,seam,192))
  // Textured twin needle topstitching, following the curved panel edges.
  const threadMap=texture(128,512,(ctx,w,h)=>{
    ctx.fillStyle='#0a2319';ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#38482e'
    for(let x=1;x<w;x+=32)ctx.fillRect(x,0,21,h)
  },17,1)
  const hemMap=threadMap.clone();hemMap.repeat.set(42,1)
  const hemThread=cloth(0xffffff,{map:hemMap})
  // Flatlock band with two lines of tiny interlocking thread. Follow
  // the shape of the print panel so the seam lies flush on every angle.
  const tapeMap=texture(96,256,(ctx,w,h)=>{
    ctx.fillStyle='#0d2418';ctx.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=32){
      ctx.strokeStyle='#1c3422';ctx.lineWidth=6
      ctx.stroke(new Path2D('M8 '+y+' L88 '+(y+8)+' L9 '+(y+18)+' L88 '+(y+27)))
      for(const x of [12,84]){
        ctx.fillStyle='#091a10';ctx.fillRect(x-6,y-3,12,13)
        ctx.fillStyle='#485435';ctx.fillRect(x-3,y+3,6,21)
      }
    }
  },1,9)
  const flatlock=cloth(0xffffff,{map:tapeMap,bumpMap:knit,bumpScale:.07,roughness:.92})
  textile(flatlock,'lining')
  for(const side of [-1,1]) {
    const leg=(u,v)=>{
      const t=side<0?1-u:u
      const angle=t*tau, f=1-v
      const p=shell(.5+side*t*.5,0)
      const slope=side*1.4+.7*sin(angle*3)
      const wave=(.014*sin(8*angle+3*v)+.009*sin(16*angle-4*v)
        +.024*sin(4*angle+8*v+slope)+.009*cos(6*angle-16*v+slope))*sin(v*PI)
      const hem=.006*gauss((v-.085)/.05)-.01*gauss((v-.125)/.03)
      const flank=sin(PI*v)*gauss((t-.285)/.215)
      const r=v-.64+side*.11-.92*(t-.29)+.039*sin(18*t+side)
      const pinch=(.074*gauss(r/.115)-.054*gauss((r-.14)/.087)
          +.048*gauss((r+.215)/.122)-.03*gauss((r+.339)/.091))*flank
      p.x=side*(1.1+.034*f-(1.1-.119*f+wave*.76+hem+pinch)*cos(angle))
      p.z*=1-.122*f+wave*.72+hem+pinch
      p.y-= (1.168-.04*cos(angle)+.01*sin(angle*5+side)+.014*cos(3*angle+side)+.01*side)*(1-v)
      return p
    }
    const thigh=patch(128,30,leg,inner,(u,v)=>innerShadow(side<0?1-u:u,(v-1)*.48)*(.87-.32*gauss((v-.13)/.033)+.035*cos(tau*u)*sin(PI*v)))
    uvAt(thigh,128,30,(u,v)=>[printU(.5+(side<0?u-1:u)*.5),.089+printV(.5+(side<0?u-1:u)*.5)-(1-v)*.403])
    // Blend the normals across the continuous body-to-leg knit.
    for(let i=0;i<=128;i++){
      const k=(side<0?0:128)+i, j=30*129+i
      const normals=body.geometry.attributes.normal, legNormals=thigh.geometry.attributes.normal
      const n=new T.Vector3().fromBufferAttribute(normals,k)
        .add(new T.Vector3().fromBufferAttribute(legNormals,j)).normalize()
      for (const attr of [normals,body.geometry.morphAttributes.normal[0]]) attr.setXYZ(k,n.x,n.y,n.z)
      legNormals.setXYZ(j,n.x,n.y,n.z)
    }
    bothFaces(thigh,jersey)
    for(const v of [.004,.065,.088])cord(t=>leg(t,v),v===.004?.013:.004,v===.004?seam:hemThread,136)
    const frontSeam=(v,offset=0)=>shell(.5+side*(seamT(v)+offset)*.5*smooth(0,.095,v),v)
    patch(8,124,(a,b)=>{
      const v=.036+b*.963
      const p=frontSeam(v,(a-.5)*.0135)
      p.z-=.009+.004*sin(a*PI)
      p.y-=.012*gauss(v/.21)
      return p
    },flatlock,(a,b)=>.64+.36*sin(PI*a))
    convertible(up=>cord(t=>shell(.5+side*.255,t,up),.007,seam))
  }
  // The pocket combines a soft jersey back with a lighter open knit
  // across the cradle and dividers. Shape each eyelet with a recessed
  // centre and a slightly raised loop that catches the light on a turn.
  function pocketKnit(mesh,repeatX,repeatY) {
    const yarn=texture(512,512,(ctx,w,h)=>{
      const px=ctx.createImageData(w,h)
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const x=i/w, y=j/h, row=Math.floor(y*16)
        const dx=x*16-.5*(row%2)+.053*sin(tau*(3*y+x))+.031*cos(tau*(x*4+6*y))
        const a=dx-Math.floor(dx)-.5, b=y*16-row-.5
        const hole=Math.hypot(a*(1-.37*b)*1.15,b)
        const filament=sin(tau*(x*112+.25*cos(tau*y*48)))
        const loop=sin(tau*(y*56+.31*filament))
        const roving=cos(tau*(x*32+y*24))*cos(tau*16*x)
        let k=.946+.07*loop+.078*filament+.049*roving+.46*(random()-.5)+.036*sin(tau*(y*28+.33*cos(x*tau*24)))
        if(mesh) {
          k*=.26+.74*smooth(.123,.293,hole)
          k+=gauss((hole-.267)/.062)*(.055-.5*b+.16*a)
          k-=.13*gauss((hole-.41)/.034)
        }else k+=.043*sin(tau*(22*x+.21*cos(tau*34*y)))
        const p=4*(i+w*j)
        px.data[p]=181*k;px.data[p+1]=190*k
        px.data[p+2]=162*k;px.data[p+3]=255
      }
      ctx.putImageData(px,0,0)
    },repeatX,repeatY)
    const m=cloth(0xffffff,{map:yarn,bumpMap:yarn,bumpScale:mesh ? .16 : .107,roughness:.93})
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        float fuzz=pow(1.-saturate(dot(normal,eye)),2.);
        vec3 diffuse=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
        float velour=pow(max(0.,dot(normal,normalize(vec3(-.38,.59,.72)))),4.);
        outgoingLight=diffuse*1.015+vec3(1.,.98,.86)*(.008+.044*velour+.053*fuzz);
        #include <opaque_fragment>
      `)
    }
    return m
  }
  const lining=pocketKnit(false,1.83,3.92)
  const divider=pocketKnit(true,1.94,5.15)
  const face=pocketKnit(true,2.84,1.77)
  // Bound edge, narrow elastic seam tape, and two rows of lock stitches.
  const wrap=texture(512,64,(ctx,w,h)=>{
    ctx.fillStyle='#dc611f';ctx.fillRect(0,0,w,h)
    for(let x=-10;x<w;x+=5){
      ctx.strokeStyle='rgba(102,32,11,.24)';ctx.lineWidth=1.8
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+8,h);ctx.stroke()
      ctx.strokeStyle='rgba(255,224,155,.41)';ctx.lineWidth=1.7
      ctx.beginPath();ctx.moveTo(x+2,0);ctx.lineTo(x+10,h);ctx.stroke()
    }
  },2.6,1)
  const piping=cloth(0xffffff,{map:wrap,bumpMap:wrap,bumpScale:.058})
  const seamTape=texture(384,96,(ctx,w,h)=>{
    ctx.fillStyle='#7f866b';ctx.fillRect(0,0,w,h)
    ctx.setLineDash([17,7]);ctx.lineCap='round'
    for(const y of [19,77]){
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y)
      ctx.lineWidth=16;ctx.strokeStyle='#323c29';ctx.stroke()
      ctx.lineWidth=7;ctx.strokeStyle='#e8dfbc';ctx.stroke()
    }
    for(let x=-4;x<w;x+=12) {
      ctx.beginPath();ctx.moveTo(x,28);ctx.lineTo(x+6,68)
      ctx.lineWidth=3;ctx.setLineDash([]);ctx.strokeStyle='#aaa989';ctx.stroke()
    }
  },2.3,1)
  const tackMap=seamTape.clone();tackMap.repeat.set(.26,1)
  const tack=cloth(0xffffff,{map:tackMap,bumpMap:tackMap,bumpScale:.085})
  const stay=cloth(0xffffff,{map:seamTape,bumpMap:seamTape,bumpScale:.065})
  const edging=cloth('#808569',{bumpMap:knit,bumpScale:.2})
  // A shallow scoop at the back of the pocket cups the eggs. Small
  // tension folds fan out from the seams into the softer brushed lining.
  const spine=new T.CatmullRomCurve3([
    V(0,-.862,-.03), V(0,-.88,-.59), V(0,-.724,-.98), V(0,-.32,-1.285),
    V(0,.07,-1.378),V(0,.72,-1.30),V(0,1.46,-1.188)
  ])
  function bed(u,v) {
    const p=spine.getPointAt(v), a=u*2-1,q=abs(a)
    p.x=a*(.405+.325*smooth(0,.35,v)+.032*sin(PI*v))
    p.z+=q*q*(.13-.035*v+.14*sin(PI*v))
    p.y+=q*q*.045*(1-v)
    const d=v-.115*q-.018*sin(a*5+1.8)-.086*a
    const drape=.049*gauss((d-.505)/.04)-.026*gauss((d-.55)/.032)
      +.041*gauss((d-.64)/.05)-.03*gauss((d-.692)/.031)
      +.027*gauss((d-.769)/.046)
    const tuck=.022*sin(10*a-13*v)*gauss((v-.8)/.18)+.012*sin(21*a-4*v)
    p.z+=(drape*(.16+.72*pow(q,1.25))+tuck*q*q+.024*gauss((v-.535+.07*a)/.079))*smooth(.28,.42,v)*smooth(1,.88,v)
    return p
  }
  patch(84,96,bed,lining,(u,v)=>{
    const a=abs(2*u-1)
    const shadow=[.29,.71].reduce((total,pos)=>total+.61*Math.exp(-pow((u-pos)/.22,2)-pow((v-.446)/.115,2)),0)
    return Math.max(.13,(1-shadow-.57*pow(a,3)-.6*pow(v,17))*(1-.29*gauss((a-.98)/.07)))
  })
  // Fabric length is gathered at the bottom, softening into a broad
  // lip. The two side panels meet the same curved opening and base.
  function pocket(u,lift) {
    const a=u*2-1, q=abs(a)
    const p=bed(u,0)
    const neck=.574
    const width=mix(.405,neck,lift)+.14*sin(PI*lift)*(.52+.72*lift)
    const lip=V(neck*a+.044*a*(1-pow(q,12)),-.209+.058*a*a+.144*pow(q,6.4),-.28-.069*a*a)
    p.lerp(lip,lift)
    p.x+=a*(width-mix(.405,neck,lift))
    const fold=a+.062*sin(5*a+1.1*lift)+.025*sin(10*a-3.1*lift)
    const pleats=(.062*sin(19*fold+.54)+.021*sin(36*fold-.51)+.021*cos(11*a+5*lift))
      *sin(PI*pow(lift,.76))*pow(1-lift,.72)
    const fullness=.046+.131*gauss((q-.48)/.33)
    p.z+=sin(PI*lift)*fullness+pleats
    p.y+=.014*sin(18*fold)*sin(PI*lift)*pow(1-lift,2)
    return p
  }
  function wing(side,u,v){
    const end=(side+1)*.5
    const base=bed(end,v),lip=pocket(end,u),bottom=bed(end,0)
    const edge=pocket(end,1).lerp(bed(end,1),v)
    edge.z+=.16*sin(PI*v)+.022*sin(tau*v)*sin(PI*v)
    edge.x-=side*.051*sin(PI*v)
    const root=base.clone().lerp(edge,u)
    const chord=bottom.clone().lerp(pocket(end,1),u)
    root.addScaledVector(lip.sub(chord),pow(1-v,3))
    const drape=.062+.021*sin(15*u-6*v)+.008*sin(23*v+4*u)
    root.x+=side*drape*sin(PI*u)*sin(PI*v)
    return root
  }
  patch(104,54,pocket,face,(u,v)=>{
    const a=2*u-1
    const fold=a+.062*sin(5*a+1.1*v)+.025*sin(10*a-3.1*v)
    const folds=(.31*sin(19*fold+.54)-.12)*sin(PI*pow(v,.62))*(1-v)
    return (.70+.24*v+folds-.32*pow(abs(2*u-1),3))*(1-.47*gauss((1-v)/.055)-.38*gauss(v/.1))
  })
  for(const side of [-1,1]){
    const meshSide=patch(40,84,(u,v)=>wing(side,u,v),divider,(u,v)=>
      (.53+.425*u)*(1-.47*gauss((1-u)/.077)-.35*gauss((1-v)/.12)))
    // Compress the knit along the narrow upper tip to maintain an
    // even eyelet size, leaving slight stretch along the curved seam.
    uvAt(meshSide,40,84,(u,v)=>[1-(1-u)*(1-.96*pow(v,2.6)),v])
    cord(v=>wing(side,1,v*.976),.023,piping,104)
    cord(v=>wing(side,0,v),.017,edging)
    cord(v=>wing(side,.95,v),.005,edging)
    patch(12,6,(u,v)=>{
      const p=bed((1+side)*.5,1)
      p.x+=.096*(u-.5)-side*.022
      p.z+=.052+.012*sin(PI*v)+.024*side*(u-.5)
      p.y+=.074*v-.054
      return p
    },tack)
  }
  cord(t=>pocket(t,1),.023,piping,112)
  cord(t=>pocket(t,.948),.005,edging,92)
  patch(72,10,(u,v)=>{
    const p=bed(u,0)
    p.x*=1.036
    p.y+=(v-.36)*.078
    p.z+=.047+.011*sin(PI*v)-.014*v
    return p
  },stay,(u,v)=>.78+.22*sin(PI*v))
  // Stitch the gathered edge into a shaped green gusset. The join
  // follows the dropped back to keep the base supported in profile.
  const seat=cloth('#0b2115',{bumpMap:knit,bumpScale:.15})
  textile(seat,'lining')
  function gusset(u,v,up){
    const a=u*2-1, q=abs(a)
    const p=bed(u,0),hem=shell(a<0?-.046*a:1-.046*a,.24,up)
    const bottom=V(a*(.43+.18*v),-.88+.111*q*q*v-.11*sin(v*PI),.89*v-.047)
    p.lerp(bottom,smooth(0,.78,v))
    p.lerp(hem,smooth(.64,1,v))
    p.y+=(.018*cos(14*u-3*v)+.033*sin(13*v+2*a)-.035*q*q)*sin(PI*v)
    return p
  }
  convertible(up=>patch(56,42,(u,v)=>gusset(u,v,up),seat,(u,v)=>
    (1-.78*gauss(v/.19))*(1-.42*pow(abs(u*2-1),6))))
  for(const side of [.04,.96]){
    convertible(up=>cord(v=>gusset(side,v,up),.009,stitch,44))
  }
  const eggs=[]
  for(const side of [-1,1]){
    const spots=texture(768,384,(ctx,w,h)=>{
      ctx.fillStyle=side===1?'#a9c7b7':'#b8ccb6';ctx.fillRect(0,0,w,h)
      for(let i=0;i<890;i++){
        const x=random()*w,y=random()*h, r=.62+pow(random(),4)*5.4
        ctx.fillStyle=random()<.52?'#75513c':'#4d4931'
        ctx.globalAlpha=.32+.65*random()
        ctx.beginPath();ctx.ellipse(x,y,r*1.3,r*.84,random()*3,0,tau);ctx.fill()
      }
    })
    const g=new T.SphereGeometry(1,58,44)
    const pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      const f=1-pos.getY(i)*.12
      pos.setXYZ(i,pos.getX(i)*f,pos.getY(i),pos.getZ(i)*f)
    }
    g.computeVertexNormals()
    const egg=mesh(g,cloth(0xffffff,{map:spots,roughness:.68}))
    eggs.push(egg.material)
    egg.scale.set(.273,.384,.283)
    egg.position.set(.28*side,-.48+side*.012,-.677)
    egg.rotation.set(-.34,side*.74,-side*.147+.076)
  }
  // Visibility was sampled on both sides of each panel for the open and
  // closed fits. Blend it along with the morph so the shadows stay attached
  // during a turn. Leave the original material intact if a map is missing.
  function applyContact(maps) {
    if (!maps) return
    const surfaces = scene.children.filter(m=>m.isMesh && m.material.isMeshStandardMaterial)
    const geometries = [...new Set(surfaces.map(m=>m.geometry))]
    if(maps.length!==geometries.length)return
    for(const [i,g] of geometries.entries()){
      const bytes=atob(maps[i])
      if(bytes.length!==g.attributes.position.count*4)return
      const values=Float32Array.from(bytes,ch=>ch.charCodeAt(0)/255)
      g.setAttribute('visibilityPair',new T.Float32BufferAttribute(values,4))
    }
    for(const material of new Set(surfaces.map(m=>m.material))){
      const compile=material.onBeforeCompile
      const cache=material.customProgramCacheKey()
      const isMeshLining=[face,divider,piping,lining,edging,stay,tack].includes(material)
      const floor=isMeshLining ? '.43' : material===inner ? '.37' : eggs.includes(material) ? '.32' : '.16'
      material.onBeforeCompile=shader=>{
        compile.call(material,shader)
        shader.uniforms.waistLift=contactMix
        shader.vertexShader='attribute vec4 visibilityPair; varying vec2 softLight; uniform float waistLift;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            softLight=mix(visibilityPair.xy,visibilityPair.zw,waistLift);`)
        shader.fragmentShader='varying vec2 softLight;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            #ifdef FLIP_SIDED
              float visibility = softLight.y;
            #else
              float visibility = gl_FrontFacing ? softLight.x : softLight.y;
            #endif
            outgoingLight *= mix(${floor},1.,pow(visibility,1.24));
            #include <opaque_fragment>
          `)
      }
      material.customProgramCacheKey=()=>cache+'-contact-'+floor
    }
  }
  applyContact(window.NestLight)
  // Fixed studio softboxes relative to the lens. Each hem casts a short
  // contact shadow and a broader penumbra on the seamless background.
  scene.add(new T.HemisphereLight(0xfffaff,0xfff0e5,.68))
  function light(intensity,color){
    const l=new T.DirectionalLight(color,intensity)
    scene.add(l)
    return l
  }
  const key=light(3.75,0xfff8f2)
  const bounce=light(.97,0xeef3ff)
  const rim=light(2.3,0xffefda)
  const shadowMap=texture(256,256,ctx=>{
    const gradient=ctx.createRadialGradient(128,128,0,128,128,128)
    gradient.addColorStop(0,'#261807')
    gradient.addColorStop(.36,'rgba(45,28,7,.89)')
    gradient.addColorStop(.64,'rgba(60,43,25,.62)')
    gradient.addColorStop(.88,'rgba(93,78,56,.092)')
    gradient.addColorStop(1,'rgba(85,49,15,0)')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256)
  })
  const contactMap=texture(512,512,ctx=>{
    const g=ctx.createRadialGradient(256,256,0,256,256,256)
    g.addColorStop(0,'#14130f')
    g.addColorStop(.78,'rgba(22,18,12,.97)')
    g.addColorStop(.883,'rgba(27,22,16,.82)')
    g.addColorStop(.924,'rgba(41,34,24,.39)')
    g.addColorStop(1,'rgba(53,34,17,0)')
    ctx.fillStyle=g;ctx.fillRect(0,0,512,512)
  })
  const floorShadows=[]
  for(const side of [-1,1]){
    for(const [width,height,alpha,offset] of [[2.115,2.11,.93,0],[2.42,2.56,.79,.034],[2.75,2.62,.48,.07],[3.75,2.93,.29,.21],[4.91,3.25,.15,.42]]){
      const m=mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({
        map:offset===0?contactMap:shadowMap,opacity:alpha,transparent:true,depthWrite:false
      }),false)
      m.rotation.x=-PI/2
      floorShadows.push({m,side,offset})
    }
  }
  function studio(theta,inside){
    const c=cos(theta),s=sin(theta)
    bounce.intensity=.97+.53*inside
    key.intensity=3.75+.31*inside
    key.position.set(-6.9*c+5.15*s,6.35,6.9*s+5.15*c)
    bounce.position.set(5*c+3*s,2.1,-5*s+3*c)
    rim.position.set(2.9*c-4*s,4.5,-2.9*s-4*c)

    for(const {m,side,offset} of floorShadows){
      m.position.set(side*1.145+offset*(.95*c-.57*s),offset===0?-2.105:-2.145,offset*(-.95*s-.57*c))
    }
  }
  const $ = id=>document.getElementById(id)
  const markers = [...frame.querySelectorAll('.pin')]
  const explanations = [...document.querySelectorAll('.explain')]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  // Each pose contains yaw, manual tilt relative to the orbit, and
  // the distance to use for a close-up of the open pocket.
  const orbitDistance=7.58
  const cutaway = [-9,0,orbitDistance]
  const front = [157,0,orbitDistance]
  const view = new URLSearchParams(location.search).get('view')
  const home = view==='inside' || (!view && location.hash==='#nest') ? cutaway : front
  const angles = [[0,-5,6.89],[39,0,7.08],[-19,10,6.96]]
  let pose = home.slice(), active=true, visible=false, spinning=false, tween=null
  let ticket=0, previous=0, drag=null
  const stage = frame.querySelector('.stage')
  const sceneControls = frame.querySelector('.scene-controls')
  const hint = document.querySelector('#nest .intro p')
  const originalCopy = hint.textContent
  const line=frame.querySelector('.base-line')
  // Move in for the lining and ease back to a full garment view as
  // the open panel turns away. Keep the camera centred on the pocket.
  const leaders=markers.map((pin,i)=>{
    if(i===2)return line
    const leader=line.cloneNode(false)
    leader.hidden=true
    stage.insertBefore(leader,pin)
    return leader
  })
  // The same angle drives the waist and the camera in both directions,
  // even when paused halfway through the opening or dragged backwards.
  const orbitPitch=yaw=>mix(12,27,smooth(-.04,.71,cos(yaw*rad)))
  const limitTilt=(yaw,tilt)=>clamp(tilt,5-orbitPitch(yaw),68-orbitPitch(yaw))
  function draw(){
    const [yaw,tilt,r]=pose
    const pitch=clamp(orbitPitch(yaw)+tilt,5,68)
    const phi=pitch*rad,theta=yaw*rad,back=cos(theta)
    const reveal=smooth(-.04,.56,back)
    const focus=reveal*smooth(.31,.88,back)
    const vertical=-.12+.49*focus
    const centre=-.15*reveal-.51*focus
    const distance=mix((10.64+1.1*smooth(13,38,pitch))*1.51,
      (r+.14+.48*smooth(28,63,pitch))*1.51,focus)
    setWaist(1-reveal)
    studio(theta,reveal)
    camera.position.set(distance*cos(phi)*sin(theta),vertical+distance*sin(phi),distance*cos(phi)*cos(theta)+centre)
    camera.lookAt(0,vertical,centre)
    renderer.render(scene,camera)
    const inside=reveal>.5
    const open=focus>.54 && pitch>8
    $('front').setAttribute('aria-pressed',!inside)
    $('three').setAttribute('aria-pressed',inside)
    // Place the labels on the surrounding fabric, leaving the lining
    // and its opening visible. Follow sewn points through the rotation.
    const anchors=open && [wing(-1,1,.69),wing(1,.59,.42),pocket(.245,.27)]
    markers.forEach((pin,i)=>{
      const leader=leaders[i]
      pin.hidden=leader.hidden=!open
      if(!open)return
      pin.style.opacity=leader.style.opacity=smooth(.54,.79,focus)
      const p=anchors[i].project(camera)
      const x=50+50*p.x,y=50-50*p.y
      const dir=i===1?1:-1
      const mark=clamp(x+dir*[13,13,18][i],8,92)
      leader.style.left=Math.min(x,mark)+'%'
      leader.style.top=y+'%'
      leader.style.width=abs(x-mark)+'%'
      leader.classList.toggle('reverse',mark<x)
      pin.style.left=mark+'%';pin.style.top=y+'%'
    })
    canvas.setAttribute('aria-valuenow',Math.round((yaw%360+360)%360)%360)
  }
  function resize(){
    if(!active) return
    const w=Math.max(1,Math.round(stage.clientWidth * Math.min(2.4,Math.max(1.75,devicePixelRatio))))
    renderer.setSize(Math.min(1400,w),Math.min(1400,w),false)
    draw()
  }
  function renderFrame(t){
    ticket=0
    if(!visible || !active || document.hidden) return
    if(tween){
      const k=clamp((t-tween.start)/tween.ms)
      pose=pose.map((_,i)=>mix(tween.from[i],tween.to[i],k*k*(3-2*k)))
      if(k===1) tween=null
    } else if(spinning) {
      // Slow the turn while the opening faces the viewer. Ease away
      // from any manual tilt or detail zoom after resuming the spin.
      const dt=clamp(t-previous,0,100),back=cos(pose[0]*rad)
      const speed=.016+.010*(1-back*back)-.005*smooth(.52,.96,back)
      pose[0]=(pose[0]+dt*speed)%360
      const retain=Math.exp(-dt/520)
      pose[1]*=retain
      pose[2]=mix(orbitDistance,pose[2],retain)
    }
    previous=t
    draw()
    if(spinning || tween) requestDraw()
  }
  function requestDraw(){
    if(!ticket && visible && active && !document.hidden) ticket=requestAnimationFrame(renderFrame)
  }
  function spin(enabled){
    spinning=enabled
    tween=null
    $('spin').setAttribute('aria-pressed',spinning)
    $('spin').textContent=spinning?'Ⅱ  Pause':'▶  Spin'
    if(spinning){previous=performance.now();requestDraw()}
  }
  function turn(to,ms=590){
    spin(false)
    const delta=to[0]-pose[0]
    const target=[pose[0]+delta-360*Math.round(delta/360),to[1],to[2]]
    if(motion.matches || !visible){pose=target;draw();return}
    tween={from:pose.slice(),to:target,start:performance.now(),ms}
    requestDraw()
  }
  function mode(is3D){
    active=is3D
    spin(false)
    frame.classList.toggle('live',active)
    $('photo').setAttribute('aria-pressed',!active)
    $('three').setAttribute('aria-pressed',active)
    $('front').setAttribute('aria-pressed',false)
    sceneControls.hidden=!active
    canvas.hidden=!active
    hint.textContent=active?'Your bird and both eggs fit in one soft pocket. A layer of mesh on each side keeps them separate from your inner thighs.':originalCopy
    if(active){resize();return}
    leaders[0].hidden=leaders[1].hidden=true
    for(const m of [...markers,line]){
      m.hidden=false
      m.style.left=m.style.top=m.style.width=m.style.opacity=''
    }
    line.classList.remove('reverse')
  }
  function preset(target){
    if(!active) {
      pose=target.slice()
      mode(true)
    } else turn(target,840)
  }
  $('three').onclick=()=>preset(cutaway)
  $('front').onclick=()=>preset(front)
  document.querySelectorAll('a[href="#nest"]').forEach(link=>{
    link.addEventListener('click',()=>{
      // Anchor navigation is not a manual camera gesture.
      if(active && spinning) {
        pose=cutaway.slice()
        draw()
      } else if(active) preset(cutaway)
    })
  })
  $('photo').onclick=()=>mode(false)
  $('spin').onclick=()=>spin(!spinning)
  $('reset').onclick=()=>preset(home)
  function step(amount){turn([pose[0]+amount,pose[1],pose[2]],320)}
  $('left').onclick=()=>step(-30)
  $('right').onclick=()=>step(30)
  for(const group of [markers,explanations])group.forEach((button,i)=>{
    button.addEventListener('click',()=>{if(active)turn(angles[i])})
  })
  canvas.onkeydown=e=>{
    if(!active) return
    switch(e.key){
      case 'ArrowLeft': step(-15);break
      case 'ArrowRight': step(15);break
      case 'ArrowUp': case 'ArrowDown':
        turn([pose[0],limitTilt(pose[0],pose[1]+(e.key==='ArrowUp'?8:-8)),pose[2]],240);break
      case 'Home': preset(home);break
      case ' ': if(!e.repeat)spin(!spinning);break
      default:return
    }
    e.preventDefault()
  }
  stage.onpointerdown=e=>{
    if(!active || !e.isPrimary || e.button!==0)return
    const pending=e.pointerType==='touch'
    if(!pending)spin(false)
    e.target.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pose:pose.slice(),pending}
    if(!pending)canvas.classList.add('dragging')
  }
  stage.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id)return
    if(drag.pending){
      // Let a vertical page swipe pass through without changing spin intent.
      const dx=abs(e.clientX-drag.x),dy=abs(e.clientY-drag.y)
      if(dx<5 || dx<dy)return
      drag.pending=false
      // Capture on the canvas during a drag so a swipe beginning on
      // a label doesn't activate the button when the finger lifts.
      if(e.target!==canvas)canvas.setPointerCapture(e.pointerId)
      drag.pose=pose.slice()
      spin(false)
      canvas.classList.add('dragging')
    }
    const k=190/canvas.clientWidth
    const yaw=drag.pose[0]-(e.clientX-drag.x)*k
    pose=[yaw,limitTilt(yaw,drag.pose[1]+(e.clientY-drag.y)*k*.65),drag.pose[2]]
    requestDraw()
  }
  stage.onpointerup=e=>{
    if(drag?.id===e.pointerId && drag.pending && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)spin(false)
  }
  stage.onlostpointercapture=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)){drag=null;canvas.classList.remove('dragging')}
  }
  // Visibility gates rendering only. Pausing or dragging stays in effect
  // across scrolls, tab changes and jumps back to the product.
  function resumeDrawing(){
    previous=performance.now()
    requestDraw()
  }
  const io=new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting
    if(visible)resumeDrawing()
  })
  io.observe(stage)
  document.addEventListener('visibilitychange',resumeDrawing)
  for(const pin of markers)pin.style.touchAction='pan-y pinch-zoom'
  motion.addEventListener('change',e=>{if(e.matches)spin(false)})
  new ResizeObserver(resize).observe(stage)
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    mode(false)
    frame.querySelector('.view-switch').hidden=true
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    frame.querySelector('.view-switch').hidden=false
  })
  mode(true)
  spin(!motion.matches)
  frame.querySelector('.view-switch').hidden=false
})()

