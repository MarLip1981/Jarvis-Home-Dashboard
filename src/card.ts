import { LitElement, css, html } from 'lit';
import { property, state } from 'lit/decorators.js';
import type * as THREE from 'three';
import type { OrbitControls as OrbitControlsType } from 'three/examples/jsm/controls/OrbitControls.js';

type HAEntity = { entity_id: string; state: string; attributes: Record<string, unknown> };
type HomeAssistant = { states: Record<string, HAEntity>; callService: (domain: string, service: string, data: Record<string, unknown>) => Promise<void> };
type CardConfig = { title?: string; rooms?: string[]; entities?: string[]; room_entities?: Record<string, string[]>; device_objects?: Record<string,string> };
const DEFAULT_DEVICE_ENTITIES: Record<string,string> = {
  'boy-bedside':'light.mlody_lampka_nocna',
  'yard-main':'light.podworko_oswietlenie_zewnetrzne_oswietlenie'
};
const DEVICE_ROOMS: Record<string,string> = {
  'boy-bedside':'pokoj-mlodego',
  'bedroom-lamp':'sypialnia',
  'living-room-lamp':'salon'
};
type FloorKey = 'parter' | 'pietro';

const ROOM_NAMES: Record<string,string> = {
  salon:'Salon', 'pokoj-mlodego':'Pokój młodego', lazienka:'Łazienka',
  kuchnia:'Kuchnia', sypialnia:'Sypialnia', spizarnia:'Spiżarnia',
  hol:'Hol wejściowy', 'pokoj-gora-lewy':'Pokój na piętrze 1',
  'pokoj-gora-prawy':'Pokój na piętrze 2', 'lazienka-gora':'Łazienka na piętrze'
};

export class JarvisHomeDashboard extends LitElement {
  @property({attribute:false}) hass?: HomeAssistant;
  @state() private selectedRoom = 'Cały dom';
  @state() private selectedFloor: FloorKey = 'parter';
  @state() private sceneError = '';
  @state() private serviceError = '';
  @state() private displayMode: 'phone-portrait' | 'phone-landscape' | 'large-screen' = 'phone-portrait';
  private displayQueryHandler = () => this.updateDisplayMode();
  private layoutObserver?: ResizeObserver;
  private config: CardConfig = {};
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControlsType;
  private animationFrame = 0;
  private houseGroup?: THREE.Group;
  private resizeObserver?: ResizeObserver;
  private raycaster?: THREE.Raycaster;
  private three?: typeof import('three');
  private buildHouseModel?: (floor: FloorKey) => THREE.Group;
  private sceneInitStarted = false;
  private pointerStart?: {x:number;y:number};

  static styles = css`
    :host{display:block;color:var(--primary-text-color);font-family:var(--paper-font-body1_-_font-family,Arial,sans-serif)}
    .wrap{background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);overflow:hidden}
    .content{display:flex;flex-direction:column;min-width:0}
    .toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid var(--divider-color)}
    .floors{display:flex;gap:6px}
    button{font:inherit;cursor:pointer}
    .floors button,.room-list button{border:1px solid var(--divider-color);border-radius:8px;background:var(--secondary-background-color);color:var(--primary-text-color);padding:8px 12px}
    button.active{border-color:var(--primary-color);background:var(--primary-color);color:var(--text-primary-color,#fff)}
    .stage{height:clamp(280px,52vw,620px);position:relative;background:#d9dedb;overflow:hidden;min-width:0;min-height:0}
    canvas{display:block;width:100%;height:100%;touch-action:none;outline:none}
    .stage-error{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;background:var(--card-background-color);color:var(--error-color)}
    .help{position:absolute;left:12px;bottom:10px;padding:6px 9px;border-radius:6px;background:#ffffffd9;color:#34434a;font-size:11px;pointer-events:none}
    .room-list{display:flex;gap:6px;padding:10px 12px;overflow-x:auto;border-top:1px solid var(--divider-color)}
    .room-list button{white-space:nowrap;font-size:12px}
    .devices{padding:12px;border-top:1px solid var(--divider-color)}
    .devices-title{font-size:13px;font-weight:600;margin:0 0 9px}
    .device-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:7px}
    .device{display:flex;align-items:center;gap:9px;text-align:left;min-width:0;padding:10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--secondary-background-color);color:var(--primary-text-color)}
    .device.on{border-color:var(--success-color,#4caf50)}
    .device-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
    .device-state{font-size:10px;text-transform:uppercase;opacity:.7}
    .notice{padding:12px;color:var(--secondary-text-color);font-size:12px}
    .error{padding:8px 12px;color:var(--error-color);font-size:12px}
    .wrap{container-type:inline-size;container-name:dashboard}
    @container dashboard (max-width: 599px){
      .toolbar{padding:9px;gap:7px;flex-wrap:wrap}
      .stage{height:auto;aspect-ratio:1.12;min-height:260px;max-height:460px}
      .room-list{padding:8px}
      .device-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      .device{padding:8px;gap:6px}
      .help{font-size:10px;max-width:88%}
    }
    @container dashboard (min-width: 600px){
      .content{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(230px,1fr);align-items:stretch}
      .stage{height:auto;aspect-ratio:1.5;min-height:360px;max-height:720px}
      .room-list{grid-column:1/-1;grid-row:2}
      .devices{grid-column:2;grid-row:1;overflow:auto;max-height:min(72vh,720px)}
      .device-grid{grid-template-columns:1fr}
    }
    @container dashboard (min-width: 1000px){
      .content{grid-template-columns:minmax(0,2.2fr) minmax(280px,1fr)}
      .stage{aspect-ratio:1.65;min-height:480px}
      .device-grid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}
    }
    @container dashboard (max-width: 380px){.device-grid{grid-template-columns:1fr}}
  `;

  setConfig(config: CardConfig) { this.config = config ?? {}; }
  getCardSize() { return 8; }

  firstUpdated() {
    this.updateDisplayMode();
    this.layoutObserver = new ResizeObserver(() => this.updateDisplayMode());
    this.layoutObserver.observe(this);
    window.addEventListener('resize', this.displayQueryHandler, {passive:true});
    window.addEventListener('orientationchange', this.displayQueryHandler, {passive:true});
    this.initScene();
  }

  private updateDisplayMode() {
    const rect = this.getBoundingClientRect();
    const width = rect.width || this.clientWidth || window.innerWidth || document.documentElement.clientWidth;
    // The card's own container width is the source of truth; orientation is not.
    const next = width >= 600 ? 'large-screen' : 'phone-portrait';
    if (next !== this.displayMode) this.displayMode = next;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver?.disconnect();
    this.layoutObserver?.disconnect();
    window.removeEventListener('resize', this.displayQueryHandler);
    window.removeEventListener('orientationchange', this.displayQueryHandler);
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  private async initScene() {
    if (this.sceneInitStarted) return;
    const canvas = this.renderRoot.querySelector('canvas');
    if (!canvas) return;
    this.sceneInitStarted = true;
    try {
      // Load WebGL dependencies only after the custom element has registered.
      // A failure in Three.js must not prevent Home Assistant from recognizing the card.
      const [THREE, controlsModule, houseModule] = await Promise.all([
        import('three'),
        import('three/examples/jsm/controls/OrbitControls.js'),
        import('./house3d'),
      ]);
      this.three = THREE;
      this.raycaster = new THREE.Raycaster();
      this.buildHouseModel = houseModule.buildHouseModel;
      const { OrbitControls } = controlsModule;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#d9dedb');
      this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
      this.camera.position.set(20, 21, 24);
      this.renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.controls = new OrbitControls(this.camera, canvas);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 7;
      this.controls.maxDistance = 45;
      this.controls.maxPolarAngle = Math.PI * 0.49;
      this.controls.target.set(6.25, 0, 6.25);
      this.scene.add(new THREE.HemisphereLight(0xffffff,0x77736a,2.1));
      const sun = new THREE.DirectionalLight(0xffffff,2.2);
      sun.position.set(-7,14,9);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048,2048);
      this.scene.add(sun);
      this.loadPlan();
      this.resizeObserver = new ResizeObserver(() => this.resizeScene(canvas));
      this.resizeObserver.observe(canvas);
      this.resizeScene(canvas);
      canvas.addEventListener('pointerdown',this.onPointerDown);
      canvas.addEventListener('pointerup',this.onPointerUp);
      const draw = () => {
        this.animationFrame = requestAnimationFrame(draw);
        this.controls?.update();
        if(this.scene && this.camera) this.renderer?.render(this.scene,this.camera);
      };
      draw();
    } catch (error) {
      this.sceneError = error instanceof Error ? error.message : 'Nie udało się uruchomić renderera 3D.';
      this.requestUpdate();
    }
  }

  private resizeScene(canvas: HTMLCanvasElement) {
    if (!this.renderer || !this.camera) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.renderer.setSize(rect.width,rect.height,false);
    this.camera.aspect = rect.width/rect.height;
    // Keep the entire plot visible in a narrow portrait card without shrinking desktop unnecessarily.
    this.camera.fov = this.camera.aspect < 1.0 ? 44 : this.camera.aspect < 1.25 ? 41 : 38;
    this.camera.updateProjectionMatrix();
  }

  private onPointerDown = (event: PointerEvent) => { this.pointerStart={x:event.clientX,y:event.clientY}; };
  private onPointerUp = (event: PointerEvent) => {
    if(!this.pointerStart || !this.camera || !this.houseGroup || !this.raycaster || !this.three) return;
    const dx=event.clientX-this.pointerStart.x, dy=event.clientY-this.pointerStart.y;
    this.pointerStart=undefined;
    if(Math.hypot(dx,dy)>6) return;
    const canvas=event.currentTarget as HTMLCanvasElement;
    const rect=canvas.getBoundingClientRect();
    const pointer=new this.three.Vector2(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
    this.raycaster.setFromCamera(pointer,this.camera);
    const hits=this.raycaster.intersectObjects(this.houseGroup.children,true);
    const deviceHit=hits.find(hit=>Boolean(hit.object.userData.deviceKey));
    if(deviceHit){
      const key=String(deviceHit.object.userData.deviceKey);
      const entityId=this.config.device_objects?.[key]??DEFAULT_DEVICE_ENTITIES[key];
      const entity=entityId?this.hass?.states[entityId]:undefined;
      if(entity){void this.toggle(entity);return;}
    }
    const floors:THREE.Object3D[]=[];
    this.houseGroup.traverse(o=>{if(o.userData.roomId)floors.push(o);});
    const hit=this.raycaster.intersectObjects(floors,false)[0];
    if(hit?.object.userData.roomId){
      this.selectedRoom=ROOM_NAMES[String(hit.object.userData.roomId)]??'Cały dom';
      this.highlightSelectedRoom();
      this.requestUpdate();
    }
  };

  private highlightSelectedRoom() {
    if(!this.houseGroup) return;
    this.houseGroup.traverse(o=>{
      const Mesh = this.three?.Mesh;
      if(!Mesh || !(o instanceof Mesh) || !o.userData.roomId) return;
      const selected=ROOM_NAMES[String(o.userData.roomId)]===this.selectedRoom;
      const material=o.material as THREE.MeshStandardMaterial;
      material.emissive?.set(selected?0x4c766d:0x000000);
      material.emissiveIntensity=selected?0.24:0;
    });
  }

  private loadPlan() {
    if (!this.scene || !this.buildHouseModel || !this.three) return;
    if (this.houseGroup) {
      this.scene.remove(this.houseGroup);
      this.houseGroup.traverse(object => {
        const Mesh = this.three!.Mesh;
        if (object instanceof Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material=>material.dispose());
        }
      });
    }
    this.houseGroup = this.buildHouseModel(this.selectedFloor);
    this.scene.add(this.houseGroup);
    this.selectedRoom='Cały dom';
    this.highlightSelectedRoom();
    if(this.controls && this.camera){
      if(this.selectedFloor==='parter'){
        // Parter: główna bryła 10 x 10 m, przybudówka wejściowa wysunięta poza jej obrys.
        this.controls.target.set(5,0,6.3);
        this.camera.position.set(19,18,22);
      } else {
        this.controls.target.set(5,0,3.2);
        this.camera.position.set(17,15,19);
      }
      this.controls.update();
    }
  }

  private changeFloor(floor: FloorKey) {
    if (this.selectedFloor === floor) return;
    this.selectedFloor = floor;
    this.loadPlan();
  }

  private get lights(): HAEntity[] {
    if (!this.hass) return [];
    const selected = this.config.entities?.length ? new Set(this.config.entities) : null;
    let list=Object.values(this.hass.states).filter(e=>e.entity_id.startsWith('light.')&&(!selected||selected.has(e.entity_id)));
    if(this.selectedRoom!=='Cały dom'){
      const roomId=Object.entries(ROOM_NAMES).find(([,name])=>name===this.selectedRoom)?.[0];
      const assignedDevices={...DEFAULT_DEVICE_ENTITIES,...this.config.device_objects};
      const defaultMapped=Object.entries(assignedDevices)
        .filter(([key])=>DEVICE_ROOMS[key]===roomId)
        .map(([,entityId])=>entityId);
      const mapped=(roomId?this.config.room_entities?.[roomId]:undefined)
        ?? this.config.room_entities?.[this.selectedRoom]
        ?? defaultMapped;
      // Never leak devices from other rooms when a room has no explicit mapping.
      if(!mapped.length) return [];
      list=list.filter(e=>mapped.includes(e.entity_id));
    }
    return list;
  }

  private async toggle(entity: HAEntity) {
    if (!this.hass) return;
    this.serviceError='';
    try { await this.hass.callService('light',entity.state==='on'?'turn_off':'turn_on',{entity_id:entity.entity_id}); }
    catch(error){this.serviceError=error instanceof Error?error.message:'Nie udało się wykonać usługi Home Assistant.';}
  }

  render() {
    const rooms = this.config.rooms ?? (this.selectedFloor==='parter' ? ['Cały dom','Salon','Pokój młodego','Kuchnia','Łazienka','Sypialnia','Spiżarnia','Hol wejściowy'] : ['Cały dom','Pokój na piętrze 1','Pokój na piętrze 2','Łazienka na piętrze']);
    return html`<section class="wrap ${this.displayMode}" data-display-mode=${this.displayMode}>
      <div class="toolbar">
        <strong>${this.config.title??'Dom'}</strong>
        <div class="floors">
          <button class=${this.selectedFloor==='parter'?'active':''} @click=${()=>this.changeFloor('parter')}>Parter</button>
          <button class=${this.selectedFloor==='pietro'?'active':''} @click=${()=>this.changeFloor('pietro')}>Piętro</button>
        </div>
      </div>
      <div class="content">
      <div class="stage">
        <canvas aria-label="Interaktywny model 3D domu"></canvas>
        ${this.sceneError?html`<div class="stage-error">Nie można uruchomić widoku 3D: ${this.sceneError}</div>`:''}
        <div class="help">Przeciągnij, aby obrócić · szczypanie lub kółko, aby przybliżyć · dotknij pomieszczenia, aby je wybrać</div>
      </div>
      <div class="room-list">${rooms.map(room=>html`<button class=${this.selectedRoom===room?'active':''} @click=${()=>{this.selectedRoom=room;this.highlightSelectedRoom();}}>${room}</button>`)}</div>
      <div class="devices">
        <div class="devices-title">${this.selectedRoom==='Cały dom'?'Światła w domu':'Światła · '+this.selectedRoom}</div>
        ${this.serviceError?html`<div class="error">${this.serviceError}</div>`:''}
        ${this.lights.length?html`<div class="device-grid">${this.lights.map(e=>html`<button class="device ${e.state==='on'?'on':''}" @click=${()=>this.toggle(e)}><span>${e.state==='on'?'●':'○'}</span><span class="device-name">${String(e.attributes.friendly_name??e.entity_id)}</span><span class="device-state">${e.state}</span></button>`)}</div>`:html`<div class="notice">${!this.hass?'Oczekiwanie na dane Home Assistant.':this.selectedRoom!=='Cały dom'?'Brak przypisanych świateł dla tego pomieszczenia.':'Brak encji light.* dla wybranego widoku.'}</div>`}
      </div>
      </div>
    </section>`;
  }
}
declare global { interface Window { customCards?: Array<Record<string, unknown>>; } }
window.customCards = window.customCards || [];
if (!customElements.get('jarvis-home-dashboard')) customElements.define('jarvis-home-dashboard', JarvisHomeDashboard);
if (!window.customCards.some(card=>card.type==='jarvis-home-dashboard')) window.customCards.push({type:'jarvis-home-dashboard',name:'Dom 3D',description:'Interaktywny model domu i sterowanie światłami Home Assistant.',preview:true});
