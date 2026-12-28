import { PIECE_HEIGHT } from "./camera";

/** GLSL for the crowd. One set of inputs is shared by every program:
 *  aPosition and aNormal are the shape; iPlace (x, y, z, lift) and iLook (lean x, lean z, colour, tone) are the piece. */

export const HEADER =
  "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n";

const PLACE = `
layout(location=0) in vec3 aPosition;layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 iPlace;layout(location=3) in vec4 iLook;
uniform mat4 uView;uniform mat4 uSun;uniform int uIsBlock;uniform vec4 uBlockRect;uniform float uBlockHeight;
vec3 position,normal;
void place(){
  if(uIsBlock==1){
    vec3 halfSize=vec3((uBlockRect.y-uBlockRect.x)*.5,uBlockHeight*.5,(uBlockRect.w-uBlockRect.z)*.5);
    vec3 centre=vec3((uBlockRect.x+uBlockRect.y)*.5,uBlockHeight*.5,(uBlockRect.z+uBlockRect.w)*.5);
    float corner=min(.16,uBlockHeight*.4);
    position=centre+aNormal*(halfSize-corner)+aPosition*corner; normal=aPosition; return; }
  float angle=length(iLook.xy); vec3 axis=angle>1e-4?vec3(iLook.y,0.,-iLook.x)/angle:vec3(0.,0.,1.);
  float c=cos(angle),s=sin(angle);
  position=aPosition*c+cross(axis,aPosition)*s+axis*dot(axis,aPosition)*(1.-c);
  normal=aNormal*c+cross(axis,aNormal)*s+axis*dot(axis,aNormal)*(1.-c);
  position+=iPlace.xyz; position.y+=s*.44;
}`;

const LIGHT = `
uniform sampler2DShadow uShadow;uniform sampler2D uDepth;uniform sampler2D uCrowding;
uniform vec4 uArea;uniform vec3 uToSun;uniform float uTexel;uniform vec4 uBlocks[2];uniform vec2 uBlockHeights;
const vec2 DISC[12]=vec2[](vec2(-.33,-.41),vec2(-.84,-.07),vec2(-.70,.46),vec2(-.20,.62),vec2(.96,-.19),vec2(.47,-.48),vec2(.52,.77),vec2(.19,-.89),vec2(.51,.06),vec2(.90,.41),vec2(-.32,-.93),vec2(.05,.12));
float noiseAngle(){return 6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}
// 1 is full sun. The shadow softens with the distance from what throws it.
float sunlight(vec3 q){
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;
  float a=noiseAngle(),c=cos(a),s=sin(a);mat2 turn=mat2(c,s,-s,c);
  float gap=0.,hits=0.;
  for(int i=0;i<12;i++){float z=texture(uDepth,q.xy+turn*DISC[i]*uTexel*22.).r;if(z<q.z-.002){gap+=q.z-z;hits+=1.;}}
  if(hits<.5)return 1.;
  float width=clamp(gap/hits*uTexel*420.,uTexel*1.6,uTexel*14.);
  float lit=0.;for(int i=0;i<12;i++)lit+=texture(uShadow,vec3(q.xy+turn*DISC[i]*width,q.z-.0012));
  return lit/12.;
}
// How crowded a point of the floor is (a), and the colour its neighbours bounce back (rgb).
vec4 crowding(vec2 xz){return texture(uCrowding,(xz-uArea.xy)/uArea.zw);}
// The soft dark edge where a block meets the floor.
float blockShade(vec3 p){
  float o=1.;for(int i=0;i<2;i++){if(uBlockHeights[i]<.02)continue;vec4 b=uBlocks[i];
    vec2 q=max(vec2(b.x,b.z)-p.xz,p.xz-vec2(b.y,b.w));float d=length(max(q,0.));o*=1.-.38*exp(-d*3.2)*min(1.,uBlockHeights[i]*.5);}
  return o;}
vec3 toLinear(vec3 c){return pow(c,vec3(2.2));}
vec3 toScreen(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
const vec3 SKY=vec3(.94,.98,1.06),SUN=vec3(1.05,1.,.93);`;

/** Pieces and blocks, seen by the camera. */
export const SOLID = {
  vertex: `${PLACE}
out vec3 vPosition;out vec3 vNormal;out vec3 vSunSpot;out vec3 vColour;flat out vec4 vPlace;uniform vec3 uColours[4];
void main(){place();vPosition=position;vNormal=normal;vec4 q=uSun*vec4(position+normal*.03,1.);vSunSpot=q.xyz*.5+.5;
  vColour=uIsBlock==1?uColours[3]:uColours[int(iLook.z)]*(1.+iLook.w);
  vPlace=uIsBlock==1?vec4(0,-9,0,0):iPlace;gl_Position=uView*vec4(position,1.);}`,
  fragment: `in vec3 vPosition;in vec3 vNormal;in vec3 vSunSpot;in vec3 vColour;flat in vec4 vPlace;out vec4 pixel;uniform vec3 uEye;${LIGHT}
void main(){vec3 N=normalize(vNormal);float facing=max(dot(N,uToSun),0.);float lit=facing>0.?sunlight(vSunSpot):0.;
  vec4 near=crowding(vPosition.xz);float up=clamp((vPosition.y-max(vPlace.y,0.))/${PIECE_HEIGHT},0.,1.);float open=1.;vec3 bounce=vec3(0.);
  if(vPlace.y>-5.){vec2 e=vPosition.xz-vPlace.xz;float others=max(near.a-exp(-dot(e,e)*1.4),0.);
    float side=1.-smoothstep(.75,1.,up);open=exp(-others*(1.45*(1.-up)+.35)*side)*mix(.72,1.,smoothstep(0.,.35,up));
    bounce=near.rgb/max(near.a,.01)*side*(1.-exp(-others*.9))*.16;}
  else{float top=smoothstep(.6,.95,N.y);open=mix(1.,exp(-near.a*.5),top);open*=mix(mix(.86,1.,smoothstep(0.,2.5,vPosition.y)),1.,top);}
  float sky=.5+.5*N.y;
  vec3 colour=toLinear(vColour)*(SKY*mix(.40,.66,sky)*open+SUN*facing*lit*.78+bounce);
  vec3 V=normalize(uEye-vPosition),H=normalize(V+uToSun);float shine=pow(max(dot(N,H),0.),22.)*.10*lit*facing;
  float rim=pow(1.-max(dot(N,V),0.),4.)*.10*open;
  pixel=vec4(toScreen(colour+shine+rim*SKY),1.);}`,
};

/** The floor, with the shadows and the growth line on it. */
export const FLOOR = {
  vertex: `layout(location=0) in vec2 aCorner;uniform vec4 uArea;uniform mat4 uView;uniform mat4 uSun;out vec3 vPosition;out vec3 vSunSpot;
void main(){vPosition=vec3(uArea.x+uArea.z*(aCorner.x*.5+.5),0.,uArea.y+uArea.w*(aCorner.y*.5+.5));vSunSpot=(uSun*vec4(vPosition,1.)).xyz*.5+.5;gl_Position=uView*vec4(vPosition,1.);}`,
  fragment: `in vec3 vPosition;in vec3 vSunSpot;out vec4 pixel;uniform vec3 uFloor;uniform float uLineZ;uniform vec2 uSize;${LIGHT}
void main(){vec4 near=crowding(vPosition.xz);float lit=sunlight(vSunSpot);vec3 colour=toLinear(uFloor);
  float fade=smoothstep(0.,.10,gl_FragCoord.y/uSize.y);
  float open=mix(1.,exp(-near.a*.8),smoothstep(.25,1.1,near.a))*blockShade(vPosition);
  vec3 shade=mix(vec3(.60,.63,.69),vec3(1.),lit)*open;
  vec3 bounce=near.a>.001?near.rgb/near.a*(1.-exp(-near.a*.8))*.13:vec3(0.);
  colour=colour*mix(vec3(1.),shade,fade)+bounce*fade;
  float soft=fwidth(vPosition.z);float line=1.-smoothstep(.045,.045+soft,abs(vPosition.z-uLineZ));
  colour=mix(colour,vec3(.006),line*step(-900.,uLineZ));
  pixel=vec4(toScreen(colour),1.);}`,
};

/** Pieces and blocks as the sun sees them: depth only. */
export const SHADOW = {
  vertex: `${PLACE}void main(){place();gl_Position=uSun*vec4(position,1.);}`,
  fragment: "void main(){}",
};

/** A soft blot per piece, added up into the map that `crowding` reads. */
export const BLOT = {
  vertex: `layout(location=0) in vec2 aCorner;layout(location=2) in vec4 iPlace;layout(location=3) in vec4 iLook;uniform vec4 uArea;uniform vec3 uColours[4];out vec2 vOffset;out vec3 vColour;out float vStrength;
void main(){vOffset=aCorner*2.;vColour=pow(uColours[int(iLook.z)],vec3(2.2));vStrength=1./(1.+iPlace.w*iPlace.w*3.);vec2 p=(iPlace.xz+vOffset-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(p,0.,1.);}`,
  fragment: `in vec2 vOffset;in vec3 vColour;in float vStrength;out vec4 pixel;uniform float uPart;void main(){float k=(exp(-dot(vOffset,vOffset)*1.4)-.0037)*vStrength*uPart;pixel=vec4(vColour*k,k);}`,
};
