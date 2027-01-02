/* Контур · прогулка от первого лица. Не требует сети. */
document.currentScript.kt=(()=>{
'use strict';
/* Coordinates are in metres in the same X/Z system as the published floor plans.
 * Movement never leaves the active component of the floor. No per-frame jump to
 * a nearest point: incremental sliding makes every move reversible. */
const BODY = .195, EYE = 1.525;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
function inside(poly,x,z) {
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [xa,za]=poly[i], [xb,zb]=poly[j];
    if((za>z)!==(zb>z) && x<(xb-xa)*(z-za)/(zb-za)+xa)yes=!yes;
  }
  return yes;
}
const outside = gate => ['win','entry','patio'].includes(gate.kind);
function obstacles(f) {
 const all=[];
 const put=(x,z,w,d,r)=>all.push({left:x-r,top:z-r,right:x+w+r,bottom:z+d+r});
 for(const a of f.walls.concat(f.gates.filter(outside))) {
   put(a.x,a.z,a.axis==='h'?a.span:0,a.axis==='v'?a.span:0,BODY+(a.outer===false?.068:.108));
 }
 for(const i of f.items)if(i.kind!=='rug'&&!i.deck)put(i.x,i.z,i.w,i.h,BODY);
 return all;
}
function well(t) {
 if(!t)return null;
 const n=t.face==='N';
 const w=n?t.w:t.h,d=n?t.h:t.w;
 return {
   w,d,mid:w*.5,
   local:(x,z)=>n?[x-t.x,z-t.z]:[t.z+t.h-z,x-t.x],
   world:(u,v)=>n?[t.x+u,t.z+v]:[t.x+v,t.z+t.h-u],
   facing:n?Math.PI:Math.PI*.5
 };
}
// Sight lines for narrow rooms. Starting at the number printed on a 2D plan
// would sometimes put the viewer face to face with a wardrobe door.
const angles={
 'step-1':{5:[10.48,6.42,2.644,-.36],6:[14.69,6.52,2.893,-.34],7:[13.02,6.408,2.706,-.236],8:[6.85,6.525,-2.985,-.374],10:[8.518,8.694,.193,-.178]},
 'iva-1':{4:[7.295,8.46,1.343,-.37],5:[3.02,7.795,2.923,-.423],7:[6.185,9.239,-.593,-.204]},
 'ural-1':{2:[6.895,3.491,-.998,-.229],4:[9.424,6.155,-3.02,-.381],7:[6.978,8.092,.218,-.169]},
 'ural-2':{5:[7.463,6.147,2.21,-.162],7:[6.665,4.88,-1.546,-.13]},
 'veter-1':{6:[3.724,5.667,-1.805,-.438],5:[11.816,1.779,.473,-.459],7:[1.63,4.917,-2.595,-.289],8:[11.68,6.131,1.274,-.434],10:[10.454,6.55,-.234,-.204]},
 'yar-1':{3:[10.19,6.31,2.61,-.381],4:[8.804,6.294,3.073,-.364],7:[6.786,8.41,.22,-.151]},
 'yar-2':{4:[10.19,6.37,2.66,-.388],5:[1.773,6.865,-2.376,-.365],6:[3.545,8.569,-.406,-.171]},
 'ples-1':{2:[3.741,1.838,.486,-.428],3:[7.943,4.081,1.072,-.543],5:[.431,1.123,1.677,-.191]},
 'ples-2':{4:[4.29,1.802,.388,-.471]}
};
function walker(h) {
 const barriers=h.floors.map(obstacles), stairs=well(h.floors[0].stair);
 const car={x:0,z:0,y:EYE,yaw:0,pitch:0,floor:0};
 const top=stairs?stairs.d-h.landing:0;
 const on=()=>h.floors[car.floor];
 const roomAt=(level,x,z)=>h.floors[level].rooms.find(r=>inside(r.poly,x,z));
 const room=()=>roomAt(car.floor,car.x,car.z);
 function can(level,x,z) {
   for(const b of barriers[level]){
     if(x>b.left&&x<b.right&&z>b.top&&z<b.bottom)return false;
   }
   if(!inside(h.floors[level].outline,x,z))return false;
   if(stairs){
     const [u,v]=stairs.local(x,z), end=stairs.mid;
     const safety=BODY+.068;
     if(v>-safety && v<top+safety && Math.abs(u-end)<safety)return false;
     // At either landing only the correct run opens onto the current storey.
     if(v>-safety && v<top && u>=0 && u<=stairs.w && (level===0?u>=end:u<=end))return false;
   }
   return true;
 }
 function updateFloor(){
   if(stairs){
     const [u,v]=stairs.local(car.x,car.z);
     if(u>=0&&u<=stairs.w&&v>=0&&v<=stairs.d){
        const lane=u>=stairs.mid?1:0;
        if(v>=top && can(lane,car.x,car.z))car.floor=lane;
        const t=clamp(v/top,0,1)*.5;
        car.y=EYE+h.storey*(car.floor===0?t:1-t);
        return;
     }
   }
   car.y=EYE+h.storey*car.floor;
 }
 function turn(yaw,pitch){
   car.yaw=(car.yaw+yaw)%(Math.PI*2);
   car.pitch=clamp(car.pitch+pitch,-1.265,1.173);
 }
 function place(level,pos){
    const [x,z,yaw,pitch]=pos;
    if(!can(level,x,z)||!roomAt(level,x,z))throw Error('position');
    Object.assign(car,{x,z,floor:level,yaw,pitch});
    updateFloor();
 }
 function destination(level,r) {
   if(stairs && r.name==='Лестница')return [...stairs.world(stairs.w*(level?.75:.25),.5),stairs.facing,level?-.534:-.024];
   if(level===0&&r.id===1)return h.view;
   const choice=angles[h.floors[level].id]?.[r.id];
   if(choice)return choice;
   const [x,z]=r.mark;
   const items=h.floors[level].items.filter(i=>!i.deck && inside(r.poly,i.x+i.w/2,i.z+i.h/2));
   const pref=['sofa','bed','tub','shower','washer','sink','desk','closet','kitchen','table','plant'];
   const focus=items.filter(i=>pref.includes(i.kind)).sort((a,b)=>pref.indexOf(a.kind)-pref.indexOf(b.kind))[0];
   let [tx,tz]=focus?[focus.x+focus.w*.5,focus.z+focus.h*.5]:r.poly.reduce(([a,b],[u,v])=>[a+u/r.poly.length,b+v/r.poly.length],[0,0]);
   if(!focus&&Math.hypot(tx-x,tz-z)<.55){
     const door=h.floors[level].gates.map(g=>[g.x+(g.axis==='h'?g.span/2:0),g.z+(g.axis==='v'?g.span/2:0)])
       .filter(([a,b])=>inside(r.poly,a+(x-a)*.015,b+(z-b)*.015))
       .sort(([a,b],[c,d])=>Math.hypot(x-c,z-d)-Math.hypot(x-a,z-b))[0];
     if(door)[tx,tz]=door;
   }
   return [x,z,Math.atan2(tx-x,z-tz),focus?-.313:-.125];
 }
 function visit(level,id){
    const r=h.floors[level].rooms.find(j=>j.id===id);
    place(level,destination(level,r));
 }
 const reset=()=>place(0,h.view);
 function move(right,forward) {
   const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
   const count=Math.ceil(Math.hypot(right,forward)/.024);
   if(!count||!Number.isFinite(count)||count>100)return;
   const dx=(right*c+forward*s)/count,dz=(right*s-forward*c)/count;
   for(let i=0;i<count;++i){
      if(dx && can(car.floor,car.x+dx,car.z))car.x+=dx;
      if(dz && can(car.floor,car.x,car.z+dz))car.z+=dz;
      updateFloor();
   }
 }
 reset();
 return {car,reset,turn,move,room,visit,can,on};
}

/* Click-to-walk uses the walker's collision bounds and local stair coordinates.
 * It plans only when requested. The walker remains the sole writer of the pose. */
function makeNavigator(nav,model){
 const {car}=nav, cache=[];
 const stairs=well(model.floors[0].stair);
 const margin=BODY+.068,accel=5.6;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 let route=null;

 // Block the other flight all the way across its half of the landing. The
 // physical walker can still turn there manually and change floors normally.
 function geometry(level){
   if(cache[level])return cache[level];
   const floor=nav.on(), boxes=obstacles(floor);
   if(stairs){
     const {mid,w,d,world}=stairs;
     const add=(a,b,v)=>{
       const [x,z]=world(a,-margin),[xx,zz]=world(b,v);
       boxes.push({left:Math.min(x,xx),right:Math.max(x,xx),top:Math.min(z,zz),bottom:Math.max(z,zz)});
     };
     add(mid-margin,mid+margin,d-model.landing+margin);
     add(level?0:mid,level?mid:w,d);
   }
   return cache[level]={boxes,graphs:[]};
 }
 function allowed(level,x,z){
   if(!Number.isFinite(x)||!Number.isFinite(z)||!nav.can(level,x,z))return false;
   if(stairs){
     const [u,v]=stairs.local(x,z);
     if(v>=stairs.d-model.landing&&v<=stairs.d&&u>=0&&u<=stairs.w)
       return (u>=stairs.mid?1:0)===level;
   }
   return true;
 }

 // Clip the whole segment against each occupied rectangle. A pair of valid
 // endpoints alone says nothing about a projecting wall or the corner of a bed.
 // Leave room for the separate X/Z substeps of walker.move. If an endpoint is
 // already next to an obstacle, taper the allowance for just that obstacle.
 function clear(boxes,a,b,pad){
   const dx=b.x-a.x,dz=b.z-a.z;
   const loX=Math.min(a.x,b.x),hiX=Math.max(a.x,b.x);
   const loZ=Math.min(a.z,b.z),hiZ=Math.max(a.z,b.z);
   for(const box of boxes){
     let {left,right,top,bottom}=box;
     if(hiX<=left-pad||loX>=right+pad||hiZ<=top-pad||loZ>=bottom+pad)continue;
     const r=Math.max(0,Math.min(pad,
       Math.max(left-a.x,a.x-right,top-a.z,a.z-bottom),
       Math.max(left-b.x,b.x-right,top-b.z,b.z-bottom))-1e-8);
     left-=r;right+=r;top-=r;bottom+=r;
     if(hiX<=left||loX>=right||hiZ<=top||loZ>=bottom)continue;
     let enter=0,exit=1;
     if(dx){
       enter=Math.max(enter,((dx>0?left:right)-a.x)/dx);
       exit=Math.min(exit,((dx>0?right:left)-a.x)/dx);
     }
     if(dz){
       enter=Math.max(enter,((dz>0?top:bottom)-a.z)/dz);
       exit=Math.min(exit,((dz>0?bottom:top)-a.z)/dz);
     }
     if(enter<=exit&&exit>0&&enter<1)return false;
   }
   return true;
 }

 // A small visibility graph of free corners, built once per floor only on a
 // detour. The tighter graph is reserved for starts/goals in narrow gaps.
 function free(map,x,z,pad){
   return !map.boxes.some(b=>x>b.left-pad&&x<b.right+pad&&z>b.top-pad&&z<b.bottom+pad);
 }
 function graph(map,level,pass,pad){
   if(map.graphs[pass])return map.graphs[pass];
   // The two narrowest remaining gaps in the plans are 2 mm *after*
   // subtracting the full body diameter. Never shrink the body to fit.
   const gap=pass ? .0008 : .10, nodes=[], edges=[];
   for(const b of map.boxes){
     for(const x of [b.left-gap,b.right+gap]){
       for(const z of [b.top-gap,b.bottom+gap]){
         // A corner offset from one object can coincide with another edge.
         if(!allowed(level,x,z)||!free(map,x,z,pad))continue;
         const p={x,z},row=[],i=nodes.length;
         for(let j=0;j<i;j++){
           if(!clear(map.boxes,p,nodes[j],pad))continue;
           const len=distance(p,nodes[j]);
           row.push([j,len]);edges[j].push([i,len]);
         }
         nodes.push(p);edges.push(row);
       }
     }
   }
   return map.graphs[pass]={nodes,edges};
 }

 function search(map,level,start,goal,pass,pad){
   if(clear(map.boxes,start,goal,pad))return [goal];
   const {nodes,edges}=graph(map,level,pass,pad);
   const n=nodes.length,done=new Uint8Array(n),prev=new Int32Array(n).fill(-1);
   const cost=nodes.map(p=>clear(map.boxes,start,p,pad)?distance(start,p):Infinity);
   const estimate=nodes.map(p=>distance(p,goal));
   // A* with straight-line lower bound. At most one expansion per corner.
   for(;;){
     let k=-1,best=Infinity;
     for(let i=0;i<n;++i){
       const score=cost[i]+estimate[i];
       if(!done[i]&&score<best){best=score;k=i}
     }
     if(k<0)return null;
     if(clear(map.boxes,nodes[k],goal,pad)){
       const result=[goal];
       for(let j=k;j>=0;j=prev[j])result.push(nodes[j]);
       return result.reverse();
     }
     done[k]=1;
     for(const [j,len] of edges[k]){
       const next=cost[k]+len;
       if(next<cost[j]){cost[j]=next;prev[j]=k}
     }
   }
 }

 function cancel(){route=null}
 // A valid click can lie *exactly* on a closed box's boundary. At that
 // precision a rotated X/Z step can round a coordinate to the wrong side.
 // Approach on the free side, within 0.3 mm of the original requested point.
 function inset(map,level,p){
   if(free(map,p.x,p.z,.00001))return p;
   for(const dx of [0,.0002,-.0002]){
     for(const dz of [0,.0002,-.0002]){
       const x=p.x+dx,z=p.z+dz;
       if(free(map,x,z,.00001)&&allowed(level,x,z)&&clear(map.boxes,p,{x,z},0))return {x,z};
     }
   }
   // Coincident obstacle edges leave no positive-width passage.
   return null;
 }
 function plan(x,z){
   cancel();
   const level=car.floor;
   if(!allowed(level,x,z)||!allowed(level,car.x,car.z))return false;
   if(stairs){
     const [u,v]=stairs.local(x,z);
     // Never aim exactly at the discontinuity that switches storeys.
     if(v>=stairs.d-model.landing&&v<=stairs.d&&Math.abs(u-stairs.mid)<1e-6)return false;
   }
   const goal=Object.freeze({x,z}),map=geometry(level);
   const start=inset(map,level,car),end=inset(map,level,goal);
   if(!start||!end)return false;
   for(let pass=0;pass<2;++pass){
     const points=search(map,level,start,end,pass,pass ? .0004 : .02);
     if(!points)continue;
     if(start!==car)points.unshift(start);
     // Work back from rest. A turn very close to the destination must
     // already be slower than a turn followed by a long straight passage.
     const exit2=new Float64Array(points.length);
     for(let i=points.length-2;i>=0;--i){
       exit2[i]=Math.min(.85*.85,exit2[i+1]+2*accel*distance(points[i],points[i+1]));
     }
     route={level,goal,points,exit2,index:0,lastX:car.x,lastZ:car.z,speed:0};
     return true;
   }
   return false;
 }
 function current(){
   return !!route&&car.floor===route.level&&car.x===route.lastX&&car.z===route.lastZ;
 }
 function finish(status){cancel();return status}
 function advance(dt){
   if(!route)return 'idle';
   if(!current())return finish('blocked');
   const r=route;
   if(distance(car,r.goal)<.000001||distance(car,r.points[r.points.length-1])<.000001)return finish('arrived');
   if(!Number.isFinite(dt)||dt<=0)return 'moving';
   dt=Math.min(.065,dt);
   const limit=nav.room()?.name==='Лестница'?1.19:1.72;
   const left=distance(car,r.points[r.index]),dv=accel*dt;
   // Reserve stopping distance *after* covering the current frame at the
   // average of the two speeds. This also eases in/out at low frame rates.
   const safe=Math.sqrt(Math.max(0,2*accel*left+r.exit2[r.index]-dv*r.speed+dv*dv*.25))-dv*.5;
   const speed=clamp(Math.max(0,Math.min(limit,safe)),r.speed-dv,r.speed+dv);
   let budget=(speed+r.speed)*.5*dt;
   r.speed=speed;
   const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
   while(budget>1e-8){
     const point=r.points[r.index],left=distance(car,point);
     if(left<.00001){
       if(++r.index===r.points.length)return finish('arrived');
       continue;
     }
     const step=Math.min(budget,left);
     const dx=(point.x-car.x)*step/left,dz=(point.z-car.z)*step/left;
     nav.move(dx*cos+dz*sin,dx*sin-dz*cos);
     if(car.floor!==r.level)return finish('blocked');
     const after=distance(car,point);
     if(after>=left-1e-9){
       if(distance(car,r.goal)<.025)return finish('arrived');
       return finish('blocked');
     }
     r.lastX=car.x;r.lastZ=car.z;
     budget-=step;
     if(after<.00001&&++r.index===r.points.length)return finish('arrived');
   }
   return 'moving';
 }
 return {plan,advance,cancel,get active(){return current()},get goal(){return current()?route.goal:null}};
}

/* A small, static WebGL2 forward renderer. Every draw is perspective-correct.
 * Geometry includes the floor slabs, walls, furniture and both flights of stairs.
 * The outdoor texture is seen through the openings only. All rooms use real triangles.
 */
const VS = `#version 300 es
precision highp float;
uniform vec3 eye,camR,camU,camF;
uniform vec2 lens;
layout(location=0) in vec3 position;
layout(location=1) in vec3 direction;
layout(location=2) in vec4 finish;
layout(location=3) in float flags;
layout(location=4) in vec4 irradiance;
out vec3 world,norm,paint,light;
out vec2 uv,printUV;
flat out int kind;
flat out int chart;
void main(){
 world=position*.000625+vec3(8.,0.,5.);
 vec3 rel=world-eye;
 float z=dot(rel,camF);
 gl_Position=vec4(dot(rel,camR)/lens.x,dot(rel,camU)/lens.y,z*1.00116736-.07004086,z);
 paint=finish.yzw/255.;
 norm=direction;
 kind=int(finish.x+.5);
 int code=int(flags+.5);
 chart=code&1;
 vec2 tile=vec2((code>>3)&3,(code>>5)&1);
 printUV=(tile+mix(vec2(.012),vec2(.988),vec2((code>>6)&1,(code>>7)&1)))*vec2(.25,.5);
 if(kind==7)printUV=vec2((code>>6)&1,(code>>7)&1);
 uv=vec2(irradiance.x+irradiance.y*256.,irradiance.z+irradiance.w*256.)/65535.;
 light=irradiance.xyz/124.;
}`;
const SKY = `#version 300 es
precision highp float;
uniform vec3 camR,camU,camF;
uniform vec2 lens;
out vec3 ray;
void main(){
 vec2 f=vec2(float((gl_VertexID&1)<<2),float((gl_VertexID&2)<<1))-1.;
 ray=camF+f.x*lens.x*camR+f.y*lens.y*camU;
 gl_Position=vec4(f,1.,1.);
}`;
const ENV = `
uniform vec3 eye;
uniform sampler2D beyond;
uniform float horizon;
vec2 envCoord(vec3 d){
 return vec2(atan(d.x,-d.z)*.15915494+horizon,.5-asin(clamp(d.y,-1.,1.))*.31830989);
}
vec3 skyColor(vec3 d,float level){
 vec3 color=textureLod(beyond,envCoord(d),level).rgb;
 return color*vec3(1.,1.,.992);
}`;
const OUTSIDE = `#version 300 es
precision highp float;
in vec3 ray;
out vec4 outColor;
`+ENV+`
void main(){
 vec3 d=normalize(ray);
 // Distant orchard lies on a sphere with a ground plane. The eye is free to translate.
 vec3 offset=eye-vec3(6.,1.62,4.4);
 float k=dot(d,offset);
 float t=sqrt(max(.0,k*k+900.-dot(offset,offset)))-k;
 if(d.y<-.00001)t=min(t,(-.29-eye.y)/d.y);
 vec3 dir=normalize(offset+t*d);
 float level=clamp(.08+(.04-dir.y)*.71,.045,.58);
 vec3 color=skyColor(dir,level);
 color=mix(color,vec3(.895,.946,.994),smoothstep(.055,.48,dir.y)*.18);
 outColor=vec4(color*.972+.028,1.);
}`;
const FS=`#version 300 es
precision highp float;
in vec3 world,norm,paint,light;
in vec2 uv,printUV;
flat in int kind;
flat in int chart;
uniform sampler2D boards,oak,detail,radiance,plates;
uniform int family;
uniform vec3 sun,goal;
out vec4 outColor;
`+ENV+`
float detailAt(vec2 st,vec2 cell,vec2 dx,vec2 dy){
 // Border-safe four-channel material atlas. Force gradients across UV wraps.
 vec2 q=vec2(.003)+fract(st)*.994+cell;
 return textureGrad(detail,.5*q,.497*dx,.497*dy).r-.50196;
}
float joint(float val,float w){
 float du=clamp(fwidth(val),.0004,.3);
 float dist=abs(fract(val+.5)-.5);
 return (1.-smoothstep(w-du*.29,w+du*.82,dist))*(1.-smoothstep(.015,.23,du));
}
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1021,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
void main(){
 vec3 N=norm*inversesqrt(max(dot(norm,norm),.00001));
 vec3 V=normalize(eye-world);
 if(dot(V,N)<.0)N=-N;
 vec3 a=abs(N);
 bool flatY=a.y>a.x&&a.y>a.z;
 vec2 p=flatY?world.xz:(a.x>a.z?world.zy:world.xy);
 vec2 dx=dFdx(p),dy=dFdy(p);
 vec3 L=chart==1?texture(radiance,uv).rgb*2.05645:light;
 vec3 base=paint;
 float spec=.006;
 vec3 glossy=vec3(1.);
 float rough=6.9;
 float ao=1.;
 float fine=0.;
 if(kind==1||kind==21){
   if(kind==1&&family==0){
      // Cross-cut filled travertine. Pores run along the bedding plane.
      vec2 q=p/vec2(1.15,.72);
      float vein=detailAt(p*vec2(.43,2.4),vec2(1.,0.),dx*vec2(.43,2.4),dy*vec2(.43,2.4));
      base*=.968+.064*hash(floor(q))+.48*vein+.46*detailAt(p,vec2(1.),dx,dy);
      base*=1.-.276*max(joint(q.x,.0018),joint(q.y,.0021));
      spec=.039;rough=5.95;
   }else if(kind==1&&(family==2||family==4)){
      // Individual walnut or teak staves. Alternate five-wide bands turn through 90°.
      mat2 rot=family==2?mat2(.707107,-.707107,.707107,.707107):mat2(1.);
      float width=family==2?.115:.082;
      vec2 q=rot*p/width;
      float span=family==2?5.:4.;
      float phase=mod(dot(floor(q),vec2(1.)),2.*span);
      bool turned=phase>=span;
      vec2 edge=turned?q.yx:q;
      vec2 within=vec2(fract(edge.x)+mod(phase,span),fract(edge.y));
      float seed=hash(floor(edge-within+.5));
      vec2 grain=within.yx*.121+vec2(seed,seed*.397);
      vec2 ux=rot*dx*(.121/width),uy=rot*dy*(.121/width);
      float tone=textureGrad(oak,grain,turned?ux:ux.yx,turned?uy:uy.yx).r-.534;
      float len=min(min(within.y,1.-within.y),min(within.x,span-within.x));
      float feather=clamp(.685*max(length(ux),length(uy))/.121,.0001,.25);
      float cut=smoothstep(.011-feather,.011+feather,len);
      base*=(1.+.267*(seed-.5)+tone*.93)*(1.-(1.-cut)*.309*(1.-smoothstep(.055,.185,feather)));
      spec=family==2?.065:.038;rough=4.8;
   }else{
      vec2 size=kind==21?vec2(1.84,2.38):family==1?vec2(2.42,3.54):family==5?vec2(1.52,3.14):vec2(2.1,2.27);
      vec2 tc=family==3?p.yx/size:p/size;
      float lum=textureGrad(boards,tc,(family==3?dx.yx:dx)/size,(family==3?dy.yx:dy)/size).r-.536;
      base*=1.+lum*(family==1?.88:1.04);
      if(kind==21)base*=1.-joint(p.x/.134,.013)*.41;
      spec=.034;rough=5.5;
   }
 }else if(kind==2||kind==3||kind==16||kind==22){
   vec2 tc=p*vec2(.82,.57);
   bool horizontal=flatY||kind==22;
   if(horizontal)tc=tc.yx;
   float value=textureGrad(oak,tc,horizontal?dx.yx*vec2(.57,.82):dx*vec2(.82,.57),horizontal?dy.yx*vec2(.57,.82):dy*vec2(.82,.57)).r-.536;
   base*=1.+value*(kind==3?.76:1.04);
   if(kind==22){
     float plank=(flatY?p.x:p.y)/.179;
     base*=.968+.064*hash(vec2(floor(plank),1.));
     base*=1.-joint(plank,.008)*.27;
   }
   if(kind==16&&!flatY)base*=1.-joint(p.x/.065,.065)*.34;
   spec=.028;rough=5.95;
 }else if(kind==4||kind==15||kind==20){
   float d=detailAt(p*.87,vec2(1.,0.),dx*.87,dy*.87);
   base*=1.+d*.635;
   if(kind==15){
    // One mineral finish per bathroom. World alignment keeps joints continuous across openings.
    vec2 k=p/vec2(1.18,.59);
    float seam;
    if(family==1){
      k=p/(flatY?vec2(.465):vec2(.105,.322));
      if(!flatY&&world.y<1.292)base*=vec3(.633,.768,.67);
    }else if(family==2){
      k=p/vec2(.64,1.25);
      float m=sin(dot(p,vec2(2.6,4.2))+d*2.7+.51*sin(dot(p,vec2(9.3,1.73))));
      base*=.998-.162*exp(-abs(m)*13.);
      if(flatY)base*=vec3(.445,.481,.452);
    }else if(family==3){
      k=p/(flatY?vec2(.30):vec2(.254,.111));
      if(flatY){
        k=mat2(.707107,.707107,.707107,-.707107)*k;
        if(mod(floor(k.x)+floor(k.y),2.)>.5)base*=vec3(.325,.502,.654);
      }else{
        k.x+=.5*mod(floor(k.y),2.);
        if(world.y<1.305)base*=vec3(.64,.816,.93);
        if(abs(world.y-1.339)<.042)base=vec3(.26,.401,.546);
      }
    }else if(family==4){
      k=p/(flatY?vec2(.294):vec2(.159));
      if(!flatY&&world.y<1.275)base*=vec3(.479,.614,.506);
    }else if(family==5){
      k=p/(flatY?vec2(.824):vec2(.052,.302));
      if(!flatY)base*=.94+.06*cos(6.283185*k.x);
    }
    float width=family==5&&!flatY?.029:((family==1||family==3||family==4)&&!flatY?.011:.003);
    seam=max(joint(k.x,width),joint(k.y,width*.82));
    base*=1.-seam*.254;
    base*=.966+hash(floor(k))*.068;
   }
   spec=.045;rough=5.3;
 }else if(kind==5||kind==18){
   fine=detailAt(p*2.2,vec2(.0,1.),dx*2.2,dy*2.2);
   base*=1.+(kind==18?.26:.67)*fine;
   spec=kind==18?.06:.018;
 }else if(kind==6){
   fine=detailAt(p*.81,vec2(0.),dx*.81,dy*.81);
   base*=1.+fine*.274;
 }else if(kind==7){
   fine=detailAt(p*1.12,vec2(1.),dx*1.12,dy*1.12);
   base*=1.+fine*.94;
   base*=.982+.018*cos(75.*p.x)*sin(56.*p.y);
   vec2 f=abs(printUV*2.-1.);
   float bar=max(f.x,f.y);
   float aa=clamp(fwidth(bar),.0001,.058);
   if(family==0){
      float W=abs(length((printUV-vec2(.78,.765))*vec2(.99,1.))-.387);
      float band=1.-smoothstep(.096,.096+aa,W);
      float ring=1.-smoothstep(.015,.015+aa,abs(W-.14));
      base*=mix(vec3(1.),vec3(.813,.656,.54),.77*band+.66*ring);
   }else if(family==1){
      vec2 thread=abs(fract(printUV*vec2(4.,5.))-.5);
      float check=max(smoothstep(.376,.402,thread.x),smoothstep(.376,.402,thread.y));
      base*=mix(vec3(1.),vec3(.713,.842,.74),check);
   }else if(family==2){
      float fan=length((printUV-vec2(.31,.53))*vec2(.87,1.));
      float gilt=max(joint(fan*15.,.064)*(1.-smoothstep(.325,.337,fan)),joint(10.*bar,.068)*smoothstep(.76,.77,bar));
      base=mix(base,vec3(.792,.624,.413)*(1.+fine),gilt*.802);
   }else if(family==3){
      float line=abs(fract(printUV.x*12.)-.5);
      float blue=smoothstep(.30-aa,.30+aa,line);
      base*=mix(vec3(1.),vec3(.41,.553,.73),blue*.91);
   }else if(family==4){
      vec2 cell=abs(fract(printUV*vec2(3.,4.))-.5);
      float dist=cell.x+cell.y;
      float sun=smoothstep(.19,.217,dist)-smoothstep(.299,.343,dist);
      float eye=1.-smoothstep(.105,.12,dist);
      float center=1.-smoothstep(.85,.862,bar);
      base=mix(base,mix(vec3(.773,.548,.316),vec3(.194,.241,.205),eye)*(1.+fine),max(eye,sun)*center);
      base*=mix(vec3(1.),vec3(.316,.51,.47),1.-smoothstep(.039,.039+aa,abs(bar-.91)));
   }else{
      float border=smoothstep(.925-aa,.925+aa,bar);
      float seam=1.-smoothstep(.009,.009+aa,f.x);
      base*=mix(vec3(1.),vec3(.245,.263,.276),max(border,seam));
      base*=.966+.034*cos(p.y*500.)*(1.-smoothstep(.002,.011,fwidth(p.y)));
   }
   spec=.004;
 }else if(kind==24){
   float panel=p.x/.134;
   float t=textureGrad(oak,p*.631,dx*.631,dy*.631).r-.536;
   base*=.96+.073*hash(vec2(floor(panel),2.))+t*.72;
   base*=1.-joint(panel,.012)*.49;
   if(family==3 && !flatY&&world.y>1.064)base=vec3(.972,.951,.904)*(1.+t*.39);
 }else if(kind==25||kind==26||kind==27||kind==28){
   float k=min(1.,length(fwidth(p))*132.);
   float noise=detailAt(p*2.7,vec2(.0,1.),dx*2.7,dy*2.7);
   base*=1.+noise*.72;
   if(kind==25||kind==26){
      vec2 weave=p*(kind==25?vec2(107.,58.):vec2(112.,70.));
      float w=sin(weave.x*3.14159)*cos(weave.y*3.14159);
      base*=1.+(1.-k)*.16*w;
   }else if(kind==27){
      float r=abs(fract((p.x+p.y*.33)*5.)-.5);
      base*=1.-.185*(1.-smoothstep(.051,.083,r));
   }else{
      float r=abs(fract((flatY?p.x:p.y)*10.)-.5);
      base*=mix(vec3(1.),vec3(.42,.561,.76),smoothstep(.274,.294,r));
   }
 }else if(kind==8||kind==19||kind==17){
   spec=kind==17?.085:.174;rough=kind==17?4.75:3.72;
   if(kind!=17)glossy=base*.72+.27;
 }else if(kind==11){
   vec2 st=p/vec2(.32,.077);
   st.x+=mod(floor(st.y),2.)*.5;
   float seam=max(joint(st.x,.015),joint(st.y,.066));
   float sand=detailAt(p*2.3,vec2(1.),dx*2.3,dy*2.3);
   float h=hash(floor(st));
   base=mix(base*(.894+.216*h+sand*.93),vec3(.66,.564,.475),seam*.82);
   base*=1.-.078*(1.-seam)*smoothstep(.72,1.,fract(st.y));
 }else if(kind==23){
   base=texture(plates,printUV).rgb;
   spec=.009;
 }else if(kind==13){
   base*=1.+.025*sin(p.y*173.+p.x*65.);
   spec=.028;
 }else if(kind==14){
   spec=.11;rough=4.2;base*=.52;
 }
 float nv=clamp(dot(N,V),0.,1.);
 float fres=pow(1.-nv,4.);
 if(kind==9){
   vec3 refl=skyColor(reflect(-V,N),5.45);
   bool frosted=paint.r>paint.g;
   float alpha=frosted?.723:.083+.259*fres;
   outColor=vec4(mix(paint,refl,frosted?.18:.61),alpha);
   return;
 }
 if(kind==10){outColor=vec4(min(base*vec3(1.23,1.098,1.047),vec3(1.)),1.);return;}
 vec3 colour=base*L*ao;
 if(spec>.009){
   vec3 ref=reflect(-V,N);
   vec3 sky=skyColor(ref,rough);
   float glint=pow(max(0.,dot(ref,sun)),kind==8?68.:23.);
   colour+=glossy*(sky*(spec+fres*.067)+glint*spec*.85)*clamp(L*.93,.37,1.25);
   if(kind==5)colour+=vec3(.07,.061,.049)*fres;
 }
 // Gentle shoulder retains the plaster tone in direct daylight.
 colour=min(colour,vec3(.796))+.204*(1.-exp(-max(vec3(0.),colour-.796)*4.902));
 if(goal.y> -1. && abs(world.y-goal.y)<.04 && N.y>.96){
   float radius=length(world.xz-goal.xz);
   float aa=clamp(fwidth(radius)*.77,.001,.025);
   float rim=abs(radius-.164);
   float outline=1.-smoothstep(.021-aa,.021+aa,rim);
   float ring=1.-smoothstep(.011-aa,.011+aa,rim);
   float dotFill=1.-smoothstep(.035-aa,.035+aa,radius);
   colour=mix(colour,vec3(.39,.17,.08),.67*outline);
   colour=mix(colour,vec3(1.,.964,.853),.96*ring);
   colour=mix(colour,vec3(.92,.37,.18),dotFill);
 }
 outColor=vec4(colour,1.);
}`;

function program(gl,vert,frag,bin){
 const p=gl.createProgram();
 if(!p) throw Error('context');
 bin.push(()=>gl.deleteProgram(p));
 for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const s=gl.createShader(kind);
    if(!s)throw Error('context');
    try{
       gl.shaderSource(s,src);gl.compileShader(s);
       if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
       gl.attachShader(p,s);
    }finally{gl.deleteShader(s)}
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const u={};
 for(const n of ['eye','camR','camF','camU','lens','boards','oak','detail','beyond','radiance','sun','horizon','goal','plates','family']){
   u[n]=gl.getUniformLocation(p,n)
 }
 return {id:p,u};
}
function assertActive(signal){
 if(signal.aborted)throw new DOMException('Closed','AbortError');
}
async function unpack(h,signal){
 if(h.format!==1||h.nv<=0||h.ni<=0||h.nv>400000||h.ni>1600000||h.solid>h.ni)throw Error('map');
 const str=atob(h.buf), bin=new Uint8Array(str.length);
 for(let i=0;i<bin.length;++i)bin[i]=str.charCodeAt(i);
 const stream=new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'));
 const raw=new Uint8Array(await new Response(stream).arrayBuffer());
 assertActive(signal);
 const base=h.nv*18;
 if(raw.byteLength!==base+4*h.ni)throw Error('model');
 const vert=new Uint8Array(base);
 for(let t=0;t<18;++t)
   for(let j=0,k=t*h.nv;j<h.nv;++j)vert[j*18+t]=raw[k+j];
 const index=new Uint32Array(h.ni);
 let last=0;
 for(let j=0;j<h.ni;++j){
   const k=base+j;
   last+=raw[k]|(raw[k+h.ni]<<8)|(raw[k+2*h.ni]<<16)|(raw[k+3*h.ni]<<24);
   if(last<0||last>=h.nv)throw Error('vertex');
   index[j]=last;
 }
 return {vert,index};
}
// Ray pick only on a user click. Work on the exact quantised triangle mesh drawn
// to the screen, including glass, door jambs, the rug and each stair tread.
// Keep only positions, one short surface code per triangle, and the index list.
function floorRay({vert,index}){
 const count=vert.length/18,xyz=new Int16Array(count*3),code=new Uint8Array(index.length/3);
 const packed=new DataView(vert.buffer,vert.byteOffset,vert.byteLength);
 for(let i=0;i<count;i++){
    xyz[i*3]=packed.getInt16(i*18,true);
    xyz[i*3+1]=packed.getInt16(i*18+2,true);
    xyz[i*3+2]=packed.getInt16(i*18+4,true);
 }
 for(let i=0,j=0;i<index.length;i+=3,j++){
   const k=index[i]*18;
   // An upright normal is mandatory even if a future mesh carries a bad flag.
   code[j]=packed.getInt8(k+7)>120?(vert[k+13]>>1)&3:0;
 }
 return (eye,nx,ny)=>{
   if(!eye||!Number.isFinite(nx+ny)||Math.abs(nx)>1||Math.abs(ny)>1)return null;
   const {x,y,z,sy,cy,sp,cp,v,aspect}=eye;
   const dx=sy*cp+v*(nx*aspect*cy-ny*sy*sp),dy=sp+ny*v*cp,dz=-cy*cp+v*(nx*aspect*sy+ny*cy*sp);
   if(dy>=0)return null;
   const ox=(x-8)*1600,oy=y*1600,oz=(z-5)*1600;
   let t=60*1600,walk=0;
   for(let i=0,k=0;i<index.length;i+=3,k++){
     const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
     const ax=xyz[a],ay=xyz[a+1],az=xyz[a+2];
     const bx=xyz[b]-ax,by=xyz[b+1]-ay,bz=xyz[b+2]-az;
     const cx=xyz[c]-ax,cy1=xyz[c+1]-ay,cz=xyz[c+2]-az;
     const px=dy*cz-dz*cy1,py=dz*cx-dx*cz,pz=dx*cy1-dy*cx;
     const det=bx*px+by*py+bz*pz;
     if(Math.abs(det)<1e-8)continue;
     const sx=ox-ax,sy1=oy-ay,sz=oz-az;
     const u=(sx*px+sy1*py+sz*pz)/det;
     if(u< -1e-8||u>1.00000001)continue;
     const qx=sy1*bz-sz*by,qy=sz*bx-sx*bz,qz=sx*by-sy1*bx;
     const w=(dx*qx+dy*qy+dz*qz)/det;
     if(w< -1e-8||u+w>1.00000001)continue;
     const hit=(cx*qx+cy1*qy+cz*qz)/det;
     if(hit<56||hit>t||(hit===t&&!walk))continue;
     walk=code[k];t=hit;
   }
   if(!walk)return null;
   const d=t/1600;
   return {level:walk,x:x+dx*d,y:y+dy*d,z:z+dz*d};
 };
}
async function prepare(gl,h,finishes,signal,bin){
 const m=program(gl,VS,FS,bin),sky=program(gl,SKY,OUTSIDE,bin);
 const attrs=gl.createVertexArray();
 if(!attrs)throw Error('buffers');
 bin.push(()=>gl.deleteVertexArray(attrs));
 gl.bindVertexArray(attrs);
 const blob=await unpack(h,signal);
 function buffer(target,content){
    const obj=gl.createBuffer();
    if(!obj)throw Error('buffer');
    bin.push(()=>gl.deleteBuffer(obj));
    gl.bindBuffer(target,obj);gl.bufferData(target,content,gl.STATIC_DRAW);
 }
 buffer(gl.ARRAY_BUFFER,blob.vert);
 buffer(gl.ELEMENT_ARRAY_BUFFER,blob.index);
 const attr=(i,len,type,normalized,offset)=>{
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,len,type,normalized,18,offset);
 };
 attr(0,3,gl.SHORT,false,0);
 attr(1,3,gl.BYTE,true,6);
 attr(2,4,gl.UNSIGNED_BYTE,false,9);
 attr(3,1,gl.UNSIGNED_BYTE,false,13);
 attr(4,4,gl.UNSIGNED_BYTE,false,14);
 gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER,null);
 const keys=['boards','oak','detail','beyond','radiance','plates'];
 const urls=[finishes.boards,finishes.oak,finishes.detail,finishes.outside,h.lit,h.art];
 await Promise.all(urls.map(async(data,i)=>{
   const pic=new Image();
   pic.src=data;await pic.decode();assertActive(signal);
   const tex=gl.createTexture();
   if(!tex)throw Error('texture');
   bin.push(()=>gl.deleteTexture(tex));
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i>=4?gl.CLAMP_TO_EDGE:gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i>=3?gl.CLAMP_TO_EDGE:gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i===4?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
   if(i!==4)gl.generateMipmap(gl.TEXTURE_2D);
   if(i<2){
     const ext=gl.getExtension('EXT_texture_filter_anisotropic');
     if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   }
 }));
 assertActive(signal);
 const solid=h.solid,total=h.ni;
 for(const pr of [m,sky]){
   gl.useProgram(pr.id);
   for(let i=0;i<keys.length;i++) if(pr.u[keys[i]]!==null)gl.uniform1i(pr.u[keys[i]],i);
   if(pr.u.horizon!==null)gl.uniform1f(pr.u.horizon,({step:.752,iva:.787,ural:.696,veter:.731,yar:.546,ples:.599})[h.id]);
   if(pr.u.sun!==null)gl.uniform3fv(pr.u.sun,h.sun);
   if(pr.u.family!==null)gl.uniform1i(pr.u.family,['step','iva','ural','veter','yar','ples'].indexOf(h.id));
 }
 if(gl.getError()!==gl.NO_ERROR)throw Error('setup');
 gl.enable(gl.DEPTH_TEST);
 gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 let camera;
 function frame(cam,mark){
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const aspect=w/Math.max(1,h);
   const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
   const v=Math.max(.56,Math.min(1.173,.628*Math.pow(1.65/aspect,.456)));
   camera={x:cam.x,y:cam.y,z:cam.z,cy,sy,sp,cp,v,aspect};
   gl.viewport(0,0,w,h);
   const bind=pr=>{
    gl.useProgram(pr.id);
    gl.uniform3f(pr.u.eye,cam.x,cam.y,cam.z);
    gl.uniform3f(pr.u.camF,sy*cp,sp,-cy*cp);
    gl.uniform3f(pr.u.camR,cy,0,sy);
    gl.uniform3f(pr.u.camU,-sy*sp,cp,cy*sp);
    gl.uniform2f(pr.u.lens,aspect*v,v);
   };
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   bind(m);gl.bindVertexArray(attrs);
   if(mark)gl.uniform3f(m.u.goal,mark.x,mark.y,mark.z);
   else gl.uniform3f(m.u.goal,0,-10,0);
   gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_INT,0);
   gl.bindVertexArray(null);bind(sky);
   gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,3);
   if(total>solid){
     bind(m);gl.bindVertexArray(attrs);gl.enable(gl.BLEND);
     gl.drawElements(gl.TRIANGLES,total-solid,gl.UNSIGNED_INT,4*solid);
     gl.disable(gl.BLEND);gl.bindVertexArray(null);
   }
   gl.depthMask(true);
   if(gl.isContextLost())throw Error('lost');
 }
 const ray=floorRay(blob);
 frame.pick=(nx,ny)=>ray(camera,nx,ny);
 return frame;
}

// Each visit owns one scene and one AbortSignal. No interval or continuous idle loop.
const $=id=>document.getElementById(id);
function svg(parent,tag,attributes){
 const obj=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attributes))obj.setAttribute(k,v);
 parent.append(obj);
 return obj;
}
function drawMap(el,f,large,current){
 el.replaceChildren();
 el.setAttribute('viewBox',[-.27,-.27,f.w+.54,f.h+.54].join(' '));
 const size=Math.max(f.w,f.h);
 const paths=new Map();
 for(const r of f.rooms){
   const poly=svg(el,'polygon',{points:r.poly.map(pt=>pt.join(',')).join(' '),fill:'#fffdf8'});
   paths.set(r.id,poly);
 }
 if(large){
    for(const i of f.items){
       if(i.deck||i.kind==='rug')continue;
       svg(el,'rect',{x:i.x,y:i.z,width:i.w,height:i.h,rx:Math.min(i.w,i.h)*.084,fill:'#b6a992','fill-opacity':.29,stroke:'#b6a992','stroke-width':.025});
    }
 }
 const line=(x,z,a,b,shade,width)=>svg(el,'line',{x1:x,y1:z,x2:a,y2:b,stroke:shade,'stroke-width':width,'stroke-linecap':'square'});
 if(f.stair){
    const t=well(f.stair);
    for(let i=0;i<10;i++){
      const v=i*(t.d-.86)/9;
      line(...t.world(.06,v),...t.world(t.w-.06,v),'#b2aa9c',.041);
    }
    line(...t.world(t.mid,0),...t.world(t.mid,t.d-.86),'#999283',.09);
 }
 const w=large?.115:size*.009;
 for(const a of f.walls.concat(f.gates.filter(outside))){
    const x2=a.x+(a.axis==='h'?a.span:0),z2=a.z+(a.axis==='v'?a.span:0);
    line(a.x,a.z,x2,z2,a.kind?'#a29b8c':'#433f34',w*(a.kind?.78:a.outer?1.38:1));
 }
 if(large){
    for(const r of f.rooms){
      const [x,z]=r.mark,here=r.id===current;
      const rad=clamp(size*.032,.37,.53);
      svg(el,'circle',{cx:x,cy:z,r:rad,fill:here?'#a43c20':'#f0ede5'});
      svg(el,'text',{x,y:z+.17*rad,'font-size':rad*1.17,'font-weight':580,'dominant-baseline':'middle','text-anchor':'middle',fill:here?'white':'#242621'}).textContent=r.id;
    }
 }
 const marker=large?null:svg(el,'g',{fill:'#a43c20',stroke:'#fffefa','stroke-width':.106,'stroke-linejoin':'round'});
 if(marker)svg(marker,'path',{d:'M0 -.81 .47 .51 0 .30 -.47 .51 Z'});
 let active;
 return (room,camera)=>{
   if(active!==room){
      paths.get(active)?.setAttribute('fill','#fffdf8');
      if(room)paths.get(room)?.setAttribute('fill','#e9cbb9');
      active=room;
   }
   if(marker&&camera)marker.setAttribute('transform','translate('+camera.x+' '+camera.z+') rotate('+(camera.yaw*180/Math.PI)+') scale('+(size*.092)+')');
 };
}

async function mount({gl,canvas,model,textures,signal,free,fail,guide,tour}){
 const frame=await prepare(gl,model,textures,signal,free);
 assertActive(signal);
 // Drop the transport payload. Only the compact pick mesh remains on the CPU.
 model.buf=model.lit=model.art=null;
 const nav=walker(model);
 const {car}=nav;
 const pilot=makeNavigator(nav,model);
 let mark=null,noticeTimer;
 const notice=$('tour-feedback');
 function stopPath(message=''){
   if(mark)put('tour-note','');
   pilot.cancel();mark=null;clearTimeout(noticeTimer);
   notice.textContent=message;
   if(message)noticeTimer=setTimeout(()=>{notice.textContent=''},2600);
 }
 const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal});
 const put=(id,t)=>{$(id).textContent=t};
 const focus=el=>el.focus({preventScroll:true});
 const tip=$('tour-instructions'),stick=$('tour-stick'),thumb=stick.querySelector('div');
 const levels=guide.querySelector('.guide-levels');
 const roomButtons=$('guide-rooms');
 const keys=new Set();
 const restore=()=>{if(!signal.aborted&&tour.open)focus(canvas)};
 let lastFloor=-1,lastRoom='',map,shownLevel=0;
 let raf=0,stamp=0,joystick=null,hand=null;
 let right=0,forward=0,inMotion=false;
 const release=(el,id)=>{
   if(id!=null&&el.hasPointerCapture(id))el.releasePointerCapture(id);
 };
 function dropStick(){
   const pid=joystick;
   joystick=null;
   right=forward=0;
   thumb.style.transform='';
   stick.classList.remove('active');
   release(stick,pid);
 }
 function dropLook(){
   const pid=hand?.id;
   hand=null;
   release(canvas,pid);
 }
 function stop(){
   stopPath();keys.clear();dropStick();dropLook();
   cancelAnimationFrame(raf);
   raf=stamp=0;
 }
 free.push(stop);
 const mobile=()=>window.matchMedia('(any-pointer:coarse),(max-width:740px)').matches;
 function moved(){
   tip.hidden=true;
   canvas.classList.add('walking');
   if(!inMotion) {inMotion=true;put('tour-note','')}
 }
 function size(){
   const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
   const ratio=Math.min(window.devicePixelRatio||1,mobile()?2:1.55,Math.sqrt(2190000/(w*h)),3550/w,3550/h);
   const a=Math.max(1,Math.round(w*ratio)),b=Math.max(1,Math.round(h*ratio));
   if(canvas.width!==a || canvas.height!==b){canvas.width=a;canvas.height=b;}
 }
 function label(f,r){
   const same=f.rooms.filter(t=>t.name===r.name);
   return r.name+(same.length>1?' '+(same.findIndex(t=>t.id===r.id)+1):'');
 }
 function draw(){
   if(signal.aborted||document.hidden)return;
   try{
     frame(car,mark);
     const f=nav.on();
     if(lastFloor!==car.floor){
        map=drawMap($('mini'),f,false);
        $('tour-storey').hidden=false;
        put('tour-storey',f.level+' этаж');
        lastFloor=car.floor;
        lastRoom='';
     }
     const r=nav.room();
     if(!r)return;
     const key=f.id+'-'+r.id;
     if(lastRoom!==key){
       lastRoom=key;
       put('tour-room',label(f,r));
     }
     map(r.id,car);
   }catch{fail()}
 }
 function loop(){
   if(!raf&&!signal.aborted&&!guide.open&&!document.hidden)raf=requestAnimationFrame(run);
 }
 function run(time){
   raf=0;
   if(signal.aborted||guide.open||document.hidden)return;
   const dt=stamp?clamp((time-stamp)*.001,0,.065):.014;
   const has=(...k)=>Number(k.some(b=>keys.has(b)));
   const yaw=has('KeyE')-has('KeyQ'),pitch=has('PageUp')-has('PageDown');
   const a=right+has('ArrowRight','KeyD')-has('ArrowLeft','KeyA');
   const b=forward+has('ArrowUp','KeyW')-has('ArrowDown','KeyS');
   if((a||b)&&mark)stopPath();
   const moving=!!(yaw||pitch||a||b);
   if(moving){
     const isStair=nav.room()?.name==='Лестница';
     const base=isStair?1.19:1.78;
     const v=base*dt/Math.max(1,Math.hypot(a,b));
     nav.turn(yaw*dt*1.83,pitch*dt*1.08);
     nav.move(a*v,b*v);
     moved();
   }
   if(pilot.active){
      const result=pilot.advance(dt);
      if(result==='blocked')stopPath('Здесь не пройти. Выберите другую точку.');
      if(result==='arrived'){stopPath();put('tour-note','Вы на месте.')}
   }else if(mark)stopPath();
   draw();
   stamp=(moving||pilot.active)?time:0;
   if(moving||pilot.active)loop();
 }
 function resize(){
    if(signal.aborted)return;
    dropStick();dropLook();
    size();
    if(!guide.open)loop();
 }
 listen(canvas,'blur',()=>canvas.classList.remove('walking'));
 listen(window,'blur',stop);
 listen(window,'focus',()=>{if(!guide.open)loop()});
 listen(window,'resize',resize);
 listen(document,'visibilitychange',()=>{if(document.hidden)stop();else resize()});
 if(typeof ResizeObserver==='function'){
   const observer=new ResizeObserver(resize);
   observer.observe(canvas);free.push(()=>observer.disconnect());
 }
 function restart(){
   stop();nav.reset();
   canvas.classList.remove('walking');
   tip.hidden=false;
   put('tour-note','Начало тура. '+model.name);
   inMotion=false;
   draw();
   restore();
 }
 tip.hidden=false;
 listen($('tour-reset'),'click',restart);
 listen(canvas,'contextmenu',e=>e.preventDefault());
 // Cancel native kinetic scrolling only on the two drag surfaces. Otherwise a
 // tap immediately after a quick swipe may be used up stopping a synthetic fling.
 for(const surface of [canvas,stick])listen(surface,'touchstart',e=>{
    if(e.cancelable)e.preventDefault();
 },{passive:false});
 listen(canvas,'pointerdown',e=>{
    if(guide.open)return;
    if(e.button===2&&e.pointerType==='mouse'){
       e.preventDefault();stopPath();restore();moved();
       const rect=canvas.getBoundingClientRect();
       const hit=frame.pick(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
       if(joystick!==null||[...keys].some(k=>walking.has(k)))stopPath('Сначала отпустите управление.');
       else if(!hit)stopPath('Выберите свободный участок пола.');
       else if(hit.level!==3&&hit.level!==car.floor+1)stopPath('На другой этаж — по лестнице или через план.');
       else if(!pilot.plan(hit.x,hit.z))stopPath('Здесь не пройти. Выберите другую точку.');
       else{mark=hit;put('tour-note','Идём к точке. Для отмены нажмите стрелку.')}
       loop();return;
    }
    if(e.button!==0||hand)return;
    e.preventDefault();
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,mobile:e.pointerType!=='mouse'};
    canvas.setPointerCapture(e.pointerId);
    restore();
 });
 listen(canvas,'pointermove',e=>{
    if(!hand||hand.id!==e.pointerId)return;
    const dx=e.clientX-hand.x,dy=e.clientY-hand.y;
    hand.x=e.clientX;hand.y=e.clientY;
    if(!dx&&!dy)return;
    const speed=hand.mobile?Math.min(.0098,3.54/Math.min(canvas.clientWidth,canvas.clientHeight)):.0047;
    nav.turn(dx*speed,-dy*speed*.824);
    moved();loop();
 });
 function steer(e){
    if(joystick!==e.pointerId)return;
    const b=stick.getBoundingClientRect();
    const x=(e.clientX-b.left-b.width*.5)/(b.width*.317),z=(e.clientY-b.top-b.height*.5)/(b.width*.317);
    const length=Math.hypot(x,z);
    const k=length<.115?0:Math.min(1,(length-.115)/.885)/length;
    right=x*k;forward=-z*k;
    thumb.style.transform='translate('+(right*b.width*.308)+'px,'+(-forward*b.width*.308)+'px)';
    loop();
 }
 listen(stick,'pointerdown',e=>{
   if(joystick!==null||e.button!==0||guide.open)return;
   e.preventDefault();
   stopPath();joystick=e.pointerId;
   stick.setPointerCapture(joystick);
   stick.classList.add('active');
   steer(e);restore();
 });
 listen(stick,'pointermove',steer);
 for(const event of ['pointerup','pointercancel','lostpointercapture']){
   listen(stick,event,e=>{if(joystick===e.pointerId)dropStick()});
   listen(canvas,event,e=>{if(hand?.id===e.pointerId)dropLook()});
 }
 function previewLevel(level){
    shownLevel=level;
    const floor=model.floors[level];
    const current=car.floor===level?nav.room()?.id:null;
    const sync=drawMap($('big-plan'),floor,true,current);sync(current);
    put('guide-position',current?'Вы здесь — '+label(floor,nav.room())+', '+floor.level+' этаж':floor.level+' этаж · выберите комнату в списке');
    for(const b of levels.children)b.setAttribute('aria-pressed',String(Number(b.dataset.level)===level));
    roomButtons.replaceChildren();
    for(const r of floor.rooms){
       const li=document.createElement('li'),b=document.createElement('button');
       b.type='button';
       b.dataset.room=r.id;
       if(r.id===current)b.setAttribute('aria-current','location');
       for(const text of [String(r.id).padStart(2,'0'),label(floor,r),r.area+' м²']){
         const s=document.createElement('span');s.textContent=text;b.append(s);
       }
       li.append(b);roomButtons.append(li);
    }
 }
 function resume(){
    if(guide.open)guide.close();
    resize();draw();restore();
 }
 function displayGuide(help=false){
    stop();
    put('guide-title',help?'Как управлять':model.name+' · план дома');
    $('guide-keys').hidden=!help;
    $('guide-plan').hidden=help;
    $('guide-stairs').hidden=model.floors.length<2;
    guide.classList.toggle('keys',help);
    if(!help)previewLevel(car.floor);
    if(!guide.open)guide.showModal();
    guide.querySelector('.guide-scroll').scrollTop=0;
    focus($('guide-exit'));
 }
 if(model.floors.length>1){
   for(const [i,f] of model.floors.entries()){
     const b=document.createElement('button');b.type='button';b.dataset.level=i;
     b.textContent=f.level+' этаж';levels.append(b);
   }
 }
 listen(levels,'click',e=>{
    const b=e.target.closest('button[data-level]');
    if(b)previewLevel(Number(b.dataset.level));
 });
 const teleport=room=>{
    if(!room)return;
    nav.visit(shownLevel,room.id);
    moved();inMotion=false;
    put('tour-note','Переход. '+label(nav.on(),room)+', '+nav.on().level+' этаж');
    resume();
 };
 listen(roomButtons,'click',e=>{
    const b=e.target.closest('[data-room]');
    if(b)teleport(model.floors[shownLevel].rooms.find(r=>r.id===Number(b.dataset.room)));
 });
 listen($('big-plan'),'click',e=>{
    const matrix=$('big-plan').getScreenCTM();
    if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    teleport(model.floors[shownLevel].rooms.find(r=>inside(r.poly,p.x,p.y)));
 });
 listen($('tour-help'),'click',()=>displayGuide(true));
 listen($('tour-map'),'click',()=>displayGuide(false));
 listen($('guide-exit'),'click',resume);
 listen($('guide-switch'),'click',()=>displayGuide(false));
 listen(guide,'cancel',e=>{e.preventDefault();resume()});
 let outsideDown=false;
 const beyond=e=>{
    if(e.target!==guide)return false;
    const b=guide.getBoundingClientRect();
    return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom;
 };
 listen(guide,'pointerdown',e=>{outsideDown=beyond(e)});
 listen(guide,'click',e=>{if(outsideDown&&beyond(e))resume();outsideDown=false});
 const walking=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD']);
 const movement=new Set([...walking,'KeyE','KeyQ','PageUp','PageDown']);
 listen(window,'keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing||e.defaultPrevented||!tour.open||guide.open)return;
    if(movement.has(e.code)){
       e.preventDefault();
       if(e.repeat&&!keys.has(e.code))return;
       if(walking.has(e.code))stopPath();
       keys.add(e.code);loop();
    }else if(!e.repeat&&e.code==='KeyR'){
       e.preventDefault();restart();
    }else if(!e.repeat&&e.code==='KeyM'){
       e.preventDefault();displayGuide(false);
    }
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 size();draw();
}

return mount;
})();
