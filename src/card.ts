import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

type HassEntity = {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
};

type HomeAssistant = {
  states: Record<string, HassEntity>;
  callService: (domain: string, service: string, data: Record<string, unknown>) => Promise<void>;
};

type CardConfig = {
  title?: string;
  rooms?: string[];
  entities?: string[];
};

@customElement('jarvis-home-dashboard')
export class JarvisHomeDashboard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private selectedRoom = 'Cały dom';

  static styles = css`
    :host{display:block;color:#d9edf5;font-family:Arial,sans-serif}
    .frame{background:radial-gradient(ellipse at 50% 0%,#123044,#07111b 62%,#050b12);border:1px solid #1b5267;padding:18px;overflow:hidden}
    header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1c4658;padding-bottom:13px;gap:12px}
    .brand{font-weight:700;letter-spacing:3px;color:#e5faff;font-size:19px}
    .sub{font-size:9px;letter-spacing:2px;color:#51a9c1;margin-top:4px}
    .online{font-size:10px;letter-spacing:1px;color:#52dfbd}
    nav{display:flex;gap:6px;overflow:auto;padding:14px 0}
    nav button{white-space:nowrap;background:#091722;border:1px solid #1b4355;color:#8eb3c0;padding:8px 12px;cursor:pointer}
    nav button.active{background:#103142;border-color:#39b9d8;color:#b9f1ff}
    .scene{height:250px;display:grid;place-items:center;position:relative;background:linear-gradient(145deg,#0c202c,#07111a);border:1px solid #1b4355}
    .scene:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#1b6478 1px,transparent 1px),linear-gradient(90deg,#1b6478 1px,transparent 1px);background-size:32px 32px;transform:perspective(240px) rotateX(58deg) scale(1.4);transform-origin:center 85%;opacity:.18}
    .sceneText{position:relative;text-align:center;max-width:330px;padding:20px}
    .sceneText b{display:block;color:#8ceaff;letter-spacing:3px;margin-bottom:10px}
    .sceneText span{font-size:11px;line-height:1.6;color:#779eac}
    .section{font-size:11px;letter-spacing:2px;color:#55bad3;margin:18px 0 10px}
    .devices{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
    .device{display:flex;align-items:center;gap:10px;text-align:left;background:#091722;border:1px solid #1b4355;color:#a6cbd6;padding:12px;cursor:pointer;min-width:0}
    .device.on{border-color:#268ba5;background:#0b2633;color:#d0f7ff}
    .lamp{font-size:18px;color:#4b9db4}.name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
    .state{font-size:9px;letter-spacing:1px;color:#6e9aaa}
    .empty{padding:18px;text-align:center;border:1px dashed #214353;color:#779eac;font-size:12px}
    footer{display:flex;justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid #173442;color:#527c8c;font-size:9px;letter-spacing:1px}
    @media(max-width:500px){.frame{padding:12px}.scene{height:210px}.brand{font-size:16px}}
  `;

  private config: CardConfig = {};

  setConfig(config: CardConfig) {
    this.config = config ?? {};
  }

  getCardSize() { return 5; }

  private get lights(): HassEntity[] {
    if (!this.hass) return [];
    const configured = this.config.entities?.length ? new Set(this.config.entities) : null;
    return Object.values(this.hass.states).filter((entity) =>
      entity.entity_id.startsWith('light.') && (!configured || configured.has(entity.entity_id))
    );
  }

  private async toggle(entity: HassEntity) {
    if (!this.hass) return;
    const domain = entity.entity_id.split('.')[0];
    await this.hass.callService(domain, entity.state === 'on' ? 'turn_off' : 'turn_on', {
      entity_id: entity.entity_id,
    });
  }

  render() {
    const rooms = this.config.rooms ?? ['Cały dom','Salon','Kuchnia','Hol','Sypialnia','Pokój młodego','Ogród','Wjazd'];
    return html`
      <section class="frame">
        <header>
          <div><div class="brand">J.A.R.V.I.S.</div><div class="sub">HOME ENVIRONMENT SYSTEM</div></div>
          <div class="online">● HOME ASSISTANT</div>
        </header>
        <nav>
          ${rooms.map((room) => html`<button class=${this.selectedRoom === room ? 'active' : ''} @click=${() => this.selectedRoom = room}>${room}</button>`)}
        </nav>
        <div class="scene">
          <div class="sceneText">
            <b>MODEL PRZESTRZENNY / 3D</b>
            <span>Moduł sceny domu. Geometria zostanie dołączona po odtworzeniu rzeczywistego rzutu i orientacji budynku.</span>
          </div>
        </div>
        <div class="section">URZĄDZENIA I ŚWIATŁA · ${this.lights.length}</div>
        ${this.lights.length ? html`<div class="devices">
          ${this.lights.map((entity) => html`
            <button class="device ${entity.state === 'on' ? 'on' : ''}" @click=${() => this.toggle(entity)}>
              <span class="lamp">◉</span>
              <span class="name">${String(entity.attributes.friendly_name ?? entity.entity_id)}</span>
              <span class="state">${entity.state.toUpperCase()}</span>
            </button>`)}
        </div>` : html`<div class="empty">Brak encji light.* lub Home Assistant nie przekazał jeszcze stanów.</div>`}
        <footer><span>J.A.R.V.I.S. HOME DASHBOARD</span><span>${this.selectedRoom.toUpperCase()}</span></footer>
      </section>
    `;
  }
}

declare global {
  interface Window { customCards?: Array<Record<string, unknown>>; }
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'jarvis-home-dashboard')) {
  window.customCards.push({
    type: 'jarvis-home-dashboard',
    name: 'J.A.R.V.I.S. Home Dashboard',
    description: 'Panel domu w stylu J.A.R.V.I.S. z rzeczywistymi encjami Home Assistant.',
    preview: true,
  });
}
