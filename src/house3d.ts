import * as THREE from 'three';

type FloorKey = 'parter' | 'pietro';
type RoomSpec = { id:string; name:string; x:number; z:number; w:number; d:number; color:number; kind?:'wood'|'tile'|'stone' };

const WALL_H = 2.65;
const WALL_T = 0.14;
const C = {
  plaster: 0xe9e8e2, brick: 0x9a5844, wood: 0x79553b, oak: 0xb48a5c,
  trim: 0xf0eee7, glass: 0x9fc8d0, dark: 0x34383a, metal: 0x565c5c,
  fabric: 0x9b9b8c, green: 0x456b56, tile: 0xb7b5aa
};

function canvasTexture(draw:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void, repeatX:number, repeatY:number):THREE.CanvasTexture {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  draw(ctx,512,512);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(repeatX,repeatY);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}
function makeMaterials() {
  const brickMap=canvasTexture((c,w,h)=>{
    c.fillStyle='#8f5544'; c.fillRect(0,0,w,h);
    const colors=['#a86651','#995b47','#824a3b','#b16c55','#91513f'];
    const bw=86,bh=34;
    for(let row=0;row<Math.ceil(h/bh);row++){
      const offset=row%2?bw/2:0;
      for(let x=-bw;x<w+bw;x+=bw){
        c.fillStyle=colors[(row*7+Math.floor(x/bw)+colors.length*8)%colors.length];
        c.fillRect(x+offset+2,row*bh+2,bw-4,bh-4);
        c.strokeStyle='rgba(45,28,23,.32)'; c.lineWidth=2; c.strokeRect(x+offset+2,row*bh+2,bw-4,bh-4);
      }
    }
  },2.6,1.4);
  const woodMap=canvasTexture((c,w,h)=>{
    c.fillStyle='#98724e'; c.fillRect(0,0,w,h);
    const shades=['#a7835e','#8d6948','#b18a62','#98724e','#795a3e'];
    const plank=64;
    for(let y=0;y<h;y+=plank){
      for(let x=0;x<w;x+=128){
        c.fillStyle=shades[(x/128+y/plank)%shades.length]; c.fillRect(x+(y/plank%2)*64,y,126,62);
        c.strokeStyle='rgba(50,34,22,.22)'; c.lineWidth=2; c.strokeRect(x+(y/plank%2)*64,y,126,62);
        c.strokeStyle='rgba(255,235,205,.12)'; c.beginPath(); c.moveTo(x+10,y+18); c.lineTo(x+110,y+18); c.stroke();
      }
    }
  },2.8,2.8);
  const tileMap=canvasTexture((c,w,h)=>{
    c.fillStyle='#c9c6bb'; c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64) for(let x=0;x<w;x+=64){
      c.fillStyle=((x+y)/64)%2?'#d8d5ca':'#bcb9ae'; c.fillRect(x+2,y+2,60,60);
      c.strokeStyle='rgba(90,88,80,.22)'; c.strokeRect(x+2,y+2,60,60);
    }
  },1.4,1.4);
  const grassMap=canvasTexture((c,w,h)=>{
    c.fillStyle='#55764c'; c.fillRect(0,0,w,h);
    for(let i=0;i<1800;i++){const x=Math.random()*w,y=Math.random()*h;c.strokeStyle=i%2?'rgba(130,160,91,.38)':'rgba(36,78,43,.35)';c.beginPath();c.moveTo(x,y);c.lineTo(x+2,y-5-Math.random()*5);c.stroke();}
  },3,3);
  return {
    brick:new THREE.MeshStandardMaterial({map:brickMap,roughness:.92}),
    plaster:new THREE.MeshStandardMaterial({color:C.plaster,roughness:.9}),
    wood:new THREE.MeshStandardMaterial({map:woodMap,roughness:.86}),
    tile:new THREE.MeshStandardMaterial({map:tileMap,roughness:.9}),
    stone:new THREE.MeshStandardMaterial({color:0x777a78,roughness:1}),
    trim:new THREE.MeshStandardMaterial({color:C.trim,roughness:.65}),
    glass:new THREE.MeshPhysicalMaterial({color:C.glass,roughness:.18,metalness:.05,transparent:true,opacity:.48}),
    dark:new THREE.MeshStandardMaterial({color:C.dark,roughness:.8}),
    metal:new THREE.MeshStandardMaterial({color:C.metal,metalness:.72,roughness:.32}),
    greenWall:new THREE.MeshStandardMaterial({color:0x456b56,roughness:.94}),
    exterior:new THREE.MeshStandardMaterial({color:0xd9d2b5,roughness:.96}),
    windowFrame:new THREE.MeshStandardMaterial({color:0x4b2d28,roughness:.58,metalness:.08}),
    grass:new THREE.MeshStandardMaterial({map:grassMap,roughness:1})
  };
}
function box(g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material|THREE.Material[],name='') {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
  mesh.position.set(x+w/2,y+h/2,z+d/2); mesh.castShadow=true; mesh.receiveShadow=true; mesh.name=name; g.add(mesh); return mesh;
}
function pairedWallMaterials(outside:THREE.Material,inside:THREE.Material,outsideFace:number):THREE.Material[] {
  const materials:THREE.Material[]=[inside,inside,inside,inside,inside,inside];
  materials[outsideFace]=outside;
  return materials;
}
function cylinder(g:THREE.Group,x:number,y:number,z:number,r:number,h:number,m:THREE.Material) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,18),m);
  mesh.position.set(x,y+h/2,z); mesh.castShadow=true; mesh.receiveShadow=true; g.add(mesh); return mesh;
}
function label(g:THREE.Group,text:string,x:number,z:number) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext('2d')!; ctx.font='600 38px Arial'; ctx.textAlign='center'; ctx.fillStyle='rgba(35,42,39,.78)'; ctx.fillText(text,256,76);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.0,.5),material); mesh.rotation.x=-Math.PI/2; mesh.position.set(x,.025,z); g.add(mesh);
}
function wallX(g:THREE.Group,x1:number,x2:number,z:number,openings:Array<[number,number]>,m:THREE.Material,trim:THREE.Material,inside?:THREE.Material,outsidePositive=false) {
  const wallMat=inside?pairedWallMaterials(m,inside,outsidePositive?4:5):m;
  const sorted=[...openings].sort((a,b)=>a[0]-b[0]); let cursor=x1;
  for(const [a,b] of sorted){if(a>cursor)box(g,cursor,0,z-WALL_T/2,a-cursor,WALL_H,WALL_T,wallMat);cursor=Math.max(cursor,b);}
  if(cursor<x2)box(g,cursor,0,z-WALL_T/2,x2-cursor,WALL_H,WALL_T,wallMat);
  for(const [a,b] of sorted){const w=b-a;box(g,a,0,z-WALL_T/2,.07,WALL_H,.08,trim);box(g,b-.07,0,z-WALL_T/2,.07,WALL_H,.08,trim);box(g,a,WALL_H-.12,z-WALL_T/2,w,.12,WALL_T,trim);}
}
function wallZ(g:THREE.Group,z1:number,z2:number,x:number,openings:Array<[number,number]>,m:THREE.Material,trim:THREE.Material,inside?:THREE.Material,outsidePositive=false) {
  const wallMat=inside?pairedWallMaterials(m,inside,outsidePositive?0:1):m;
  const sorted=[...openings].sort((a,b)=>a[0]-b[0]);let cursor=z1;
  for(const [a,b] of sorted){if(a>cursor)box(g,x-WALL_T/2,0,cursor,WALL_T,WALL_H,a-cursor,wallMat);cursor=Math.max(cursor,b);}
  if(cursor<z2)box(g,x-WALL_T/2,0,cursor,WALL_T,WALL_H,z2-cursor,wallMat);
  for(const [a,b] of sorted){const w=b-a;box(g,x-WALL_T/2,0,a,WALL_T,WALL_H,.07,trim);box(g,x-WALL_T/2,0,b-.07,WALL_T,WALL_H,.07,trim);box(g,x-WALL_T/2,WALL_H-.12,a,WALL_T,.12,w,trim);}
}
function doorZ(g:THREE.Group,x:number,z:number,width:number,materials:ReturnType<typeof makeMaterials>) {
  const doorMat=new THREE.MeshStandardMaterial({color:0x805a3b,roughness:.72});
  box(g,x,.05,z-.045,width,2.0,.08,doorMat,'Drzwi');
  box(g,x,0,z-.07,.07,2.05,.12,materials.trim);box(g,x+width-.07,0,z-.07,.07,2.05,.12,materials.trim);
  // Recessed door panels and visible hinge hardware give the leaf real depth.
  const panelMat=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.78});
  for(const py of [.28,1.12]){box(g,x+.13,py,z-.092,width-.26,.62,.025,panelMat,'Płycina drzwi');box(g,x+.17,py+.04,z-.108,width-.34,.54,.012,doorMat);}
  for(const py of [.32,1.55]){const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.12,10),materials.metal);hinge.position.set(x+.035,py,z-.10);g.add(hinge);}
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.045,12,10),materials.metal);knob.position.set(x+width-.16,1.0,z+.03);g.add(knob);
}
function doorX(g:THREE.Group,x:number,z:number,width:number,materials:ReturnType<typeof makeMaterials>) {
  const doorMat=new THREE.MeshStandardMaterial({color:0x512b26,roughness:.72});
  box(g,x,.05,z-.045,width,2.0,.08,doorMat,'Drzwi wejściowe');
  box(g,x,0,z-.07,.07,2.05,.12,materials.trim);
  box(g,x+width-.07,0,z-.07,.07,2.05,.12,materials.trim);
  const panelMat=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.78});
  for(const py of [.28,1.12])box(g,x+.13,py,z-.092,width-.26,.62,.025,panelMat,'Płycina drzwi wejściowych');
  for(const py of [.32,1.55]){const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.12,10),materials.metal);hinge.position.set(x+.035,py,z-.10);g.add(hinge);}
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.05,12,10),materials.metal);knob.position.set(x+width-.16,1.0,z+.03);g.add(knob);
}
function doorInWallZ(g:THREE.Group,x:number,z:number,width:number,materials:ReturnType<typeof makeMaterials>) {
  const doorMat=new THREE.MeshStandardMaterial({color:0x512b26,roughness:.72});
  box(g,x-.045,.05,z,.08,2.0,width,doorMat,'Drzwi wejściowe');
  box(g,x-.07,0,z,.12,2.05,.07,materials.trim);box(g,x-.07,0,z+width-.07,.12,2.05,.07,materials.trim);
  const panelMat=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.78});
  for(const pz of [.14,.58]){box(g,x-.092,.28,z+pz,.025,.62,width-.28,panelMat,'Płycina drzwi');box(g,x-.108,.32,z+pz+.04,.012,.54,width-.36,doorMat);}
  for(const py of [.32,1.55]){const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.12,10),materials.metal);hinge.position.set(x-.10,py,z+.035);g.add(hinge);}
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.05,12,10),materials.metal);knob.position.set(x+.03,1.0,z+width-.18);g.add(knob);
}
function windowX(g:THREE.Group,x:number,z:number,w:number,materials:ReturnType<typeof makeMaterials>,height=1.0,outsidePositive=false) {
  const y=.92, h=.95;
  const masonry=pairedWallMaterials(materials.exterior,materials.plaster,outsidePositive?4:5);
  // Keep the masonry below the sill and above the lintel: a window is not a full-height gap.
  box(g,x,0,z-WALL_T/2,w,y,WALL_T,masonry,'Mur pod oknem');
  box(g,x,y+h,z-WALL_T/2,w,WALL_H-y-h,WALL_T,masonry,'Nadproże okna');
  box(g,x,y,z-.045,w,.07,.10,materials.windowFrame);box(g,x,y+h-.07,z-.045,w,.07,.10,materials.windowFrame);
  box(g,x,y,z-.045,.07,h,.10,materials.windowFrame);box(g,x+w-.07,y,z-.045,.07,h,.10,materials.windowFrame);
  box(g,x+.07,y+.07,z-.018,w-.14,h-.14,.035,materials.glass,'Okno');
  box(g,x+w/2-.025,y+.07,z-.055,.05,h-.14,.06,materials.windowFrame);
}
function windowZ(g:THREE.Group,x:number,z:number,d:number,materials:ReturnType<typeof makeMaterials>,outsidePositive=false) {
  const y=.92,w=.10,h=.95;
  const masonry=pairedWallMaterials(materials.exterior,materials.plaster,outsidePositive?0:1);
  // Masonry sill and lintel preserve the actual window opening proportions.
  box(g,x-WALL_T/2,0,z,WALL_T,y,d,masonry,'Mur pod oknem');
  box(g,x-WALL_T/2,y+h,z,WALL_T,WALL_H-y-h,d,masonry,'Nadproże okna');
  box(g,x-.045,y,z,w,.07,d,materials.windowFrame);box(g,x-.045,y+h-.07,z,w,.07,d,materials.windowFrame);
  box(g,x-.045,y,z,.10,h,.07,materials.windowFrame);box(g,x-.045,y,z+d-.07,.10,h,.07,materials.windowFrame);
  box(g,x-.018,y+.07,z+.07,.035,h-.14,d-.14,materials.glass,'Okno');
}
function sofa(g:THREE.Group,x:number,z:number,w:number,d:number,m:THREE.Material) {
  box(g,x,z===-1?0:.12,z,w,.42,d,m,'Sofa');
  box(g,x,.48,z,w,.48,.18,m);box(g,x,.12,z,w,.48,.16,m);
  box(g,x,.18,z,w,.38,.12,m);
  for(let i=0;i<2;i++)box(g,x+.12+i*(w-.24)/2,.55,z+.22,.10,.10,.10,new THREE.MeshStandardMaterial({color:0xd0c3ad}));
  box(g,x,.12,z,.18,.55,d,m);box(g,x+w-.18,.12,z,.18,.55,d,m);
}
function bed(g:THREE.Group,x:number,z:number,w:number,d:number,mattress:THREE.Material,blanket:THREE.Material) {
  box(g,x,.18,z,w,.32,d,new THREE.MeshStandardMaterial({color:0x6c513d}),'Łóżko');
  box(g,x+.06,.5,z+.06,w-.12,.2,d-.12,mattress);
  box(g,x+.08,.71,z+.95,w-.16,.06,d*.45,blanket);
  box(g,x+.10,.70,z+.12,w*.36,.12,.42,new THREE.MeshStandardMaterial({color:0xe9e5d9}));
  box(g,x+w*.55,.70,z+.12,w*.36,.12,.42,new THREE.MeshStandardMaterial({color:0xe9e5d9}));
  box(g,x-.04,.12,z-.08,w+.08,.9,.10,new THREE.MeshStandardMaterial({color:0x75583f}));
}
function desk(g:THREE.Group,x:number,z:number,w:number,d:number,m:THREE.Material) {
  box(g,x,.72,z,w,.08,d,m,'Biurko');
  for(const dx of [.08,w-.16])for(const dz of [.08,d-.16])box(g,x+dx,.05,z+dz,.08,.68,.08,m);
}
function shelf(g:THREE.Group,x:number,z:number,w:number,d:number,h:number,m:THREE.Material) {
  box(g,x,.08,z,w,h,d,m,'Regał');
  for(let y=.45;y<h;y+=.42)box(g,x+.04,y,z-.015,w-.08,.035,d+.03,new THREE.MeshStandardMaterial({color:0xd4c0a3}));
  for(let i=0;i<5;i++)box(g,x+.08+i*(w-.18)/5,.5,z+.05,(w-.22)/5,.28,d-.1,new THREE.MeshStandardMaterial({color:[0xb35e32,0x557c5b,0x3c6b8c,0xc49b54,0x8e5e9e][i]}));
}
function makeFloor(g:THREE.Group,r:RoomSpec,materials:ReturnType<typeof makeMaterials>) {
  const m=r.kind==='tile'?materials.tile:r.kind==='stone'?materials.stone:materials.wood;
  const floor=box(g,r.x,-.12,r.z,r.w,.14,r.d,m,r.name);floor.userData.roomId=r.id;floor.name=r.name;
  label(g,r.name.toUpperCase(),r.x+r.w/2,r.z+r.d/2);
}
function addLighting(g:THREE.Group,x:number,z:number,materials:ReturnType<typeof makeMaterials>,deviceKey:string) {
  cylinder(g,x,.02,z,.18,.04,materials.dark);
  cylinder(g,x,.06,z,.09,.16,materials.trim);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.10,16,12),new THREE.MeshStandardMaterial({color:0xffe6a8,emissive:0xffc96a,emissiveIntensity:.3}));
  bulb.position.set(x,.28,z);bulb.userData.deviceKey=deviceKey;bulb.name=deviceKey;g.add(bulb);
}
function buildGroundFloor():THREE.Group {
  const g=new THREE.Group();g.name='Parter';const m=makeMaterials();
  const rooms:RoomSpec[]=[
    {id:'salon',name:'Salon',x:0,z:0,w:4.18,d:4.0,color:0x9a7656,kind:'wood'},
    {id:'pokoj-mlodego',name:'Pokój młodego',x:4.18,z:0,w:4.20,d:4.0,color:0x76513d,kind:'wood'},
    {id:'lazienka',name:'Łazienka',x:0,z:4,w:1.76,d:3.45,color:0xb8a17d,kind:'tile'},
    {id:'kuchnia',name:'Kuchnia',x:1.76,z:4,w:3.30,d:3.45,color:0x9a7656,kind:'wood'},
    {id:'sypialnia',name:'Sypialnia',x:5.06,z:4,w:3.32,d:3.45,color:0x76513d,kind:'wood'},
    {id:'spizarnia',name:'Spiżarnia',x:0,z:7.45,w:2.2,d:2.1,color:0xb8a17d,kind:'tile'},
    {id:'hol',name:'Hol wejściowy',x:2.2,z:7.45,w:2.45,d:2.2,color:0x9a7656,kind:'wood'}
  ];
  rooms.forEach(r=>makeFloor(g,r,m));
  // Zewnętrzny obrys domu w kształcie zgodnym z rzutem Planner 5D.
  wallX(g,0,8.38,0,[[1.0,2.0],[5.38,7.12]],m.exterior,m.trim,m.plaster);
  wallZ(g,0,9.65,0,[[5.0,6.0],[8.0,8.9]],m.exterior,m.trim,m.plaster);
  wallZ(g,0,7.45,8.38,[[4.55,5.8]],m.exterior,m.trim,m.plaster,true);
  // Dolna ściana przybudówki ma okno widoczne na rzucie parteru Planner 5D.
  wallX(g,0,4.65,9.65,[[2.45,3.25]],m.exterior,m.trim,m.plaster,true);
  // Zamknięcie południowej ściany głównej bryły — poprzednio brakowało całego odcinka przy sypialni.
  wallX(g,4.65,8.38,7.45,[[6.55,7.55]],m.exterior,m.trim,m.plaster,true);
  wallZ(g,7.45,9.65,4.65,[[8.0,8.95]],m.exterior,m.trim,m.plaster,true);
  wallX(g,0,4.65,7.45,[[2.45,3.2]],m.plaster,m.trim);
  // Ściany działowe i przejścia.
  wallX(g,0,8.38,4.0,[[1.05,1.9],[4.35,5.15]],m.plaster,m.trim);
  wallZ(g,0,4.0,4.18,[[2.45,3.25]],m.plaster,m.trim);
  wallZ(g,4.0,7.45,1.76,[[5.0,5.8]],m.plaster,m.trim);
  wallZ(g,4.0,7.45,5.06,[[5.1,5.9]],m.plaster,m.trim);
  wallZ(g,7.45,9.65,2.2,[[8.0,8.8]],m.plaster,m.trim);
  // Drzwi: wejściowe w prawej ścianie holu, pozostałe wewnętrzne.
  doorInWallZ(g,4.65,8.0,.95,m);
  doorInWallZ(g,4.18,2.45,.8,m);
  doorInWallZ(g,1.76,5.0,.8,m);
  doorInWallZ(g,5.06,5.1,.8,m);
  doorInWallZ(g,2.2,8.0,.8,m);
  doorZ(g,1.05,4.0,.85,m);
  doorZ(g,4.35,4.0,.8,m);
  doorZ(g,2.45,7.45,.75,m);
  // Okna z ramami i szybami.
  windowX(g,1.05,0,1.0,m);windowX(g,5.45,0,1.6,m);windowX(g,6.55,7.45,1.0,m);windowX(g,2.45,9.65,.8,m);windowZ(g,0,5.0,1.0,m);windowZ(g,0,8.0,.9,m);
  windowZ(g,8.38,4.55,1.25,m,true);
  // Zielone ściany pokoju młodego. Panele są rozdzielone przy drzwiach i oknie.
  const green=m.greenWall;
  box(g,4.252,.05,0,.012,2.55,2.45,green,'Zielona ściana pokoju młodego');
  box(g,4.252,.05,3.25,.012,2.55,.75,green,'Zielona ściana pokoju młodego');
  box(g,8.298,.05,0,.012,2.55,4.0,green,'Zielona ściana pokoju młodego');
  box(g,4.18,.05,3.918,.17,2.55,.012,green,'Zielona ściana pokoju młodego');
  box(g,5.15,.05,3.918,3.23,2.55,.012,green,'Zielona ściana pokoju młodego');
  box(g,4.18,.05,.072,1.27,2.55,.012,green,'Zielona ściana pokoju młodego');
  box(g,7.05,.05,.072,1.33,2.55,.012,green,'Zielona ściana pokoju młodego');
  box(g,5.45,.05,.072,1.6,.87,.012,green,'Zielona ściana pod oknem');
  box(g,5.45,1.87,.072,1.6,.73,.012,green,'Zielona ściana nad oknem');
  const ledCase=new THREE.MeshStandardMaterial({color:0x303638,metalness:.45,roughness:.5});
  const ledGlow=new THREE.MeshStandardMaterial({color:0xe8f7df,emissive:0xc9f5a8,emissiveIntensity:.35});
  box(g,5.45,2.43,.09,1.6,.035,.035,ledCase,'Profil LED nad oknem');
  box(g,5.47,2.45,.11,1.56,.012,.012,ledGlow,'Taśma LED nad oknem');
  // Współrzędne rzutu bazowego opisują wnętrze do x=8.38 m i głównej ściany do z=7.45 m.
  // Planner 5D i potwierdzenie użytkownika określają zewnętrzną bryłę główną jako dokładnie 10 x 10 m;
  // dlatego skalujemy cały rzut (wraz z otworami i przybudówką), a nie tylko same ściany.
  const mainWidthScale = 10 / 8.38;
  const mainDepthScale = 10 / 7.45;
  g.scale.set(mainWidthScale, 1, mainDepthScale);
  g.userData.mainFootprint = { width: 10, depth: 10, annex: true };
  // Wyposażenie dodamy dopiero po zatwierdzeniu geometrii budynku i działki.
  return g;
}
function buildUpperFloor():THREE.Group {
  const g=new THREE.Group();g.name='Piętro';const m=makeMaterials();
  const rooms:RoomSpec[]=[
    {id:'pokoj-gora-lewy',name:'Pokój na piętrze 1',x:0,z:0,w:4.18,d:3.2,color:0xb89c73,kind:'wood'},
    {id:'pokoj-gora-prawy',name:'Pokój na piętrze 2',x:4.18,z:0,w:4.2,d:3.95,color:0xb89c73,kind:'wood'},
    {id:'lazienka-gora',name:'Łazienka na piętrze',x:0,z:3.2,w:1.76,d:3.2,color:0x9d9a8b,kind:'tile'}
  ];
  rooms.forEach(r=>makeFloor(g,r,m));
  wallX(g,0,8.38,0,[[1.0,2.0]],m.exterior,m.trim,m.plaster);
  wallZ(g,0,3.2,0,[],m.exterior,m.trim,m.plaster);wallZ(g,0,3.95,8.38,[],m.exterior,m.trim,m.plaster,true);
  wallX(g,0,4.18,3.2,[[.8,1.55]],m.plaster,m.trim);
  wallX(g,4.18,8.38,3.95,[[5.0,5.8]],m.plaster,m.trim);
  wallZ(g,0,3.95,4.18,[[1.2,2.0]],m.plaster,m.trim);
  wallZ(g,3.2,6.4,1.76,[[4.1,4.8]],m.plaster,m.trim);
  // Piętro jest w remoncie: pokazujemy wyłącznie pustą geometrię pomieszczeń.
  return g;
}
export function buildHouseModel(floor:FloorKey):THREE.Group {
  return floor==='parter'?buildGroundFloor():buildUpperFloor();
}
