import { useEffect, useMemo, useState } from 'react';
import { Activity, Home, Lightbulb, LockKeyhole, Power, Radio, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { createHAClient, type HAEntity, type HomeAssistantClient } from './ha';

const rooms = ['Cały dom', 'Salon', 'Kuchnia', 'Hol', 'Sypialnia', 'Pokój młodego', 'Ogród', 'Wjazd'];

export default function App() {
  const [room, setRoom] = useState('Cały dom');
  const [entities, setEntities] = useState<HAEntity[]>([]);
  const [status, setStatus] = useState('offline');
  const [error, setError] = useState('');
  const [client, setClient] = useState<HomeAssistantClient | null>(null);
  const lights = useMemo(() => entities.filter(e => e.entity_id.startsWith('light.')), [entities]);

  async function connect() {
    setError('');
    setStatus('connecting');
    try {
      const ha = createHAClient();
      await ha.connect();
      setClient(ha);
      ha.subscribe(setEntities);
      setStatus('online');
    } catch (e) {
      setStatus('offline');
      setError(e instanceof Error ? e.message : 'Nieznany błąd połączenia.');
    }
  }

  useEffect(() => { return () => client?.disconnect(); }, [client]);

  async function toggle(entity: HAEntity) {
    if (!client) return;
    const domain = entity.entity_id.split('.')[0];
    try { await client.callService(domain, entity.state === 'on' ? 'turn_off' : 'turn_on', entity.entity_id); }
    catch (e) { setError(e instanceof Error ? e.message : 'Nie udało się wykonać polecenia.'); }
  }

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">J</span><div><strong>J.A.R.V.I.S.</strong><small>HOME ENVIRONMENT SYSTEM</small></div></div>
      <div className="connection"><span className={`status-dot ${status}`}/>{status === 'online' ? 'SYSTEM ONLINE' : status === 'connecting' ? 'CONNECTING' : 'DISCONNECTED'}</div>
    </header>
    <section className="intro">
      <div><p className="eyebrow">PERSONAL HOME INTERFACE / 01</p><h1>Centrum <em>dowodzenia</em></h1><p className="sub">Interfejs domu · sterowanie i monitoring</p></div>
      <button className="connect" onClick={connect}><RefreshCw size={15}/>{status === 'online' ? 'POŁĄCZ PONOWNIE' : 'POŁĄCZ Z HOME ASSISTANT'}</button>
    </section>
    {error && <div className="error">{error}</div>}
    <nav className="room-nav">{rooms.map(name => <button key={name} className={room === name ? 'selected' : ''} onClick={() => setRoom(name)}>{name}</button>)}</nav>
    <section className="main-grid">
      <div className="model-panel">
        <div className="panel-heading"><span><Home size={16}/> MODEL PRZESTRZENNY</span><span className="live-tag">3D / SCENE</span></div>
        <div className="model-stage">
          <div className="grid-floor"/><div className="scan-ring ring-one"/><div className="scan-ring ring-two"/>
          <div className="model-placeholder"><Home size={34}/><strong>MODEL DOMU</strong><span>Geometria zostanie zbudowana na podstawie rzutów Planner 5D i zdjęć.</span><small>NO SYNTHETIC FLOORPLAN LOADED</small></div>
          <div className="axis axis-x">X</div><div className="axis axis-y">Y</div>
        </div>
        <div className="model-foot"><span><Activity size={14}/> SCENA REFERENCYJNA</span><span>UKŁAD: {room.toUpperCase()}</span></div>
      </div>
      <aside className="side-panel">
        <div className="panel-heading"><span><Radio size={16}/> SYSTEM STATUS</span><span className="live-tag">LIVE</span></div>
        <div className="metric"><span>Połączenie HA</span><strong>{status === 'online' ? <><Wifi size={15}/> ONLINE</> : <><WifiOff size={15}/> OFFLINE</>}</strong></div>
        <div className="metric"><span>Wykryte encje</span><strong>{entities.length.toString().padStart(3, '0')}</strong></div>
        <div className="metric"><span>Światła</span><strong>{lights.length.toString().padStart(3, '0')}</strong></div>
        <div className="metric"><span>Aktywne światła</span><strong>{lights.filter(e => e.state === 'on').length.toString().padStart(3, '0')}</strong></div>
        <div className="side-note"><LockKeyhole size={15}/><span>Token HA pozostaje lokalny. Nie jest zapisany w repozytorium.</span></div>
      </aside>
    </section>
    <section className="devices">
      <div className="section-heading"><div><p className="eyebrow">HOME ASSISTANT / ENTITIES</p><h2>Urządzenia i światła</h2></div><span>{lights.length} ŚWIATEŁ</span></div>
      {!lights.length ? <div className="empty"><Lightbulb size={22}/><span>{status === 'online' ? 'Brak encji light.* w Home Assistant.' : 'Połącz z Home Assistant, aby pobrać rzeczywiste encje.'}</span></div> :
        <div className="device-grid">{lights.map(entity => <button key={entity.entity_id} className={`device ${entity.state === 'on' ? 'is-on' : ''}`} onClick={() => toggle(entity)}><Lightbulb size={19}/><span>{String(entity.attributes.friendly_name ?? entity.entity_id)}</span><small>{entity.state.toUpperCase()}</small><Power size={15}/></button>)}</div>}
    </section>
    <footer><span>J.A.R.V.I.S. HOME DASHBOARD</span><span>FOUNDATION BUILD 0.1.0</span></footer>
  </main>;
}