import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/AudioEngine';
import { NetworkManager } from './game/NetworkManager';
import { SceneManager } from './game/SceneManager';
import {
  createInitialProgress,
  loadUnlockedEndings,
  saveUnlockedEnding,
} from './game/StoryState';
import type {
  DiaryEntry,
  EndingId,
  GamePhase,
  HudSnapshot,
  NpcId,
  PlayerLobbyInfo,
  StorySubtitleEvent,
  WorldProgressState,
} from './game/types';
import { NPC_DEFINITIONS } from './game/DialogueData';
import { Lobby } from './components/Lobby';
import { HUD } from './components/HUD';
import { EndingScreen } from './components/EndingScreen';

const INITIAL_HUD: HudSnapshot = {
  stamina: 100,
  sanity: 100,
  flashlightOn: true,
  isCrouching: false,
  isHiding: false,
  inTallGrass: false,
  pointerLocked: false,
  interactionPrompt: null,
  interactionSubtext: null,
  holdProgress: 0,
  holdLabel: null,
  dangerLevel: 0,
  gazeTerror: 0,
  zoneName: 'Barrio San Isidro Road (1984)',
  activeDiary: null,
  activeNpcId: null,
  studyLockOpen: false,
  trapdoorLockOpen: false,
  brazierChoiceOpen: false,
  heartbeatGameActive: false,
  heartbeatCursor: 0,
  heartbeatFeedback: null,
  jumpscareEntity: null,
  crimsonFlash: 0,
  downed: false,
  grabsRemaining: 3,
  chaseIntensity: 0,
  breathIntensity: 0,
  screenMarkers: [],
};

function loadSavedName(): string {
  try {
    return localStorage.getItem('balete_survivor_name') || 'Mateo';
  } catch {
    return 'Mateo';
  }
}

function loadSavedAvatar(): number {
  try {
    const raw = localStorage.getItem('balete_avatar_preset');
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 && parsed < 8 ? parsed : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const networkRef = useRef<NetworkManager | null>(null);
  const sceneRef = useRef<SceneManager | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [playerName, setPlayerName] = useState<string>(loadSavedName);
  const [selectedAvatar, setSelectedAvatar] = useState<number>(loadSavedAvatar);
  const [roomCode, setRoomCode] = useState<string>('');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [players, setPlayers] = useState<PlayerLobbyInfo[]>([]);
  const [localPlayerId, setLocalPlayerId] = useState<string>('solo-local');
  const [isHost, setIsHost] = useState<boolean>(true);
  const [statusText, setStatusText] = useState<string>('');
  const [errorText, setErrorText] = useState<string>('');

  const [progress, setProgress] = useState<WorldProgressState>(() => createInitialProgress(1));
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [paused, setPaused] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [voiceMuted, setVoiceMuted] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [voiceToast, setVoiceToast] = useState<string | null>(null);
  const [volume, setVolume] = useState<number>(0.72);
  const [sensitivity, setSensitivity] = useState<number>(0.0022);
  const [activeEnding, setActiveEnding] = useState<EndingId | null>(null);
  const [sacrificeName, setSacrificeName] = useState<string | undefined>(undefined);
  const [unlockedEndings, setUnlockedEndings] = useState<EndingId[]>(() => loadUnlockedEndings());
  const [activeSubtitle, setActiveSubtitle] = useState<StorySubtitleEvent | null>(null);
  const [activeWhisper, setActiveWhisper] = useState<StorySubtitleEvent | null>(null);

  const subtitleTimerRef = useRef<number | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const voiceToastTimerRef = useRef<number | null>(null);
  const lastSpokenIdRef = useRef<string>('');
  const handleToggleVoiceRef = useRef<() => void>(() => {});

  const pushSubtitle = useCallback((event: StorySubtitleEvent) => {
    setActiveSubtitle(event);
    if (subtitleTimerRef.current) window.clearTimeout(subtitleTimerRef.current);
    subtitleTimerRef.current = window.setTimeout(() => {
      setActiveSubtitle(null);
      subtitleTimerRef.current = null;
    }, event.durationMs);
  }, []);

  const pushWhisper = useCallback((event: StorySubtitleEvent) => {
    setActiveWhisper(event);
    if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = window.setTimeout(() => {
      setActiveWhisper(null);
      whisperTimerRef.current = null;
    }, event.durationMs);
  }, []);

  const showVoiceToast = useCallback((message: string) => {
    setVoiceToast(message);
    if (voiceToastTimerRef.current) window.clearTimeout(voiceToastTimerRef.current);
    voiceToastTimerRef.current = window.setTimeout(() => {
      setVoiceToast(null);
      voiceToastTimerRef.current = null;
    }, 4200);
  }, []);

  const speakSubtitleEvent = useCallback((event: StorySubtitleEvent) => {
    if (!event.text.trim() || lastSpokenIdRef.current === event.id) return;
    const speaker = event.speaker.toLowerCase();
    if (speaker.includes('unstuck')) return;

    let profile:
      | 'mang_ernesto'
      | 'aling_pilar'
      | 'lola_soling'
      | 'radio'
      | 'whisper'
      | 'well_cry'
      | 'narrator'
      | null = null;
    let spokenText = event.text;
    let cancelPrevious = true;

    if (speaker.includes('ernesto')) {
      profile = 'mang_ernesto';
    } else if (speaker.includes('pilar')) {
      profile = 'aling_pilar';
    } else if (speaker.includes('lola') || speaker.includes('soling')) {
      profile = 'lola_soling';
    } else if (speaker.includes('radio')) {
      profile = 'radio';
    } else if (speaker.includes('well')) {
      profile = 'well_cry';
    } else if (event.style === 'whisper') {
      profile = 'whisper';
      cancelPrevious = false;
    } else if (event.style === 'act_banner') {
      profile = 'narrator';
      spokenText = event.actSubtitle ? `${event.actSubtitle}. ${event.text}` : event.text;
    } else if (event.style === 'character') {
      profile = 'narrator';
    }

    if (!profile) return;
    lastSpokenIdRef.current = event.id;
    audioRef.current?.speakCharacterLine(profile, spokenText, { cancelPrevious });
  }, []);

  const handlePlayerNameChange = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem('balete_survivor_name', name);
    } catch {
      // ignore
    }
  }, []);

  const handleSelectAvatar = useCallback((preset: number) => {
    setSelectedAvatar(preset);
    networkRef.current?.setLocalAvatarPreset(preset);
    try {
      localStorage.setItem('balete_avatar_preset', String(preset));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new AudioEngine();
    audioRef.current = audio;

    const network = new NetworkManager({
      onLobbyChanged: (roster, cap, code) => {
        setPlayers(roster);
        setMaxPlayers(cap);
        setRoomCode(code);
        setLocalPlayerId(network.localPlayerId);
        setIsHost(network.mode === 'host' || network.mode === 'solo');
      },
      onStatusChange: (status, err) => {
        setStatusText(status);
        setErrorText(err ?? '');
      },
      onGameStart: (initialProgress) => {
        setProgress(initialProgress);
        setActiveEnding(null);
        setSacrificeName(undefined);
        setPaused(false);
        setPhase('playing');
        sceneRef.current?.startSession({
          playerId: network.localPlayerId,
          playerName: network.localPlayerName,
          isAuthoritative: network.mode === 'solo' || network.mode === 'host',
          progress: initialProgress,
        });
      },
      onWorldSync: (nextProgress) => {
        setProgress(nextProgress);
        sceneRef.current?.syncProgressToWorld(nextProgress);
      },
      onRemotePlayerUpdate: (remoteState) => {
        sceneRef.current?.updateRemotePlayer(remoteState);
      },
      onRemotePlayerRemoved: (peerId) => {
        sceneRef.current?.removeRemotePlayer(peerId);
      },
      onEntitiesSync: (entities) => {
        sceneRef.current?.applyEntitiesSync(entities);
      },
      onPingReceived: (ping) => {
        sceneRef.current?.addPingVisual(ping);
      },
      onDialogueEvent: (event) => {
        pushSubtitle(event);
        speakSubtitleEvent(event);
      },
      onEndingTriggered: (endingId, sacName) => {
        const updated = saveUnlockedEnding(endingId);
        setUnlockedEndings(updated);
        setActiveEnding(endingId);
        setSacrificeName(sacName);
        setActiveSubtitle(null);
        setActiveWhisper(null);
        audioRef.current?.stopSpeech();
        setPaused(false);
        setPhase('ending');
        sceneRef.current?.stopSession();
      },
      onLocalRevived: (reviverName) => {
        sceneRef.current?.reviveLocalPlayer(reviverName);
      },
      onCoopHoldChanged: (playerId, station) => {
        sceneRef.current?.setRemoteCoopHold(playerId, station);
      },
      onIsolationUpdate: (isolatedIds) => {
        sceneRef.current?.setIsolatedPlayerIds(isolatedIds);
      },
      onSpiritPingReceived: (x, y, z) => {
        sceneRef.current?.triggerSpiritChimeLocal(x, y, z);
      },
      onMimicCallReceived: (x, y, z, line) => {
        sceneRef.current?.playRemoteMimicCall(x, y, z, line);
      },
      onLocalVoiceStream: (stream) => {
        audioRef.current?.attachLocalMicAnalyser(stream);
      },
      onLocalVoiceEnded: () => {
        audioRef.current?.detachLocalMicAnalyser();
      },
      onRemoteVoiceStream: (peerId, stream) => {
        audioRef.current?.attachRemoteVoiceStream(peerId, stream);
      },
      onRemoteVoiceEnded: (peerId) => {
        audioRef.current?.detachRemoteVoiceStream(peerId);
      },
      onChapelComplete: () => {
        sceneRef.current?.stopChapelBellLocal();
      },
      onNpcDialogueReceived: (payload) => {
        audioRef.current?.playNpcVoiceCue(payload.npcId);
        audioRef.current?.speakCharacterLine(payload.npcId, payload.responseText, {
          cancelPrevious: true,
        });
        const npcName = NPC_DEFINITIONS[payload.npcId].name;
        pushSubtitle({
          id: `npc-${payload.questionId}-${Date.now()}`,
          speaker: `${npcName}`,
          tagalogText: `[${payload.askedBy} asked ${npcName}]: "${payload.questionText}"`,
          text: `${npcName}: "${payload.responseText}"`,
          style: 'character',
          durationMs: 7800,
        });
      },
    });
    network.setLocalAvatarPreset(loadSavedAvatar());
    networkRef.current = network;

    const scene = new SceneManager(mount, audio, {
      onHudUpdate: (snap) => {
        setHud(snap);
      },
      onWorldAction: (action) => {
        networkRef.current?.sendWorldAction(action);
      },
      onPickupDelta: (id, action) => {
        networkRef.current?.sendPickupDelta(id, action);
      },
      onLocalPlayerTransform: (transform) => {
        networkRef.current?.sendLocalPlayerState(transform);
      },
      onEntitiesAuthoritativeSync: (entities) => {
        networkRef.current?.syncEntities(entities);
      },
      onPingCreated: (x, y, z, label) => {
        networkRef.current?.sendPing(x, y, z, label);
      },
      onStorySubtitle: (event) => {
        pushSubtitle(event);
        speakSubtitleEvent(event);
      },
      onEntityWhisper: (event) => {
        pushWhisper(event);
        speakSubtitleEvent(event);
      },
      onLocalDowned: () => {
        networkRef.current?.reportLocalDowned();
      },
      onReviveTeammate: (targetPlayerId) => {
        networkRef.current?.sendRevivePlayer(targetPlayerId);
      },
      onFogTimerTick: (secondsLeft) => {
        networkRef.current?.updateAuthoritativeFogTimer(secondsLeft);
        if (networkRef.current) {
          setProgress({ ...networkRef.current.progress });
        }
      },
      onCoopHoldChanged: (station) => {
        networkRef.current?.sendCoopHoldState(station);
      },
      onIsolationChanged: (isolatedIds) => {
        networkRef.current?.broadcastIsolation(isolatedIds);
      },
      onSpiritPingCreated: (x, y, z) => {
        networkRef.current?.sendSpiritPing(x, y, z);
      },
      onMimicCallTriggered: (x, y, z, line) => {
        networkRef.current?.broadcastMimicCall(x, y, z, line);
      },
      onStatDelta: (delta) => {
        networkRef.current?.sendStatDelta(delta);
      },
      onChapelComplete: () => {
        networkRef.current?.sendChapelComplete();
      },
      onSanityCollapsed: () => {
        if (networkRef.current?.mode === 'client') {
          networkRef.current.reportLocalDowned();
        } else {
          networkRef.current?.triggerAuthoritativeEnding('lost_in_fog');
        }
      },
      onToggleVoiceRequested: () => {
        handleToggleVoiceRef.current();
      },
      onPauseRequested: () => {
        setPaused((prev) => {
          const next = !prev;
          sceneRef.current?.setPaused(next);
          return next;
        });
      },
    });
    sceneRef.current = scene;

    const unlockOnce = () => {
      audioRef.current?.unlockSpeechSynthesis();
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      if (subtitleTimerRef.current) window.clearTimeout(subtitleTimerRef.current);
      if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current);
      if (voiceToastTimerRef.current) window.clearTimeout(voiceToastTimerRef.current);
      network.disconnect();
      scene.dispose();
      audio.dispose();
    };
  }, [pushSubtitle, pushWhisper, speakSubtitleEvent]);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.init();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleVoiceMuted = useCallback(() => {
    audioRef.current?.init();
    setVoiceMuted((prev) => {
      const next = !prev;
      audioRef.current?.setVoiceMuted(next);
      return next;
    });
  }, []);

  const handleToggleVoice = useCallback(() => {
    audioRef.current?.init();
    void networkRef.current?.toggleVoiceChat().then(({ enabled, error }) => {
      setVoiceEnabled(enabled);
      if (error) {
        showVoiceToast(error);
      } else {
        showVoiceToast(enabled ? 'Proximity mic active — hold [T] for radio.' : 'Microphone muted.');
      }
    });
  }, [showVoiceToast]);

  useEffect(() => {
    handleToggleVoiceRef.current = handleToggleVoice;
  }, [handleToggleVoice]);

  const handleVolumeChange = useCallback((v: number) => {
    setVolume(v);
    audioRef.current?.setVolume(v);
  }, []);

  const handleSensitivityChange = useCallback((s: number) => {
    setSensitivity(s);
    sceneRef.current?.setMouseSensitivity(s);
  }, []);

  const handlePlaySolo = useCallback(() => {
    audioRef.current?.init();
    setErrorText('');
    setStatusText('');
    networkRef.current?.startSolo(playerName);
  }, [playerName]);

  const handleHostLobby = useCallback(
    (capacity: number) => {
      audioRef.current?.init();
      setErrorText('');
      networkRef.current
        ?.hostLobby(playerName, capacity)
        .then(() => {
          setPhase('lobby');
        })
        .catch(() => {
          // surfaced via onStatusChange
        });
    },
    [playerName]
  );

  const handleJoinLobby = useCallback(
    (code: string) => {
      audioRef.current?.init();
      setErrorText('');
      networkRef.current
        ?.joinLobby(playerName, code)
        .then(() => {
          setPhase('lobby');
        })
        .catch(() => {
          // surfaced via onStatusChange
        });
    },
    [playerName]
  );

  const handleLeaveLobby = useCallback(() => {
    networkRef.current?.disconnect();
    setVoiceEnabled(false);
    setStatusText('');
    setErrorText('');
    setPhase('title');
  }, []);

  const handleResume = useCallback(() => {
    setPaused(false);
    sceneRef.current?.setPaused(false);
    sceneRef.current?.requestPointerLock();
  }, []);

  const handleLeaveGame = useCallback(() => {
    sceneRef.current?.stopSession();
    networkRef.current?.disconnect();
    audioRef.current?.stopSpeech();
    setVoiceEnabled(false);
    setPaused(false);
    setStatusText('');
    setErrorText('');
    setPhase('title');
  }, []);

  const handlePlayAgain = useCallback(() => {
    const net = networkRef.current;
    if (!net) return;
    if (net.mode === 'host') {
      net.startGameFromLobby();
    } else {
      net.startSolo(playerName);
    }
  }, [playerName]);

  const handleOpenDiary = useCallback((entry: DiaryEntry) => {
    sceneRef.current?.openJournal(entry);
  }, []);

  const handleSubmitStudyLock = useCallback((code: string) => {
    return sceneRef.current?.submitStudyLockCode(code) ?? false;
  }, []);

  const handleSubmitTrapdoorLock = useCallback((code: string) => {
    return sceneRef.current?.submitTrapdoorCode(code) ?? false;
  }, []);

  const handleSubmitBrazierChoice = useCallback((includeFake: boolean) => {
    sceneRef.current?.submitBrazierChoice(includeFake);
  }, []);

  const handleCloseNpcModal = useCallback(() => {
    sceneRef.current?.closeNpcModal();
  }, []);

  const handleAskNpcQuestion = useCallback(
    (npcId: NpcId, questionId: string, questionText: string, responseText: string) => {
      const askedBy = networkRef.current?.localPlayerName || playerName || 'Survivor';
      networkRef.current?.sendNpcDialogue({
        npcId,
        questionId,
        questionText,
        responseText,
        askedBy,
      });
    },
    [playerName]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070809]">
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full z-0"
        aria-label="BALETE 3D First-Person Horror Viewport"
      />

      {(phase === 'title' || phase === 'lobby') && (
        <Lobby
          phase={phase}
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          roomCode={roomCode}
          maxPlayers={maxPlayers}
          isHost={isHost}
          players={players}
          localPlayerId={localPlayerId}
          statusText={statusText}
          errorText={errorText}
          unlockedEndings={unlockedEndings}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPlaySolo={handlePlaySolo}
          onHostLobby={handleHostLobby}
          onJoinLobby={handleJoinLobby}
          onChangeMaxPlayers={(n) => networkRef.current?.setMaxPlayers(n)}
          onToggleReady={(ready) => networkRef.current?.setLocalReady(ready)}
          onStartGame={() => networkRef.current?.startGameFromLobby()}
          onLeaveLobby={handleLeaveLobby}
          selectedAvatar={selectedAvatar}
          onSelectAvatar={handleSelectAvatar}
        />
      )}

      {phase === 'playing' && (
        <HUD
          hud={hud}
          progress={progress}
          activeSubtitle={activeSubtitle}
          activeWhisper={activeWhisper}
          roomCode={roomCode}
          isMultiplayer={roomCode !== '' && roomCode !== 'SOLO'}
          playersCount={players.length}
          maxPlayers={maxPlayers}
          paused={paused}
          muted={muted}
          volume={volume}
          sensitivity={sensitivity}
          onResume={handleResume}
          onLockPointer={() => sceneRef.current?.requestPointerLock()}
          onCloseDiary={() => sceneRef.current?.closeDiary()}
          onOpenDiary={handleOpenDiary}
          onCloseStudyLock={() => sceneRef.current?.closeStudyLock()}
          onSubmitStudyLock={handleSubmitStudyLock}
          onCloseTrapdoorLock={() => sceneRef.current?.closeTrapdoorLock()}
          onSubmitTrapdoorLock={handleSubmitTrapdoorLock}
          onCloseBrazierChoice={() => sceneRef.current?.closeBrazierChoice()}
          onSubmitBrazierChoice={handleSubmitBrazierChoice}
          onCloseNpcModal={handleCloseNpcModal}
          onAskNpcQuestion={handleAskNpcQuestion}
          onToggleMute={handleToggleMute}
          voiceMuted={voiceMuted}
          onToggleVoiceMuted={handleToggleVoiceMuted}
          onVolumeChange={handleVolumeChange}
          onSensitivityChange={handleSensitivityChange}
          onLeaveGame={handleLeaveGame}
          voiceEnabled={voiceEnabled}
          voiceToast={voiceToast}
          onToggleVoice={handleToggleVoice}
          onDialClick={() => audioRef.current?.playDialClick()}
        />
      )}

      {phase === 'ending' && activeEnding && (
        <EndingScreen
          endingId={activeEnding}
          unlockedEndings={unlockedEndings}
          progress={progress}
          sacrificeName={sacrificeName}
          onPlayAgain={handlePlayAgain}
          onReturnTitle={handleLeaveGame}
        />
      )}
    </div>
  );
}
