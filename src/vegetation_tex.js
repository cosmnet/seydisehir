// Painted foliage / bark textures with coverage-preserving mip chains
import * as THREE from 'three'
export function rnd(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`

// data: Uint8 RGBA, bottom row first. Builds mips keeping alpha-test coverage.
export function alphaTexture(data,w,h,thr=0.4){
  let r=0,g=0,b=0,n=0
  for(let i=0;i<data.length;i+=4)if(data[i+3]>128){r+=data[i];g+=data[i+1];b+=data[i+2];n++}
  n=n||1;r/=n;g/=n;b/=n
  for(let i=0;i<data.length;i+=4){const a=data[i+3]/255;if(a<.02){data[i]=r;data[i+1]=g;data[i+2]=b}}
  const T=thr*255;let cov=0;for(let i=3;i<data.length;i+=4)if(data[i]>T)cov++
  cov/=w*h
  const mips=[{data,width:w,height:h}]
  let src=new Float32Array(data),sw=w,sh=h
  while(sw>1||sh>1){
    const dw=Math.max(1,sw>>1),dh=Math.max(1,sh>>1),dst=new Float32Array(dw*dh*4)
    for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
      let R=0,G=0,B=0,A=0,W=0
      for(let k=0;k<4;k++){const sx=Math.min(sw-1,x*2+(k&1)),sy=Math.min(sh-1,y*2+(k>>1)),i=(sy*sw+sx)*4,a=src[i+3],q=a+1
        R+=src[i]*q;G+=src[i+1]*q;B+=src[i+2]*q;A+=a;W+=q}
      const o=(y*dw+x)*4;dst[o]=R/W;dst[o+1]=G/W;dst[o+2]=B/W;dst[o+3]=A/4}
    let lo=.5,hi=6
    for(let it=0;it<9;it++){const m=(lo+hi)/2;let c=0;for(let i=3;i<dst.length;i+=4)if(dst[i]*m>T)c++;if(c/(dw*dh)<cov)lo=m;else hi=m}
    const out=new Uint8Array(dst.length),s=dw>2?(lo+hi)/2:1
    for(let i=0;i<dst.length;i+=4){out[i]=dst[i];out[i+1]=dst[i+1];out[i+2]=dst[i+2];out[i+3]=Math.min(255,dst[i+3]*s)}
    mips.push({data:out,width:dw,height:dh});src=dst;sw=dw;sh=dh
  }
  const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.UnsignedByteType)
  t.mipmaps=mips;t.generateMipmaps=false;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true
  return t
}
function canvas(S){const c=document.createElement('canvas');c.width=c.height=S;return [c,c.getContext('2d',{willReadFrequently:true})]}
function toTex(c,g,thr){const S=c.width,im=g.getImageData(0,0,S,S).data,o=new Uint8Array(S*S*4);for(let y=0;y<S;y++)o.set(im.subarray((S-1-y)*S*4,(S-y)*S*4),y*S*4);return alphaTexture(o,S,S,thr)}

function needles(g,R,x,y,a,len,nl,hue,sat,lit,step=2.1,wid=1.5){
  const bend=(R()-.5)*.5
  for(let t=0;t<len;t+=step){const f=t/len;a+=bend*step/len;x+=Math.cos(a)*step;y+=Math.sin(a)*step
    for(const s of[-1,1]){const na=a+s*(.55+R()*.6),l=nl*(1-.45*f)*(.7+R()*.5);g.lineWidth=wid*(.8+R()*.5);g.strokeStyle=hsl(hue+R()*22-8,sat+R()*12,lit+R()*17+f*7)
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(na)*l*.6,y+Math.sin(na)*l*.6,x+Math.cos(na-s*.3)*l,y+Math.sin(na-s*.3)*l);g.stroke()}}
  return a
}
// cedar spray: rosettes of short bluish needles along drooping side twigs
function fir(){const[c,g]=canvas(512),R=rnd(11);g.lineCap='round'
  const ros=(x,y,a,r,l)=>{for(let k=0;k<13;k++){const b=a+(k/12-.5)*4.4+(R()-.5)*.35,d=r*(.65+R()*.55);g.lineWidth=1.25+R()*.85;g.strokeStyle=hsl(92+R()*36,15+R()*13,l+R()*14);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(b)*d,y+Math.sin(b)*d);g.stroke()}}
  for(let pass=0;pass<3;pass++){const l=[10,18,28][pass]
    g.strokeStyle='#4b3f33';g.lineWidth=5;g.beginPath();g.moveTo(256,512);g.lineTo(256,50);g.stroke()
    const N=22;for(let i=0;i<N;i++){const t=(i+.4*R())/N,y=506-t*455;for(const s of[-1,1]){if(R()<[.12,.2,.35][pass])continue
      const len=228*Math.pow(1-t,.55)*(i<2?.7:1)*(.72+R()*.4);let a=-Math.PI/2+s*(1.12-t*.4+R()*.2),x=256,q=y+R()*10;const bend=s*(.15+R()*.35)
      for(let d=0;d<len;d+=8.5){a+=bend*8.5/len;x+=Math.cos(a)*8.5;q+=Math.sin(a)*8.5;ros(x+(R()-.5)*5,q+(R()-.5)*5,a,11.5*(1.1-.35*d/len),l+(d/len)*7)
        if(d>22&&R()<.3){let u=a+(R()<.5?-1:1)*(.6+R()*.4),X=x,Y=q;const m=2+(R()*4|0);for(let k=0;k<m;k++){X+=Math.cos(u)*8;Y+=Math.sin(u)*8;ros(X,Y,u,10,l+4)}}}}}
    for(let y=500;y>44;y-=9)ros(256+(R()-.5)*6,y,-Math.PI/2,12,l)}
  return toTex(c,g,.4)}
function pine(){const[c,g]=canvas(512),R=rnd(12);g.lineCap='round'
  const tuft=(x,y,a,r,l)=>{for(let i=0;i<(l>25?34:64);i++){const b=a+(R()+R()-1)*1.9,d=r*(.5+.62*R());g.lineWidth=1.3+R()*.9;g.strokeStyle=hsl(92+R()*24,24+R()*14,l+R()*20);g.beginPath();g.moveTo(x+Math.cos(b)*4,y+Math.sin(b)*4);g.quadraticCurveTo(x+Math.cos(b)*d*.6,y+Math.sin(b)*d*.6+3,x+Math.cos(b)*d,y+Math.sin(b)*d-6);g.stroke()}}
  const P=[];for(let i=0;i<20;i++){const t=i/20;P.push([256+(R()-.5)*330*(.35+t*.75),440-t*330+R()*30])}
  for(const l of[12,20,28])for(const p of P){g.strokeStyle='#54412f';g.lineWidth=4;g.beginPath();g.moveTo(256,510);g.quadraticCurveTo(256,p[1]+70,p[0],p[1]);g.stroke();tuft(p[0]+(R()-.5)*22,p[1]+(R()-.5)*22,-Math.PI/2+(p[0]-256)*.004,82,l)}
  return toTex(c,g,.4)}
const PL=[[-2.5,.42],[-1.95,.78],[-1.45,.45],[-1.0,.95],[-.5,.5],[0,1.08],[.5,.5],[1.0,.95],[1.45,.45],[1.95,.78],[2.5,.42]]
function leaf(g,R,x,y,a,r,type,h,s,l){g.save();g.translate(x,y);g.rotate(a);g.scale(1,.72+R()*.28)
  const path=()=>{g.beginPath();if(type==='plane'){g.moveTo(-r*.25,0);for(const[p,q]of PL)g.lineTo(Math.cos(p)*r*q*.8+r*.05,Math.sin(p)*r*q*.8);g.closePath()}
    else if(type==='tri'){g.moveTo(-r*.5,0);g.quadraticCurveTo(-r*.45,-r*.62,r*.05,-r*.42);g.quadraticCurveTo(r*.5,-r*.2,r,0);g.quadraticCurveTo(r*.5,r*.2,r*.05,r*.42);g.quadraticCurveTo(-r*.45,r*.62,-r*.5,0)}
    else{g.moveTo(-r,0);g.quadraticCurveTo(-r*.1,-r*.75,r,0);g.quadraticCurveTo(-r*.1,r*.75,-r,0)}}
  path();g.fillStyle=hsl(h,s,l);g.fill();g.save();g.clip();g.fillStyle=hsl(h-6,s,l+7,.55);g.fillRect(-r,0,r*2.4,r*1.2);g.restore()
  g.strokeStyle=hsl(h-12,s*.8,l+15,.75);g.lineWidth=Math.max(.7,r*.035);g.beginPath();g.moveTo(-r*.6,0);g.lineTo(r*.85,0)
  if(type==='plane')for(const q of[-1,1]){g.moveTo(-r*.1,0);g.lineTo(r*.42,q*r*.62)}
  g.stroke();g.restore()}
function cluster(seed,type,n,r0,r1,hue,sat,lit){const[c,g]=canvas(512),R=rnd(seed)
  const tw=[];for(let i=0;i<13;i++){const a=-Math.PI/2+(R()-.5)*2.9,d=120+R()*125;tw.push([256+Math.cos(a)*d,300+Math.sin(a)*d*.95])}
  g.lineCap='round';for(const t of tw){g.strokeStyle='#4d4030';g.lineWidth=3;g.beginPath();g.moveTo(256,508);g.quadraticCurveTo(256,360,t[0],t[1]);g.stroke()}
  for(let i=0;i<n;i++){const f=i/n,a=R()*6.283,t=tw[(R()*tw.length)|0],m=R();let x=lerp(256,t[0],.35+m*.72)+Math.cos(a)*R()*62,y=lerp(360,t[1],.25+m*.8)+Math.sin(a)*R()*62
    const r=r0+R()*(r1-r0);x=Math.min(508-r,Math.max(r+4,x));y=Math.min(500,Math.max(r+4,y))
    leaf(g,R,x,y,Math.atan2(y-330,x-256)+(R()-.5)*1.9,r,type,hue+R()*16-8,sat+R()*14-7,lit*(.6+.5*f)+R()*9+(R()<.12?6:0))}
  return toTex(c,g,.42)}
const lerp=(a,b,t)=>a+(b-a)*t
function strand(){const[c,g]=canvas(512),R=rnd(31);g.lineCap='round'
  for(let k=0;k<15;k++){let x=70+k*26+R()*12,y=510;const lx=(R()-.5)*1.6,L=330+R()*170;g.strokeStyle='#4b352a';g.lineWidth=1.7
    const pts=[];for(let t=0;t<L;t+=8){pts.push([x,y]);x+=lx+Math.sin(t*.02+k)*1.3;y-=8}
    g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()
    pts.forEach((p,i)=>{for(const s of[-1,1])if(R()<.86){const r=8+R()*7,a=-Math.PI/2+s*(.7+R()*.7);leaf(g,R,p[0]+Math.cos(a)*r*1.2,p[1]+Math.sin(a)*r*1.2,a,r,'tri',86+R()*18,27+R()*13,24+R()*20)}})}
  return toTex(c,g,.42)}
function hedgeSprig(){const[c,g]=canvas(256),R=rnd(41);g.lineCap='round'
  for(let p=0;p<2;p++)for(let i=0;i<34;i++){const a=-Math.PI/2+(R()-.5)*1.5,x=60+R()*136,y=250-R()*90;needles(g,R,x,y,a,50+R()*75,9,100,24,p?21:12,1.9,2.6)}
  return toTex(c,g,.4)}
function wrapTex(S,paint){const[c,g]=canvas(S);paint(g,S);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const W=(S,x,y,m,f)=>{for(const dx of[-S,0,S])for(const dy of[-S,0,S])if(x+dx>-m&&x+dx<S+m&&y+dy>-m&&y+dy<S+m)f(x+dx,y+dy)}
function hedgeTile(){return wrapTex(512,(g,S)=>{const R=rnd(42);g.fillStyle='#141d10';g.fillRect(0,0,S,S);g.lineCap='round'
  for(let i=0;i<5200;i++){const f=i/5200,x=R()*S,y=R()*S,a=-Math.PI/2+(R()-.5)*2.4,l=7+R()*11;g.strokeStyle=hsl(98+R()*22,24+R()*14,9+f*19+R()*11);g.lineWidth=2+R()*2.2
    W(S,x,y,20,(X,Y)=>{g.beginPath();g.moveTo(X,Y);g.lineTo(X+Math.cos(a)*l,Y+Math.sin(a)*l);g.moveTo(X+Math.cos(a)*l*.4,Y+Math.sin(a)*l*.4);g.lineTo(X+Math.cos(a+.8)*l*.8,Y+Math.sin(a+.8)*l*.8);g.stroke()})}})}
function blob(g,R,x,y,r,sx,sy){g.beginPath();const n=11,o=R()*6;for(let i=0;i<=n;i++){const a=(i%n)/n*6.283,q=r*(.65+.35*Math.sin(o+(i%n)*2.4)+.12);const X=x+Math.cos(a)*q*sx,Y=y+Math.sin(a)*q*sy;i?g.lineTo(X,Y):g.moveTo(X,Y)}g.closePath();g.fill()}
function planeBark(){return wrapTex(512,(g,S)=>{const R=rnd(51);g.fillStyle='#a9a58c';g.fillRect(0,0,S,S);const C=['#8b8b72','#c9c3a8','#7a7560','#d8d2ba','#9c9a80','#6d6a55','#b7b094']
  for(let i=0;i<190;i++){const x=R()*S,y=R()*S,r=12+R()*36,s=rnd(i+900);g.fillStyle=C[(R()*C.length)|0];g.globalAlpha=.8;W(S,x,y,70,(X,Y)=>blob(g,rnd(i+900),X,Y,r,.75,1.35))}
  g.globalAlpha=.16;for(let i=0;i<9000;i++){g.fillStyle=R()<.5?'#2c2a20':'#fffbe8';g.fillRect(R()*S,R()*S,1+R()*2,1+R()*5)}})}
function birchBark(){return wrapTex(512,(g,S)=>{const R=rnd(61);g.fillStyle='#dcd8cd';g.fillRect(0,0,S,S)
  g.globalAlpha=.25;for(let i=0;i<500;i++){g.fillStyle=R()<.5?'#f4f1ea':'#b9ae9d';const y=R()*S;W(S,R()*S,y,90,(X,Y)=>g.fillRect(X,Y,30+R()*50,1+R()*4))}
  g.globalAlpha=.85;for(let i=0;i<210;i++){g.fillStyle=R()<.7?'#3b342e':'#6f6257';const w=8+R()*40,h=1.5+R()*3.5;W(S,R()*S,R()*S,60,(X,Y)=>{g.beginPath();g.ellipse(X,Y,w/2,h/2,0,0,7);g.fill()})}
  for(let i=0;i<13;i++){g.fillStyle='#2b2622';const r=10+R()*18;W(S,R()*S,R()*S,70,(X,Y)=>blob(g,rnd(i+70),X,Y,r,1.5,.7))}})}
export function paintAll(){return{fir:fir(),pine:pine(),plane:cluster(21,'plane',250,19,34,86,33,33),poplar:cluster(22,'tri',440,11,20,92,32,31),fruit:cluster(23,'oval',540,10,18,88,33,32),birch:strand(),sprig:hedgeSprig(),hedge:hedgeTile(),planeBark:planeBark(),birchBark:birchBark()}}
