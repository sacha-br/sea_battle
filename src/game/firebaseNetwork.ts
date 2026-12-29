import type { Coord, RuleSet } from './types';

export type PlayerRole = 'host' | 'guest';

export type ShotOutcome = 'miss' | 'hit' | 'sunk';

export interface GameAction {
  id: string;
  type: 'SHOT' | 'RESULT' | 'MOVE' | 'REMATCH';
  from: PlayerRole;
  r?: number;
  c?: number;
  outcome?: ShotOutcome;
  sunkCells?: Coord[];
  isGameOver?: boolean;
}

export interface RoomData {
  ruleSet?: RuleSet;
  hostReady?: boolean;
  guestJoined?: boolean;
  guestReady?: boolean;
  turn?: PlayerRole;
  lastAction?: GameAction;
}

export class FirebaseRoom {
  private baseUrl: string;
  private roomId: string;
  private role: PlayerRole;
  private eventSource: EventSource | null = null;
  private lastProcessedActionId: string | null = null;

  constructor(databaseURL: string, roomId: string, role: PlayerRole) {
    this.baseUrl = databaseURL.replace(/\/$/, '');
    this.roomId = roomId;
    this.role = role;
  }

  private get roomUrl(): string {
    return `${this.baseUrl}/rooms/${this.roomId}.json`;
  }

  async createRoom(ruleSet: RuleSet = 'classic'): Promise<void> {
    const initial: RoomData = {
      ruleSet,
      hostReady: false,
      guestJoined: false,
      guestReady: false,
      turn: 'host'
    };
    await fetch(this.roomUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initial)
    });
  }

  async joinRoom(): Promise<RoomData | null> {
    const res = await fetch(this.roomUrl);
    const data = (await res.json()) as RoomData | null;
    if (!data) return null;

    await this.patchRoom({ guestJoined: true });
    return data;
  }

  async setReady(ready: boolean): Promise<void> {
    const field = this.role === 'host' ? 'hostReady' : 'guestReady';
    await this.patchRoom({ [field]: ready });
  }

  async sendShot(r: number, c: number): Promise<void> {
    const action: GameAction = {
      id: crypto.randomUUID(),
      type: 'SHOT',
      from: this.role,
      r,
      c
    };
    await this.patchRoom({ lastAction: action });
  }

  async sendShipMoved(): Promise<void> {
    const nextTurn: PlayerRole = this.role === 'host' ? 'guest' : 'host';
    const action: GameAction = {
      id: crypto.randomUUID(),
      type: 'MOVE',
      from: this.role
    };
    await this.patchRoom({
      turn: nextTurn,
      lastAction: action
    });
  }

  async resetRoom(): Promise<void> {
    await this.patchRoom({
      hostReady: false,
      guestReady: false,
      turn: 'host',
      lastAction: null as unknown as GameAction
    });
  }

  async sendShotResult(
    r: number,
    c: number,
    outcome: ShotOutcome,
    sunkCells?: Coord[],
    isGameOver = false
  ): Promise<void> {
    const nextTurn: PlayerRole = outcome === 'miss' ? this.role : (this.role === 'host' ? 'guest' : 'host');
    const action: GameAction = {
      id: crypto.randomUUID(),
      type: 'RESULT',
      from: this.role,
      r,
      c,
      outcome,
      sunkCells,
      isGameOver
    };
    await this.patchRoom({
      turn: nextTurn,
      lastAction: action
    });
  }

  subscribe(onUpdate: (data: RoomData, incomingAction?: GameAction) => void): void {
    this.disconnect();
    this.eventSource = new EventSource(this.roomUrl);

    this.eventSource.addEventListener('put', (e: MessageEvent) => {
      if (!e.data || e.data === 'null') return;
      const parsed = JSON.parse(e.data);
      if (parsed.path === '/' && parsed.data) {
        this.processRoomState(parsed.data as RoomData, onUpdate);
      } else {
        this.fetchCurrent(onUpdate);
      }
    });

    this.eventSource.addEventListener('patch', () => {
      this.fetchCurrent(onUpdate);
    });
  }

  private async fetchCurrent(onUpdate: (data: RoomData, incomingAction?: GameAction) => void): Promise<void> {
    const res = await fetch(this.roomUrl);
    const data = (await res.json()) as RoomData | null;
    if (data) this.processRoomState(data, onUpdate);
  }

  private processRoomState(
    data: RoomData,
    onUpdate: (data: RoomData, incomingAction?: GameAction) => void
  ): void {
    let incomingAction: GameAction | undefined;
    const action = data.lastAction;

    if (action && action.from !== this.role && action.id !== this.lastProcessedActionId) {
      this.lastProcessedActionId = action.id;
      incomingAction = action;
    }

    onUpdate(data, incomingAction);
  }

  private async patchRoom(payload: Partial<RoomData>): Promise<void> {
    await fetch(this.roomUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}
