export type HAEntity = {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
};

type HAConfig = { url: string; token: string };

export class HomeAssistantClient {
  private socket?: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (value: any) => void; reject: (reason: Error) => void }>();
  private listeners = new Set<(entities: HAEntity[]) => void>();
  entities: HAEntity[] = [];

  constructor(private config: HAConfig) {}

  async connect() {
    const base = this.config.url.replace(/\/$/, '').replace(/^http/, 'ws');
    this.socket = new WebSocket(base + '/api/websocket');
    await new Promise<void>((resolve, reject) => {
      const ws = this.socket!;
      ws.onmessage = event => {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: this.config.token }));
        else if (msg.type === 'auth_ok') resolve();
        else if (msg.type === 'auth_invalid') reject(new Error('Home Assistant odrzucił token.'));
        else if (msg.type === 'result' && msg.id) {
          const task = this.pending.get(msg.id);
          if (task) {
            this.pending.delete(msg.id);
            msg.success ? task.resolve(msg.result) : task.reject(new Error(msg.error?.message ?? 'Błąd Home Assistant'));
          }
        } else if (msg.type === 'event' && msg.event?.event_type === 'state_changed') {
          const changed = msg.event.data?.new_state as HAEntity | null;
          if (changed) {
            this.entities = [...this.entities.filter(item => item.entity_id !== changed.entity_id), changed];
            this.emit();
          }
        }
      };
      ws.onerror = () => reject(new Error('Nie można połączyć się z Home Assistant.'));
      ws.onclose = () => this.pending.forEach(task => task.reject(new Error('Połączenie HA zostało zamknięte.')));
    });
    await this.command('subscribe_events', { event_type: 'state_changed' });
    this.entities = await this.command('get_states');
    this.emit();
  }

  private command<T = any>(type: string, extra: Record<string, unknown> = {}): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return reject(new Error('Brak połączenia z HA.'));
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, type, ...extra }));
    });
  }

  private emit() { this.listeners.forEach(listener => listener(this.entities)); }
  subscribe(listener: (entities: HAEntity[]) => void) {
    this.listeners.add(listener);
    listener(this.entities);
    return () => this.listeners.delete(listener);
  }
  callService(domain: string, service: string, entityId: string) {
    return this.command('call_service', { domain, service, service_data: { entity_id: entityId } });
  }
  disconnect() { this.socket?.close(); }
}

export function createHAClient() {
  const url = import.meta.env.VITE_HA_URL;
  const token = import.meta.env.VITE_HA_TOKEN;
  if (!url || !token) throw new Error('Ustaw VITE_HA_URL i VITE_HA_TOKEN w lokalnej konfiguracji.');
  return new HomeAssistantClient({ url, token });
}