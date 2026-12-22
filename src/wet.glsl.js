// Shared wet-road mask. Owner: post.js. Used by the SSR pass and by the ground shader so both agree.
// GLSL (no uniforms, no dependencies, works in vertex or fragment stage):
//   float puddle(vec2 worldXZ)            0..1 standing-water mask (1 = mirror-flat water)
//   float wetFilm(vec2 worldXZ,float wet) 0..1 overall wetness: damp film + puddles that grow with wet
//   float puddleAmt(vec2 worldXZ,float wet) 0..1 standing water for a given global wetness uWet
// Suggested ground use: float w=wetFilm(p,uWet), q=puddleAmt(p,uWet);
//   albedo*=mix(1.,.5,w); roughness=mix(mix(roughness,.38,w),.04,q); normal=mix(normal,geometricUp,q);
export const WET_GLSL = /* glsl */`
#ifndef WET_GLSL
#define WET_GLSL
float wetH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wetN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wetH(i),wetH(i+vec2(1.,0.)),f.x),mix(wetH(i+vec2(0.,1.)),wetH(i+vec2(1.,1.)),f.x),f.y);}
float wetField(vec2 p){float n=wetN(p*.11+3.7)*.52+wetN(p*.31+vec2(17.2,5.1))*.30+wetN(p*1.07+vec2(2.3,41.7))*.13+wetN(p*3.9)*.05;return n;}
float puddle(vec2 worldXZ){return smoothstep(.53,.62,wetField(worldXZ));}
float puddleAmt(vec2 worldXZ,float wet){float t=mix(.80,.50,clamp(wet,0.,1.));return smoothstep(t,t+.07,wetField(worldXZ))*smoothstep(.12,.45,wet);}
float wetFilm(vec2 worldXZ,float wet){float n=wetField(worldXZ);return clamp(smoothstep(.75-wet*.95,1.05-wet*.95,n)*smoothstep(0.,.25,wet),0.,1.);}
#endif
`
export default WET_GLSL
