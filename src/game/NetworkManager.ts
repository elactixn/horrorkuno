import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import type {
  CoopHoldStation,
  CutsceneId,
  EndingId,
  EntitySyncState,
  NetMessage,
  NpcId,
  PingMarker,
  PlayerLobbyInfo,
  RemotePlayerState,
  StorySubtitleEvent,
  WorldActionPayload,
  WorldProgressState,
} from './types';
import { applyWorldAction, createInitialProgress } from './StoryState';
import { getPrologueIntroSubtitle } from './DialogueData';

const ROOM_PREFIX = 'balete-ph-1984-';
const PLAYER_COLORS = [
  '#e7e2d5',
  '#f59e0b',
  '#38bdf8',
  '#f87171',
  '#34d399',
  '#c084fc',
  '#fb923c',
  '#facc15',
];

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export interface NetworkCallbacks {
  onLobbyChanged: (players: PlayerLobbyInfo[], maxPlayers: number, roomCode: string) => void;
  onStatusChange: (status: string, error?: string) => void;
  onGameStart: (progress: WorldProgressState) => void;
  onWorldSync: (progress: WorldProgressState) => void;
  onRemotePlayerUpdate: (state: RemotePlayerState) => void;
  onRemotePlayerRemoved: (playerId: string) => void;
  onEntitiesSync: (entities: EntitySyncState[]) => void;
  onPingReceived: (ping: PingMarker) => void;
  onDialogueEvent: (event: StorySubtitleEvent) => void;
  onLocalRevived: (reviverName: string) => void;
  onCoopHoldChanged?: (playerId: string, station: CoopHoldStation | null) => void;
  onIsolationUpdate?: (isolatedPlayerIds: string[]) => void;
  onSpiritPingReceived?: (x: number, y: number, z: number, playerName: string) => void;
  onMimicCallReceived?: (x: number, y: number, z: number, line: string) => void;
  onRemoteVoiceStream?: (peerId: string, stream: MediaStream) => void;
  onRemoteVoiceEnded?: (peerId: string) => void;
  onLocalVoiceStream?: (stream: MediaStream) => void;
  onLocalVoiceEnded?: () => void;
  onChapelComplete?: () => void;
  onCutsceneStart?: (id: CutsceneId) => void;
  onCutsceneSkip?: (id: CutsceneId) => void;
  onNpcDialogueReceived?: (payload: {
    npcId: NpcId;
    questionId: string;
    questionText: string;
    responseText: string;
    askedBy: string;
  }) => void;
  onEndingTriggered: (endingId: EndingId, sacrificeName?: string) => void;
}

/**
 * Serverless WebRTC co-op manager powered by PeerJS (1–8 players) with Solo Mode support.
 * Host is authoritative over lobby roster, shared story progress, and entity AI transforms.
 */
export class NetworkManager {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private clientConns: Map<string, DataConnection> = new Map();
  private mediaConns: Map<string, MediaConnection> = new Map();
  private localStream: MediaStream | null = null;
  public voiceEnabled = false;

  public mode: 'solo' | 'host' | 'client' = 'solo';
  public localPlayerId = 'solo-local';
  public localPlayerName = 'Survivor';
  public localAvatarPreset = 0;
  public roomCode = '';
  public maxPlayers = 4;
  public players: PlayerLobbyInfo[] = [];
  public progress: WorldProgressState = createInitialProgress(1);
  public gameStarted = false;

  private callbacks: NetworkCallbacks;
  private lastStateSentAt = 0;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  public startSolo(playerName: string): void {
    this.disconnect();
    this.mode = 'solo';
    this.localPlayerId = 'solo-local';
    this.localPlayerName = playerName.trim() || 'Survivor';
    this.roomCode = '';
    this.maxPlayers = 1;
    this.players = [
      {
        id: this.localPlayerId,
        name: this.localPlayerName,
        isHost: true,
        ready: true,
        color: PLAYER_COLORS[0],
        avatarPreset: this.localAvatarPreset,
      },
    ];
    this.progress = createInitialProgress(1);
    this.gameStarted = true;
    this.callbacks.onLobbyChanged(this.players, 1, '');
    this.callbacks.onGameStart(this.progress);
    this.callbacks.onDialogueEvent(getPrologueIntroSubtitle());
  }

  public hostLobby(playerName: string, maxPlayers: number): Promise<string> {
    this.disconnect();
    this.mode = 'host';
    this.localPlayerName = playerName.trim() || 'Host';
    this.maxPlayers = Math.max(1, Math.min(8, maxPlayers));
    this.roomCode = generateRoomCode();
    this.gameStarted = false;
    this.callbacks.onStatusChange('Creating WebRTC lobby...');

    return new Promise((resolve, reject) => {
      const peerId = `${ROOM_PREFIX}${this.roomCode}`;
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (!peer.open) {
          this.callbacks.onStatusChange('', 'Could not reach PeerJS signaling server. Try Solo Mode or retry.');
          reject(new Error('PeerJS timeout'));
        }
      }, 10000);

      peer.on('open', (id) => {
        window.clearTimeout(timeout);
        this.localPlayerId = id;
        this.players = [
          {
            id,
            name: this.localPlayerName,
            isHost: true,
            ready: true,
            color: PLAYER_COLORS[0],
            avatarPreset: this.localAvatarPreset,
          },
        ];
        this.callbacks.onStatusChange('Lobby active');
        this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
        resolve(this.roomCode);
      });

      peer.on('connection', (conn) => {
        this.handleIncomingClient(conn);
      });

      peer.on('call', (call) => {
        this.handleIncomingVoiceCall(call);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg =
          err.type === 'unavailable-id'
            ? 'Room code collision — please try hosting again.'
            : `Connection error: ${err.message || err.type}`;
        this.callbacks.onStatusChange('', msg);
        reject(err);
      });
    });
  }

  public joinLobby(playerName: string, rawCode: string): Promise<void> {
    this.disconnect();
    this.mode = 'client';
    this.localPlayerName = playerName.trim() || 'Survivor';
    this.roomCode = rawCode.trim().toUpperCase().slice(0, 4);
    this.gameStarted = false;
    this.callbacks.onStatusChange(`Connecting to room ${this.roomCode}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.callbacks.onStatusChange('', `Room ${this.roomCode} not found or host offline.`);
          this.disconnect();
          reject(new Error('Join timeout'));
        }
      }, 11000);

      peer.on('open', (id) => {
        this.localPlayerId = id;
        const conn = peer.connect(`${ROOM_PREFIX}${this.roomCode}`, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          const req: NetMessage = {
            type: 'join_request',
            name: this.localPlayerName,
            avatarPreset: this.localAvatarPreset,
          };
          conn.send(req);
        });

        conn.on('data', (raw) => {
          const msg = raw as NetMessage;
          if (msg.type === 'join_accepted') {
            if (!settled) {
              settled = true;
              window.clearTimeout(timeout);
              this.players = msg.players;
              this.maxPlayers = msg.maxPlayers;
              this.roomCode = msg.roomCode;
              this.callbacks.onStatusChange('Connected to lobby');
              this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
              resolve();
            }
          } else if (msg.type === 'join_rejected') {
            if (!settled) {
              settled = true;
              window.clearTimeout(timeout);
              this.callbacks.onStatusChange('', msg.reason);
              this.disconnect();
              reject(new Error(msg.reason));
            }
          } else {
            this.handleMessageFromHost(msg);
          }
        });

        conn.on('close', () => {
          this.callbacks.onStatusChange('', 'Disconnected from host.');
        });

        conn.on('error', () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            this.callbacks.onStatusChange('', `Unable to connect to room ${this.roomCode}.`);
            reject(new Error('Connection error'));
          }
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          this.callbacks.onStatusChange('', `Could not reach room ${this.roomCode} (${err.type}).`);
          reject(err);
        }
      });
    });
  }

  private handleIncomingClient(conn: DataConnection): void {
    conn.on('data', (raw) => {
      const msg = raw as NetMessage;
      if (msg.type === 'join_request') {
        if (this.gameStarted) {
          conn.send({ type: 'join_rejected', reason: 'Session already in progress.' } as NetMessage);
          setTimeout(() => conn.close(), 150);
          return;
        }
        if (this.players.length >= this.maxPlayers) {
          conn.send({ type: 'join_rejected', reason: 'Lobby is full.' } as NetMessage);
          setTimeout(() => conn.close(), 150);
          return;
        }

        const slotIdx = this.players.length % PLAYER_COLORS.length;
        const color = PLAYER_COLORS[slotIdx];
        const preset =
          typeof msg.avatarPreset === 'number'
            ? ((msg.avatarPreset % 8) + 8) % 8
            : slotIdx;
        const info: PlayerLobbyInfo = {
          id: conn.peer,
          name: msg.name.slice(0, 18) || 'Survivor',
          isHost: false,
          ready: false,
          color,
          avatarPreset: preset,
        };
        // Idempotent duplicate guard
        if (!this.players.some((p) => p.id === conn.peer)) {
          this.players.push(info);
        }
        this.clientConns.set(conn.peer, conn);

        conn.send({
          type: 'join_accepted',
          playerId: conn.peer,
          players: this.players,
          maxPlayers: this.maxPlayers,
          roomCode: this.roomCode,
        } as NetMessage);

        this.broadcastToClients(
          { type: 'lobby_update', players: this.players, maxPlayers: this.maxPlayers },
          conn.peer
        );
        this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
      } else {
        this.handleMessageFromClient(conn.peer, msg);
      }
    });

    conn.on('close', () => {
      this.clientConns.delete(conn.peer);
      this.players = this.players.filter((p) => p.id !== conn.peer);
      this.callbacks.onRemotePlayerRemoved(conn.peer);
      this.broadcastToClients({
        type: 'lobby_update',
        players: this.players,
        maxPlayers: this.maxPlayers,
      });
      this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
    });
  }

  private handleMessageFromClient(senderId: string, msg: NetMessage): void {
    switch (msg.type) {
      case 'player_ready': {
        this.players = this.players.map((p) =>
          p.id === senderId ? { ...p, ready: msg.ready } : p
        );
        this.broadcastToClients({
          type: 'lobby_update',
          players: this.players,
          maxPlayers: this.maxPlayers,
        });
        this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
        break;
      }

      case 'player_avatar_change': {
        const preset = ((msg.avatarPreset % 8) + 8) % 8;
        this.players = this.players.map((p) =>
          p.id === senderId ? { ...p, avatarPreset: preset } : p
        );
        this.broadcastToClients({
          type: 'lobby_update',
          players: this.players,
          maxPlayers: this.maxPlayers,
        });
        this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
        break;
      }

      case 'player_state': {
        this.callbacks.onRemotePlayerUpdate(msg.state);
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'PICKUP':
        this.processPickupDelta(msg.id, msg.action);
        break;

      case 'world_action': {
        this.processAuthoritativeAction(msg.action);
        break;
      }

      case 'ping': {
        this.callbacks.onPingReceived(msg.ping);
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'player_downed': {
        this.progress = {
          ...this.progress,
          playersAlive: Math.max(0, this.progress.playersAlive - 1),
        };
        if (this.progress.playersAlive <= 0) {
          this.triggerAuthoritativeEnding('lost_in_fog');
        } else {
          this.broadcastToClients({ type: 'world_sync', progress: this.progress });
          this.callbacks.onWorldSync(this.progress);
        }
        break;
      }

      case 'player_revived': {
        this.progress = {
          ...this.progress,
          playersAlive: Math.min(this.progress.totalPlayers, this.progress.playersAlive + 1),
        };
        this.broadcastToClients(msg);
        this.broadcastToClients({ type: 'world_sync', progress: this.progress });
        this.callbacks.onWorldSync(this.progress);
        if (msg.targetPlayerId === this.localPlayerId) {
          this.callbacks.onLocalRevived(msg.reviverName);
        }
        break;
      }

      case 'coop_hold_state': {
        this.callbacks.onCoopHoldChanged?.(msg.playerId, msg.station);
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'spirit_ping': {
        this.callbacks.onSpiritPingReceived?.(msg.x, msg.y, msg.z, msg.playerName);
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'player_spirit': {
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'player_stat_delta': {
        this.applyStatDelta(msg);
        this.broadcastToClients({ type: 'world_sync', progress: this.progress });
        this.callbacks.onWorldSync(this.progress);
        break;
      }

      case 'NPC_DIALOGUE': {
        if (!this.progress.askedNpcQuestions.includes(msg.questionId)) {
          this.progress = {
            ...this.progress,
            askedNpcQuestions: [...this.progress.askedNpcQuestions, msg.questionId],
          };
          this.broadcastToClients({ type: 'world_sync', progress: this.progress });
          this.callbacks.onWorldSync(this.progress);
        }
        this.callbacks.onNpcDialogueReceived?.(msg);
        this.broadcastToClients(msg, senderId);
        break;
      }

      case 'CUTSCENE_SKIP': {
        this.callbacks.onCutsceneSkip?.(msg.id);
        this.broadcastToClients(msg, senderId);
        break;
      }
    }
  }

  private handleMessageFromHost(msg: NetMessage): void {
    switch (msg.type) {
      case 'lobby_update':
        this.players = msg.players;
        this.maxPlayers = msg.maxPlayers;
        this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
        break;

      case 'game_start':
        this.gameStarted = true;
        this.progress = msg.progress;
        this.callbacks.onGameStart(msg.progress);
        break;

      case 'player_state':
        if (msg.state.id !== this.localPlayerId) {
          this.callbacks.onRemotePlayerUpdate(msg.state);
        }
        break;

      case 'PICKUP':
        // Compact idempotent delta: apply action locally without full world state transfer
        this.processClientPickupDelta(msg.action);
        break;

      case 'world_sync': {
        const incoming = msg.progress;
        const localCompleted = this.progress.chapelBellCompleted;
        const mergedCompleted = localCompleted || incoming.chapelBellCompleted;
        const localActive = this.progress.chapelBellActive;
        let mergedTimer = incoming.chapelBellTimer;
        let mergedHoldout = incoming.chapelHoldoutRemaining;
        let mergedActive = incoming.chapelBellActive && !mergedCompleted;
        if (mergedCompleted) {
          mergedTimer = 0;
          mergedHoldout = 0;
          mergedActive = false;
        } else if (localActive) {
          // Never allow stale network snapshots to increase the local countdown
          mergedActive = true;
          mergedTimer = Math.min(this.progress.chapelBellTimer, incoming.chapelBellTimer > 0 ? incoming.chapelBellTimer : this.progress.chapelBellTimer);
          mergedHoldout = Math.min(this.progress.chapelHoldoutRemaining, incoming.chapelHoldoutRemaining > 0 ? incoming.chapelHoldoutRemaining : this.progress.chapelHoldoutRemaining);
        }
        this.progress = {
          ...incoming,
          chapelBellCompleted: mergedCompleted,
          chapelBellActive: mergedActive,
          chapelHoldoutActive: mergedActive,
          chapelBellTimer: mergedTimer,
          chapelHoldoutRemaining: mergedHoldout,
        };
        this.callbacks.onWorldSync(this.progress);
        break;
      }

      case 'entities_sync':
        this.callbacks.onEntitiesSync(msg.entities);
        break;

      case 'ping':
        this.callbacks.onPingReceived(msg.ping);
        break;

      case 'dialogue_event':
        this.callbacks.onDialogueEvent(msg.event);
        break;

      case 'player_revived':
        if (msg.targetPlayerId === this.localPlayerId) {
          this.callbacks.onLocalRevived(msg.reviverName);
        }
        break;

      case 'coop_hold_state':
        this.callbacks.onCoopHoldChanged?.(msg.playerId, msg.station);
        break;

      case 'isolation_update':
        this.progress = { ...this.progress, isolatedPlayerIds: msg.isolatedPlayerIds };
        this.callbacks.onIsolationUpdate?.(msg.isolatedPlayerIds);
        break;

      case 'spirit_ping':
        this.callbacks.onSpiritPingReceived?.(msg.x, msg.y, msg.z, msg.playerName);
        break;

      case 'mimic_call':
        this.callbacks.onMimicCallReceived?.(msg.x, msg.y, msg.z, msg.line);
        break;

      case 'CHAPEL_COMPLETE':
        this.processClientPickupDelta({ kind: 'complete_chapel_holdout' });
        this.callbacks.onChapelComplete?.();
        break;

      case 'CUTSCENE_START':
        this.callbacks.onCutsceneStart?.(msg.id);
        break;

      case 'CUTSCENE_SKIP':
        this.callbacks.onCutsceneSkip?.(msg.id);
        break;

      case 'NPC_DIALOGUE':
        if (!this.progress.askedNpcQuestions.includes(msg.questionId)) {
          this.progress = {
            ...this.progress,
            askedNpcQuestions: [...this.progress.askedNpcQuestions, msg.questionId],
          };
          this.callbacks.onWorldSync(this.progress);
        }
        this.callbacks.onNpcDialogueReceived?.(msg);
        break;

      case 'trigger_ending':
        this.progress = { ...this.progress, endingTriggered: msg.endingId };
        this.callbacks.onEndingTriggered(msg.endingId, msg.sacrificeName);
        break;
    }
  }

  public setLocalAvatarPreset(preset: number): void {
    const safe = ((preset % 8) + 8) % 8;
    this.localAvatarPreset = safe;
    if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send({ type: 'player_avatar_change', avatarPreset: safe } as NetMessage);
    } else if (this.mode === 'host') {
      this.players = this.players.map((p) =>
        p.id === this.localPlayerId ? { ...p, avatarPreset: safe } : p
      );
      this.broadcastToClients({
        type: 'lobby_update',
        players: this.players,
        maxPlayers: this.maxPlayers,
      });
      this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
    }
  }

  public setLocalReady(ready: boolean): void {
    if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send({ type: 'player_ready', ready } as NetMessage);
    } else if (this.mode === 'host') {
      this.players = this.players.map((p) =>
        p.id === this.localPlayerId ? { ...p, ready } : p
      );
      this.broadcastToClients({
        type: 'lobby_update',
        players: this.players,
        maxPlayers: this.maxPlayers,
      });
      this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
    }
  }

  public setMaxPlayers(maxPlayers: number): void {
    if (this.mode !== 'host') return;
    this.maxPlayers = Math.max(this.players.length, Math.min(8, maxPlayers));
    this.broadcastToClients({
      type: 'lobby_update',
      players: this.players,
      maxPlayers: this.maxPlayers,
    });
    this.callbacks.onLobbyChanged([...this.players], this.maxPlayers, this.roomCode);
  }

  public startGameFromLobby(): void {
    if (this.mode !== 'host') return;
    this.gameStarted = true;
    this.progress = createInitialProgress(this.players.length);
    this.broadcastToClients({ type: 'game_start', progress: this.progress });
    this.callbacks.onGameStart(this.progress);
    const intro = getPrologueIntroSubtitle();
    this.broadcastDialogueEvent(intro);
  }

  public broadcastDialogueEvent(event: StorySubtitleEvent): void {
    this.callbacks.onDialogueEvent(event);
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'dialogue_event', event });
    }
  }

  public sendLocalPlayerState(
    state: Omit<RemotePlayerState, 'id' | 'name' | 'color' | 'avatarPreset' | 'lastUpdated'>
  ): void {
    if (this.mode === 'solo') return;
    const now = performance.now();
    if (now - this.lastStateSentAt < 50) return; // 20Hz cap
    this.lastStateSentAt = now;

    const myInfo = this.players.find((p) => p.id === this.localPlayerId);
    const fullState: RemotePlayerState = {
      ...state,
      id: this.localPlayerId,
      name: this.localPlayerName,
      color: myInfo?.color ?? '#e7e2d5',
      avatarPreset: myInfo?.avatarPreset ?? this.localAvatarPreset,
      lastUpdated: Date.now(),
    };

    const msg: NetMessage = { type: 'player_state', state: fullState };
    if (this.mode === 'host') {
      this.broadcastToClients(msg);
    } else if (this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  public sendRevivePlayer(targetPlayerId: string): void {
    const msg: NetMessage = {
      type: 'player_revived',
      targetPlayerId,
      reviverName: this.localPlayerName,
    };
    if (this.mode === 'host') {
      this.progress = {
        ...this.progress,
        playersAlive: Math.min(this.progress.totalPlayers, this.progress.playersAlive + 1),
      };
      this.broadcastToClients(msg);
      this.broadcastToClients({ type: 'world_sync', progress: this.progress });
      this.callbacks.onWorldSync(this.progress);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  public sendCoopHoldState(station: CoopHoldStation | null): void {
    const msg: NetMessage = {
      type: 'coop_hold_state',
      playerId: this.localPlayerId,
      station,
    };
    this.callbacks.onCoopHoldChanged?.(this.localPlayerId, station);
    if (this.mode === 'host') {
      this.broadcastToClients(msg);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  public broadcastIsolation(isolatedPlayerIds: string[]): void {
    if (this.mode === 'client') return;
    this.progress = { ...this.progress, isolatedPlayerIds };
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'isolation_update', isolatedPlayerIds });
    }
  }

  public sendSpiritPing(x: number, y: number, z: number): void {
    const msg: NetMessage = { type: 'spirit_ping', x, y, z, playerName: this.localPlayerName };
    this.callbacks.onSpiritPingReceived?.(x, y, z, this.localPlayerName);
    if (this.mode === 'host') {
      this.broadcastToClients(msg);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  public broadcastMimicCall(x: number, y: number, z: number, line: string): void {
    if (this.mode === 'client') return;
    this.callbacks.onMimicCallReceived?.(x, y, z, line);
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'mimic_call', x, y, z, line });
    }
  }

  public sendChapelComplete(): void {
    if (this.mode === 'client') return;
    this.callbacks.onChapelComplete?.();
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'CHAPEL_COMPLETE' });
    }
  }

  public sendNpcDialogue(payload: {
    npcId: NpcId;
    questionId: string;
    questionText: string;
    responseText: string;
    askedBy: string;
  }): void {
    if (!this.progress.askedNpcQuestions.includes(payload.questionId)) {
      this.progress = {
        ...this.progress,
        askedNpcQuestions: [...this.progress.askedNpcQuestions, payload.questionId],
      };
      this.callbacks.onWorldSync(this.progress);
    }
    this.callbacks.onNpcDialogueReceived?.(payload);
    const msg: NetMessage = { type: 'NPC_DIALOGUE', ...payload };
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'world_sync', progress: this.progress });
      this.broadcastToClients(msg);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  public broadcastCutsceneStart(id: CutsceneId): void {
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'CUTSCENE_START', id });
    }
  }

  public sendCutsceneSkip(id: CutsceneId): void {
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'CUTSCENE_SKIP', id });
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send({ type: 'CUTSCENE_SKIP', id });
    }
  }

  public sendStatDelta(delta: {
    revives?: number;
    cluesFound?: number;
    sanitySample?: number;
    timesDowned?: number;
  }): void {
    const msg: NetMessage = {
      type: 'player_stat_delta',
      playerId: this.localPlayerId,
      playerName: this.localPlayerName,
      ...delta,
    };
    if (this.mode === 'solo' || this.mode === 'host') {
      this.applyStatDelta(msg);
      if (this.mode === 'host') {
        this.broadcastToClients({ type: 'world_sync', progress: this.progress });
      }
      this.callbacks.onWorldSync(this.progress);
    } else if (this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  private applyStatDelta(msg: {
    playerId: string;
    playerName: string;
    revives?: number;
    cluesFound?: number;
    sanitySample?: number;
    timesDowned?: number;
  }): void {
    const existing = this.progress.playerStats[msg.playerId] ?? {
      id: msg.playerId,
      name: msg.playerName,
      revives: 0,
      cluesFound: 0,
      sanitySum: 0,
      sanitySamples: 0,
      timesDowned: 0,
    };
    this.progress = {
      ...this.progress,
      playerStats: {
        ...this.progress.playerStats,
        [msg.playerId]: {
          ...existing,
          name: msg.playerName,
          revives: existing.revives + (msg.revives ?? 0),
          cluesFound: existing.cluesFound + (msg.cluesFound ?? 0),
          sanitySum: existing.sanitySum + (msg.sanitySample ?? 0),
          sanitySamples: existing.sanitySamples + (msg.sanitySample !== undefined ? 1 : 0),
          timesDowned: existing.timesDowned + (msg.timesDowned ?? 0),
        },
      },
    };
  }

  public async toggleVoiceChat(): Promise<{ enabled: boolean; error?: string }> {
    if (this.voiceEnabled) {
      this.disableVoiceChat();
      return { enabled: false };
    }
    if (this.mode === 'solo' || !this.peer) {
      return { enabled: false, error: 'Voice chat is only available in Co-op rooms.' };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return { enabled: false, error: 'Microphone API unavailable in this browser.' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.localStream = stream;
      this.voiceEnabled = true;
      this.callbacks.onLocalVoiceStream?.(stream);
      // Call all known teammates in the peer mesh
      this.players.forEach((p) => {
        if (p.id !== this.localPlayerId && this.peer && !this.mediaConns.has(p.id)) {
          const call = this.peer.call(p.id, stream);
          this.wireMediaConn(call);
        }
      });
      return { enabled: true };
    } catch (err) {
      this.voiceEnabled = false;
      const denied = err instanceof Error && /denied|permission|notallowed/i.test(err.name + ' ' + err.message);
      return {
        enabled: false,
        error: denied
          ? 'Microphone permission denied — continuing without mic.'
          : 'Could not access microphone — continuing without mic.',
      };
    }
  }

  public disableVoiceChat(): void {
    this.voiceEnabled = false;
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.callbacks.onLocalVoiceEnded?.();
    this.mediaConns.forEach((mc, id) => {
      try {
        mc.close();
      } catch {
        // ignore
      }
      this.callbacks.onRemoteVoiceEnded?.(id);
    });
    this.mediaConns.clear();
  }

  private handleIncomingVoiceCall(call: MediaConnection): void {
    if (this.localStream) {
      call.answer(this.localStream);
    } else {
      call.answer();
    }
    this.wireMediaConn(call);
  }

  private wireMediaConn(call: MediaConnection): void {
    this.mediaConns.set(call.peer, call);
    call.on('stream', (remoteStream) => {
      this.callbacks.onRemoteVoiceStream?.(call.peer, remoteStream);
    });
    call.on('close', () => {
      this.mediaConns.delete(call.peer);
      this.callbacks.onRemoteVoiceEnded?.(call.peer);
    });
  }

  public sendPickupDelta(id: string, action: WorldActionPayload): void {
    if (this.mode === 'solo' || this.mode === 'host') {
      this.processPickupDelta(id, action);
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'PICKUP', id, action } as NetMessage);
    }
  }

  private processPickupDelta(id: string, action: WorldActionPayload): void {
    const { next, dialogue } = applyWorldAction(this.progress, action);
    this.progress = next;
    if (this.mode === 'host') {
      // Broadcast tiny JSON delta instead of full world array
      this.broadcastToClients({ type: 'PICKUP', id, action });
    }
    this.callbacks.onWorldSync(next);
    if (dialogue) {
      this.broadcastDialogueEvent(dialogue);
    }
    if (next.endingTriggered) {
      this.triggerAuthoritativeEnding(
        next.endingTriggered,
        next.sacrificePlayerName ?? undefined
      );
    }
  }

  private processClientPickupDelta(action: WorldActionPayload): void {
    const { next } = applyWorldAction(this.progress, action);
    this.progress = next;
    this.callbacks.onWorldSync(next);
  }

  public sendWorldAction(action: WorldActionPayload): void {
    if (this.mode === 'solo' || this.mode === 'host') {
      this.processAuthoritativeAction(action);
    } else if (this.hostConn?.open) {
      this.hostConn.send({ type: 'world_action', action } as NetMessage);
    }
  }

  private processAuthoritativeAction(action: WorldActionPayload): void {
    const { next, dialogue } = applyWorldAction(this.progress, action);
    this.progress = next;
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'world_sync', progress: next });
    }
    this.callbacks.onWorldSync(next);

    if (dialogue) {
      this.broadcastDialogueEvent(dialogue);
    }

    if (next.endingTriggered) {
      this.triggerAuthoritativeEnding(
        next.endingTriggered,
        next.sacrificePlayerName ?? undefined
      );
    }
  }

  public syncEntities(entities: EntitySyncState[]): void {
    if (this.mode !== 'host') return;
    this.broadcastToClients({ type: 'entities_sync', entities });
  }

  public updateAuthoritativeFogTimer(newSeconds: number): void {
    if (this.mode === 'client') return;
    this.progress = { ...this.progress, fogTimerSeconds: Math.max(0, newSeconds) };
    if (this.progress.fogTimerSeconds <= 0 && !this.progress.endingTriggered) {
      this.triggerAuthoritativeEnding('lost_in_fog');
    }
  }

  public reportLocalDowned(): void {
    if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send({
        type: 'player_downed',
        playerId: this.localPlayerId,
        playerName: this.localPlayerName,
      } as NetMessage);
    } else {
      this.progress = {
        ...this.progress,
        playersAlive: Math.max(0, this.progress.playersAlive - 1),
      };
      if (this.progress.playersAlive <= 0) {
        this.triggerAuthoritativeEnding('lost_in_fog');
      } else {
        if (this.mode === 'host') {
          this.broadcastToClients({ type: 'world_sync', progress: this.progress });
        }
        this.callbacks.onWorldSync(this.progress);
      }
    }
  }

  public triggerAuthoritativeEnding(endingId: EndingId, sacrificeName?: string): void {
    if (this.mode === 'client') return;
    this.progress = { ...this.progress, endingTriggered: endingId };
    if (this.mode === 'host') {
      this.broadcastToClients({ type: 'trigger_ending', endingId, sacrificeName });
    }
    this.callbacks.onEndingTriggered(endingId, sacrificeName);
  }

  public sendPing(x: number, y: number, z: number, label = 'Look here'): PingMarker {
    const ping: PingMarker = {
      id: `${this.localPlayerId}-${Date.now()}`,
      playerId: this.localPlayerId,
      playerName: this.localPlayerName,
      x,
      y,
      z,
      label,
      createdAt: Date.now(),
    };
    this.callbacks.onPingReceived(ping);

    const msg: NetMessage = { type: 'ping', ping };
    if (this.mode === 'host') {
      this.broadcastToClients(msg);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
    return ping;
  }

  private broadcastToClients(msg: NetMessage, excludePeerId?: string): void {
    this.clientConns.forEach((conn, peerId) => {
      if (peerId !== excludePeerId && conn.open) {
        conn.send(msg);
      }
    });
  }

  public disconnect(): void {
    this.disableVoiceChat();
    this.clientConns.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.clientConns.clear();
    try {
      this.hostConn?.close();
    } catch {
      // ignore
    }
    this.hostConn = null;
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
    this.players = [];
    this.gameStarted = false;
  }
}
