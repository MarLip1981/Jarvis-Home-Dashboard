import * as THREE from 'three';

type FloorKey = 'parter' | 'pietro';
type RoomSpec = { id:string; name:string; x:number; z:number; w:number; d:number; color:number };

const WALL_H = 2.65, WALL_T = 0.13;
const mat = (color:number, roughness=0.82) => new THREE.MeshStandardMaterial({color, roughness});
const wallMat = mat(0xe4e9e8), outerMat = mat(0x9b624b), trimMat = mat(0x55cde4,0.42);
const floorMats = [mat(0x9a7656),mat(0x76513d),mat(0xb8a17d),mat(0x777b7b)];

function box(g:THREE.Group, x:number,y:number,z:number,w:number,h:number,d:number, material:THREE.Material, name='') {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x+w/2,y+h/2,z+d/2);
  mesh.castShadow=true; mesh.receiveShadow=true; mesh.name=name; g.add(mesh); return mesh;
}
function wallX(g:THREE.Group,x1:number,x2:number,z:number, openings:Array<[number,number]> = [], outer=false) {
  const material=outer?outerMat:wallMat; const spans:Array<[number,number]>=[];
  let cursor=x1;
  for(const [a,b] of openings.sort((p,q)=>p[0]-q[0])) { if(a>cursor) spans.push([cursor,a]); cursor=Math.max(cursor,b); }
  if(cursor<x2) spans.push([cursor,x2]);
  for(const [a,b] of spans) box(g,(a+b)/2-WALL_T/2,0,z-WALL_T/2,b-a,WALL_H,WALL_T,material);
  for(const [a,b] of openings) {
    const mid=(a+b)/2, width=b-a;
    box(g,mid-width/2,0,z-WALL_T/2,width,0.10,WALL_T,trimMat);
    box(g,mid-width/2,WALL_H-0.10,z-WALL_T/2,width,0.10,WALL_T,trimMat);
  }
}
function wallZ(g:THREE.Group,z1:number,z2:number,x:number, openings:Array<[number,number]> = [], outer=false) {
  const material=outer?outerMat:wallMat; const spans:Array<[number,number]>=[];
  let cursor=z1;
  for(const [a,b] of openings.sort((p,q)=>p[0]-q[0])) { if(a>cursor) spans.push([cursor,a]); cursor=Math.max(cursor,b); }
  if(cursor<z2) spans.push([cursor,z2]);
  for(const [a,b] of spans) box(g,x-WALL_T/2,0,(a+b)/2-WALL_T/2,WALL_T,WALL_H,b-a,material);
  for(const [a,b] of openings) {
    const mid=(a+b)/2,width=b-a;
    box(g,x-WALL_T/2,0,mid-width/2,WALL_T,0.10,width,trimMat);
    box(g,x-WALL_T/2,WALL_H-0.10,mid-width/2,WALL_T,0.10,width,trimMat);
  }
}
function furniture(g:THREE.Group, x:number,z:number,w:number,d:number,color:number,h=0.55) {
  box(g,x,0.12,z,w,h,d,mat(color));
  box(g,x+0.08,h+0.12,z+0.08,Math.max(.12,w-.16),.05,Math.max(.12,d-.16),mat(0xd0c2a8));
}
function label(g:THREE.Group,text:string,x:number,z:number) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const c=canvas.getContext('2d')!; c.clearRect(0,0,512,128); c.font='bold 42px Arial'; c.textAlign='center'; c.fillStyle='#b9f5ff'; c.shadowColor='#06394b'; c.shadowBlur=10; c.fillText(text.toUpperCase(),256,78);
  const texture=new THREE.CanvasTexture(canvas); const m=new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),m); plane.rotation.x=-Math.PI/2; plane.position.set(x,.04,z); g.add(plane);
}

function buildGroundFloor():THREE.Group {
  const g=new THREE.Group(); g.name='Parter';
  const rooms:RoomSpec[]=[
    {id:'salon',name:'Salon',x:0,z:0,w:4.15,d:4.0,color:0x9a7656},
    {id:'pokoj-mlodego',name:'Pokój młodego',x:4.15,z:0,w:4.2,d:4.0,color:0x76513d},
    {id:'lazienka',name:'Łazienka',x:0,z:4,w:2.05,d:3.0,color:0xb8a17d},
    {id:'kuchnia',name:'Kuchnia',x:2.05,z:4,w:3.35,d:3.0,color:0x9a7656},
    {id:'sypialnia',name:'Sypialnia',x:5.4,z:4,w:2.95,d:3.0,color:0x76513d},
    {id:'spizarnia',name:'Spiżarnia',x:0,z:7,w:2.05,d:2.15,color:0xb8a17d},
    {id:'hol',name:'Hol wejściowy',x:2.05,z:7,w:3.35,d:2.15,color:0x9a7656}
  ];
  for(const r of rooms) {
    const floor=box(g,r.x,-.12,r.z,r.w,.14,r.d,mat(r.color)); floor.userData.roomId=r.id; floor.name=r.name;
    label(g,r.name,r.x+r.w/2,r.z+r.d/2);
  }
  // Exterior shell, with entry on the right-hand wall.
  wallX(g,0,8.35,0,[[1.0,2.0]],true);
  wallX(g,0,5.4,9.15,[[2.7,3.55]],true);
  wallZ(g,0,9.15,0,[[5.0,6.0]],true);
  wallZ(g,0,4,8.35,[],true);
  wallZ(g,4,7,8.35,[[4.8,5.8]],true);
  wallZ(g,7,9.15,5.4,[],true);
  // Main internal partitions and door openings.
  wallX(g,0,8.35,4,[[1.2,2.0],[4.4,5.2]],false);
  wallX(g,0,5.4,7,[[2.3,3.1]],false);
  wallZ(g,0,4,4.15,[[2.4,3.25]],false);
  wallZ(g,4,9.15,2.05,[[5.0,5.8]],false);
  wallZ(g,4,7,5.4,[[4.7,5.5]],false);
  // Windows as cyan low-profile frames on exterior walls.
  for(const [x,z,w] of [[1.0,0,1.0],[5.3,0,1.2],[1.0,9.15,1.0],[6.1,4,1.0]] as number[][]) {
    box(g,x,.95,z-.04,w,.85,.08,trimMat);
    box(g,x+.06,1.02,z-.01,w-.12,.7,.025,mat(0x75b9cb,.25));
  }
  // Interior furnishing blockouts based on Planner 5D room placement.
  furniture(g,.35,.55,1.25,2.9,0xc49b67,.5); // living room sofa / media
  furniture(g,2.05,1.15,1.35,.8,0x44352b,.65);
  furniture(g,4.45,.35,1.1,2.0,0x286b70,.62); // son bed
  furniture(g,6.9,.45,1.05,.55,0xb08a55,.9);
  furniture(g,4.55,2.6,2.2,.9,0x8c633d,.8); // LEGO table
  furniture(g,2.35,4.25,2.7,.55,0x9c7048,.9); // kitchen run
  furniture(g,2.35,6.0,1.4,.55,0xb58a5b,.85);
  furniture(g,5.7,4.35,2.2,2.25,0x9b927f,.45); // bed
  furniture(g,.15,4.3,.55,2.35,0xe5e5e0,.7); // bath
  // Terrace upper-left in the agreed site orientation; exterior driveway along hall/pantry side.
  const terrace=box(g,-3,-.13,-1.2,2.7,.16,2.0,mat(0x806044)); terrace.name='Taras';
  for(let i=0;i<4;i++) box(g,-3+i*.82,0.04,-1.2,.06,2.2,.06,trimMat);
  const drive=box(g,9.15,-.14,3.0,2.25,.16,6.6,mat(0x777a78)); drive.name='Podjazd';
  // Sliding gate is opposite the entrance and parallel to the house's right-hand wall.
  const gate=box(g,10.32,.08,4.35,.10,1.65,1.85,mat(0x454b4d),'Brama przesuwna');
  gate.userData.kind='gate';
  box(g,10.25,.08,4.25,.18,1.8,.12,mat(0x555b5d),'Słupek bramy');
  box(g,10.25,.08,6.18,.18,1.8,.12,mat(0x555b5d),'Słupek bramy');
  const garden=box(g,-1.8,-.16,2.2,1.55,.18,4.7,mat(0x365a3e)); garden.name='Ogród';
  return g;
}

function buildUpperFloor():THREE.Group {
  const g=new THREE.Group(); g.name='Piętro';
  const rooms:RoomSpec[]=[
    {id:'pokoj-gora-lewy',name:'Pokój piętro',x:0,z:0,w:4.18,d:3.2,color:0xb89c73},
    {id:'pokoj-gora-prawy',name:'Pokój piętro',x:4.18,z:0,w:4.2,d:3.95,color:0xb89c73},
    {id:'lazienka-gora',name:'Łazienka',x:0,z:3.2,w:1.76,d:3.2,color:0x9d9a8b}
  ];
  for(const r of rooms) { const f=box(g,r.x,-.12,r.z,r.w,.14,r.d,mat(r.color)); f.name=r.name; label(g,r.name,r.x+r.w/2,r.z+r.d/2); }
  // Upstairs walls match the current unfinished floor plan; no future room conversion.
  wallX(g,0,8.38,0,[[1.0,2.0]],true);
  wallZ(g,0,3.2,0,[],true); wallZ(g,0,3.95,8.38,[],true);
  wallX(g,0,4.18,3.2,[[.8,1.55]],false);
  wallX(g,4.18,8.38,3.95,[[5.0,5.8]],false);
  wallZ(g,0,3.95,4.18,[[1.2,2.0]],false);
  wallZ(g,3.2,6.4,1.76,[[4.1,4.8]],false);
  furniture(g,.5,1.0,1.5,1.0,0x9a7956,.55);
  furniture(g,4.8,.8,2.0,1.0,0x9a7956,.55);
  return g;
}

export function buildHouseModel(floor:FloorKey):THREE.Group {
  return floor==='parter' ? buildGroundFloor() : buildUpperFloor();
}
