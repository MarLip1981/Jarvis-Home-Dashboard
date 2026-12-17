import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

type HAEntity = { entity_id: string; state: string; attributes: Record<string, unknown> };
type HomeAssistant = { states: Record<string, HAEntity>; callService: (domain: string, service: string, data: Record<string, unknown>) => Promise<void> };
type CardConfig = { title?: string; rooms?: string[]; entities?: string[] };

const PLAN_URLS = {
  parter: 'https://raw.githubusercontent.com/MarLip1981/Jarvis/main/home-3d-reference/Screenshot_20261216_195019_Planner%205D.jpg',
  pietro: 'https://raw.githubusercontent.com/MarLip1981/Jarvis/main/home-3d-reference/Screenshot_20261216_195032_Planner%205D.jpg',
};

@customElement('jarvis-home-dashboard')
export class JarvisHomeDashboard extends LitElement {
  @property({attribute:false}) hass?: HomeAssistant;
  @state() private selectedRoom = 'Cały dom';
  @state() private selectedFloor: 'parter' | 'pietro' = 'parter';
  private config: CardConfig = {};
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControls;
  private animationFrame = 0;
  private planMesh?: THREE.Mesh;

  static styles = css`
    :host{display:block;color:#d9edf5;font-family:Arial,sans-serif}
    .frame{background:radial-gradient(ellipse at 50% 0%,#123044,#07111b 62%,#050b12);border:1px solid #1b5267;padding:18px;overflow:hidden}
    header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1c4658;padding-bottom:13px;gap:12px}
    .brand{font-weight:700;letter-spacing:3px;color:#e5faff;font-size:19px}.sub{font-size:9px;letter-spacing:2px;color:#51a9c1;margin-top:4px}.online{font-size:10px;letter-spacing:1px;color:#52dfbd}
    nav{display:flex;gap:6px;overflow:auto;padding:14px 0}nav button,.floor button{white-space:nowrap;background:#091722;border:1px solid #1b4355;color:#8eb3c0;padding:8px 12px;cursor:pointer}nav button.active,.floor button.active{background:#103142;border-color:#39b9d8;color:#b9f1ff}
    .scene{height:360px;position:relative;background:radial-gradient(ellipse at 50% 35%,#102b39,#07111a 72%);border:1px solid #1b4355;overflow:hidden}
    canvas{display:block;width:100%;height:100%;touch-action:none}
    .sceneHud{position:absolute;top:10px;left:12px;right:12px;display:flex;justify-content:space-between;pointer-events:none;gap:8px}
    .tag{font-size:9px;letter-spacing:1.5px;color:#7edff2;background:#071722d9;border:1px solid #1b5267;padding:7px 9px}
    .floor{position:absolute;right:10px;bottom:10px;display:flex;gap:5px}
    .floor button{font-size:10px;padding:7px 10px}
    .hint{position:absolute;left:12px;bottom:12px;color:#7299a8;font-size:9px;letter-spacing:.5px;pointer-events:none}
    .section{font-size:11px;letter-spacing:2px;color:#55bad3;margin:18px 0 10px}.devices{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
    .device{display:flex;align-items:center;gap:10px;text-align:left;background:#091722;border:1px solid #1b4355;color:#a6cbd6;padding:12px;cursor:pointer;min-width:0}.device.on{border-color:#268ba5;background:#0b2633;color:#d0f7ff}
    .lamp{font-size:18px;color:#4b9db4}.name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.state{font-size:9px;letter-spacing:1px;color:#6e9aaa}
    .empty{padding:18px;text-align:center;border:1px dashed #214353;color:#779eac;font-size:12px}footer{display:flex;justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid #173442;color:#527c8c;font-size:9px;letter-spacing:1px}
    @media(max-width:500px){.frame{padding:12px}.scene{height:320px}.brand{font-size:16px}.hint{max-width:60%;line-height:1.4}}
  `;

  setConfig(config: CardConfig) { this.config = config ?? {}; }
  getCardSize() { return 7; }

  firstUpdated() { this.initScene(); }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this.animationFrame);
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  private initScene() {
    const canvas = this.renderRoot.querySelector('canvas');
    if (!canvas || this.renderer) return;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07131d');
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
    this.camera.position.set(12, 15, 19);
    this.renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(0, 0, 0);
    const grid = new THREE.GridHelper(34, 34, 0x1d7187, 0x174354);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.36;
    this.scene.add(grid);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.8));
    const key = new THREE.DirectionalLight(0x9deaff, 2.2);
    key.position.set(8, 15, 10);
    this.scene.add(key);
    this.loadPlan();
    const resize = () => {
      if (!this.renderer || !this.camera) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.renderer.setSize(rect.width, rect.height, false);
      this.camera.aspect = rect.width / rect.height;
      this.camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(canvas);
    resize();
    const draw = () => {
      this.animationFrame = requestAnimationFrame(draw);
      this.controls?.update();
      this.renderer?.render(this.scene!, this.camera!);
    };
    draw();
  }

  private loadPlan() {
    if (!this.scene) return;
    const url = PLAN_URLS[this.selectedFloor];
    new THREE.TextureLoader().load(url, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const image = texture.image as HTMLImageElement;
      const aspect = image.width / image.height;
      const height = 15.8;
      const geometry = new THREE.PlaneGeometry(height * aspect, height);
      const material = new THREE.MeshBasicMaterial({map:texture, side:THREE.DoubleSide});
      const next = new THREE.Mesh(geometry, material);
      next.rotation.x = -Math.PI / 2;
      next.position.y = 0.035;
      if (this.planMesh) {
        this.scene!.remove(this.planMesh);
        this.planMesh.geometry.dispose();
        (this.planMesh.material as THREE.Material).dispose();
      }
      this.planMesh = next;
      this.scene!.add(next);
      this.controls?.target.set(0, 0, 0);
    }, undefined, () => {
      console.warn('J.A.R.V.I.S.: nie udało się pobrać rzutu Planner 5D.');
    });
  }

  private changeFloor(floor: 'parter' | 'pietro') {
    if (this.selectedFloor === floor) return;
    this.selectedFloor = floor;
    this.loadPlan();
  }

  private get lights(): HAEntity[] {
    if (!this.hass) return [];
    const selected = this.config.entities?.length ? new Set(this.config.entities) : null;
    return Object.values(this.hass.states).filter(e => e.entity_id.startsWith('light.') && (!selected || selected.has(e.entity_id)));
  }
  private async toggle(entity: HAEntity) {
    if (!this.hass) return;
    await this.hass.callService('light', entity.state === 'on' ? 'turn_off' : 'turn_on', {entity_id:entity.entity_id});
  }
  render() {
    const rooms = this.config.rooms ?? ['Cały dom','Salon','Kuchnia','Hol','Sypialnia','Pokój młodego','Ogród','Wjazd'];
    return html`<section class="frame">
      <header><div><div class="brand">J.A.R.V.I.S.</div><div class="sub">HOME ENVIRONMENT SYSTEM</div></div><div class="online">● HOME ASSISTANT</div></header>
      <nav>${rooms.map(room => html`<button class=${this.selectedRoom===room?'active':''} @click=${()=>this.selectedRoom=room}>${room}</button>`)}</nav>
      <div class="scene">
        <canvas aria-label="Trójwymiarowy podgląd rzutu domu"></canvas>
        <div class="sceneHud"><span class="tag">PLAN REFERENCE / 3D VIEW</span><span class="tag">ORBIT · ZOOM · PAN</span></div>
        <div class="hint">Podgląd rzutu na płaszczyźnie 3D — bez dorabiania fikcyjnych ścian.</div>
        <div class="floor"><button class=${this.selectedFloor==='parter'?'active':''} @click=${()=>this.changeFloor('parter')}>PARTER</button><button class=${this.selectedFloor==='pietro'?'active':''} @click=${()=>this.changeFloor('pietro')}>PIĘTRO</button></div>
      </div>
      <div class="section">URZĄDZENIA I ŚWIATŁA · ${this.lights.length}</div>
      ${this.lights.length ? html`<div class="devices">${this.lights.map(e=>html`<button class="device ${e.state==='on'?'on':''}" @click=${()=>this.toggle(e)}><span class="lamp">◉</span><span class="name">${String(e.attributes.friendly_name??e.entity_id)}</span><span class="state">${e.state.toUpperCase()}</span></button>`)}</div>` : html`<div class="empty">Brak encji light.* lub Home Assistant nie przekazał jeszcze stanów.</div>`}
      <footer><span>J.A.R.V.I.S. HOME DASHBOARD</span><span>${this.selectedRoom.toUpperCase()} · ${this.selectedFloor.toUpperCase()}</span></footer>
    </section>`;
  }
}
declare global { interface Window { customCards?: Array<Record<string, unknown>>; } }
window.customCards = window.customCards || [];
if (!window.customCards.some(card=>card.type==='jarvis-home-dashboard')) window.customCards.push({type:'jarvis-home-dashboard',name:'J.A.R.V.I.S. Home Dashboard',description:'Panel domu w stylu J.A.R.V.I.S. z podglądem rzutu 3D i encjami Home Assistant.',preview:true});
