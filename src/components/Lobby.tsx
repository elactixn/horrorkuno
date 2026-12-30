import { useState } from 'react';
import { BookOpen, Check, Copy, DoorOpen, Users, Volume2, VolumeX, X } from 'lucide-react';
import type { EndingId, PlayerLobbyInfo } from '../game/types';
import { AVATAR_PRESETS, getAvatarPreset } from '../game/PlayerAvatar';
import { ENDINGS_CATALOG } from '../game/StoryState';

interface LobbyProps {
  phase: 'title' | 'lobby';
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  roomCode: string;
  maxPlayers: number;
  isHost: boolean;
  players: PlayerLobbyInfo[];
  localPlayerId: string;
  statusText: string;
  errorText: string;
  unlockedEndings: EndingId[];
  muted: boolean;
  onToggleMute: () => void;
  onPlaySolo: () => void;
  onHostLobby: (maxPlayers: number) => void;
  onJoinLobby: (code: string) => void;
  onChangeMaxPlayers: (max: number) => void;
  onToggleReady: (ready: boolean) => void;
  onStartGame: () => void;
  onLeaveLobby: () => void;
  selectedAvatar: number;
  onSelectAvatar: (preset: number) => void;
}

export function Lobby({
  phase,
  playerName,
  onPlayerNameChange,
  roomCode,
  maxPlayers,
  isHost,
  players,
  localPlayerId,
  statusText,
  errorText,
  unlockedEndings,
  muted,
  onToggleMute,
  onPlaySolo,
  onHostLobby,
  onJoinLobby,
  onChangeMaxPlayers,
  onToggleReady,
  onStartGame,
  onLeaveLobby,
  selectedAvatar,
  onSelectAvatar,
}: LobbyProps) {
  const [selectedMax, setSelectedMax] = useState(4);
  const [joinCode, setJoinCode] = useState('');
  const [activeTab, setActiveTab] = useState<'play' | 'host' | 'join'>('play');
  const [copied, setCopied] = useState(false);
  const [showEndings, setShowEndings] = useState(false);

  const localPlayer = players.find((p) => p.id === localPlayerId);
  const allReady = players.length > 0 && players.every((p) => p.ready || p.isHost);

  const handleCopyCode = () => {
    if (!roomCode) return;
    void navigator.clipboard?.writeText(roomCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-auto bg-gradient-to-r from-[#070809]/92 via-[#070809]/68 to-transparent">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 max-w-6xl w-full">
        <div className="font-display text-lg tracking-[0.28em] text-[#e7e2d5] whitespace-nowrap shrink-0">
          BALETE
        </div>

        <div className="flex items-center gap-6 text-sm text-[#a8a29e]">
          <button
            type="button"
            onClick={() => setShowEndings(true)}
            className="flex items-center gap-2 hover:text-[#e7e2d5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Endings ({unlockedEndings.length}/6)</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-2 hover:text-[#e7e2d5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#dc2626]" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area (Left-Anchored so right side frames the live 3D Bahay na Bato) */}
      <main className="my-auto max-w-lg w-full py-6">
        {phase === 'title' ? (
          <div className="space-y-7">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.22em] text-[#dc2626] font-medium">
                1984 · Provincial Barrio · 1–8 Player Co-Op
              </p>
              <h1
                className="font-display text-5xl md:text-6xl font-semibold tracking-[0.14em] text-[#f5f0e6] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                BALETE
              </h1>
              <p className="text-sm md:text-base text-[#b8b0a4] leading-relaxed max-w-md">
                Survive the fog-choked barrio, uncover the ancestral Bahay na Bato, and complete
                the cleansing beneath the Balete tree before dawn—or be claimed by what waits in the
                capiz glow.
              </p>
            </div>

            {/* Display Name & Avatar Look Picker */}
            <div className="space-y-3 max-w-sm">
              <div className="space-y-1.5">
                <label
                  htmlFor="survivor-name"
                  className="block text-xs font-medium text-[#a8a29e]"
                >
                  Survivor Name
                </label>
                <input
                  id="survivor-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onPlayerNameChange(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-2.5 bg-[#121110]/95 border border-[#2c2723] text-[#f5f0e6] text-sm placeholder:text-[#665e56] focus:outline-none focus:border-[#dc2626] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#a8a29e]">
                  <span>1984 Survivor Look</span>
                  <span className="text-[#e7e2d5]">
                    {getAvatarPreset(selectedAvatar).outfitName}
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1.5">
                  {AVATAR_PRESETS.map((preset) => {
                    const active = selectedAvatar === preset.index;
                    return (
                      <button
                        key={preset.index}
                        type="button"
                        onClick={() => onSelectAvatar(preset.index)}
                        title={`${preset.label} — ${preset.outfitName}`}
                        className={`h-8 flex items-center justify-center border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#f59e0b] bg-[#1f1913]'
                            : 'border-[#2b2520] bg-[#121110]/95 hover:border-[#6e6156]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 border border-black/40"
                          style={{ backgroundColor: preset.swatchHex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mode Segmented Selector */}
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1 p-1 bg-[#121110]/95 border border-[#26221e]">
                <button
                  type="button"
                  onClick={() => setActiveTab('play')}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'play'
                      ? 'bg-[#991b1b] text-white'
                      : 'text-[#a8a29e] hover:text-[#e7e2d5]'
                  }`}
                >
                  Solo Mode
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'host'
                      ? 'bg-[#991b1b] text-white'
                      : 'text-[#a8a29e] hover:text-[#e7e2d5]'
                  }`}
                >
                  Host Co-Op
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'join'
                      ? 'bg-[#991b1b] text-white'
                      : 'text-[#a8a29e] hover:text-[#e7e2d5]'
                  }`}
                >
                  Join Room
                </button>
              </div>

              {activeTab === 'play' && (
                <div className="space-y-3 pt-1">
                  <p className="text-xs text-[#8f877d] max-w-sm">
                    Face all three acts alone with full soundscape, stealth hiding, and all six
                    unlockable folklore endings.
                  </p>
                  <button
                    type="button"
                    onClick={onPlaySolo}
                    className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DoorOpen className="w-4 h-4" />
                    <span>Enter the Barrio (Solo)</span>
                  </button>
                </div>
              )}

              {activeTab === 'host' && (
                <div className="space-y-4 pt-1 max-w-sm">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#a8a29e]">
                      <span>Lobby Capacity</span>
                      <span className="font-mono-code text-[#e7e2d5]">{selectedMax} Players</span>
                    </div>
                    <div className="grid grid-cols-8 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setSelectedMax(n)}
                          className={`py-2 text-xs font-mono-code border transition-colors cursor-pointer ${
                            selectedMax === n
                              ? 'bg-[#991b1b] border-[#dc2626] text-white'
                              : 'bg-[#121110]/95 border-[#2c2723] text-[#a8a29e] hover:text-white'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onHostLobby(selectedMax)}
                    className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>Create Co-Op Lobby</span>
                  </button>
                </div>
              )}

              {activeTab === 'join' && (
                <div className="space-y-3 pt-1 max-w-sm">
                  <label
                    htmlFor="room-code-input"
                    className="block text-xs text-[#a8a29e]"
                  >
                    4-Letter Room Code
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="room-code-input"
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                      placeholder="BALT"
                      className="w-36 px-4 py-2.5 bg-[#121110]/95 border border-[#2c2723] text-[#f5f0e6] font-mono-code text-base tracking-[0.28em] uppercase placeholder:text-[#524c45] focus:outline-none focus:border-[#dc2626]"
                    />
                    <button
                      type="button"
                      disabled={joinCode.length < 4}
                      onClick={() => onJoinLobby(joinCode)}
                      className="px-5 py-2.5 bg-[#991b1b] hover:bg-[#b91c1c] disabled:bg-[#2c2523] disabled:text-[#6e655f] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Join Lobby
                    </button>
                  </div>
                </div>
              )}
            </div>

            {(statusText || errorText) && (
              <div className="text-xs pt-1">
                {statusText && <p className="text-[#d97706]">{statusText}</p>}
                {errorText && <p className="text-[#ef4444]">{errorText}</p>}
              </div>
            )}
          </div>
        ) : (
          /* Active Multiplayer Lobby Roster View */
          <div className="space-y-6 bg-[#0d0c0b]/95 border border-[#26221e] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#24201c] pb-4">
              <div>
                <p className="text-xs text-[#a8a29e]">WebRTC Co-Op Room Code</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="font-mono-code text-3xl font-medium tracking-[0.28em] text-[#f5f0e6]">
                    {roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#322c27] text-[#d6d0c4] hover:border-[#dc2626] hover:text-white transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="text-right">
                <p className="text-xs text-[#a8a29e]">Survivors</p>
                <p className="font-mono-code text-lg text-[#e7e2d5]">
                  {players.length} / {maxPlayers}
                </p>
              </div>
            </div>

            {isHost && (
              <div className="flex items-center justify-between gap-4 text-xs text-[#a8a29e]">
                <span>Max Lobby Size</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={n < players.length}
                      onClick={() => onChangeMaxPlayers(n)}
                      className={`w-7 h-7 font-mono-code border text-xs transition-colors cursor-pointer disabled:opacity-30 ${
                        maxPlayers === n
                          ? 'bg-[#991b1b] border-[#dc2626] text-white'
                          : 'bg-[#141210] border-[#2c2723] text-[#a8a29e] hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Avatar Selector in Active Lobby */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#a8a29e]">
                <span>Your Character Outfit</span>
                <span className="text-[#e7e2d5]">
                  {getAvatarPreset(selectedAvatar).outfitName}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_PRESETS.map((preset) => {
                  const active = selectedAvatar === preset.index;
                  return (
                    <button
                      key={preset.index}
                      type="button"
                      onClick={() => onSelectAvatar(preset.index)}
                      title={`${preset.label} — ${preset.outfitName}`}
                      className={`h-8 flex items-center justify-center border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#f59e0b] bg-[#211a14]'
                          : 'border-[#26211c] bg-[#141210] hover:border-[#6e6156]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 border border-black/40"
                        style={{ backgroundColor: preset.swatchHex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Roster List */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {players.map((p) => {
                const preset = getAvatarPreset(p.avatarPreset);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3.5 py-2.5 bg-[#141210] border border-[#24201c] text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3.5 h-3.5 shrink-0 border border-white/15"
                        style={{ backgroundColor: preset.swatchHex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[#f5f0e6] font-medium leading-tight">
                          {p.name}
                          {p.id === localPlayerId ? ' (You)' : ''}
                        </p>
                        <p className="text-[10px] text-[#8f877d] truncate">{preset.outfitName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[#a8a29e] shrink-0">
                      {p.isHost && <span className="text-[#d97706]">Host</span>}
                      <span className={p.ready || p.isHost ? 'text-[#34d399]' : 'text-[#8f877d]'}>
                        {p.ready || p.isHost ? 'Ready' : 'Waiting'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {Array.from({ length: Math.max(0, maxPlayers - players.length) }).map((_, i) => (
                <div
                  key={`slot-${i}`}
                  className="px-3.5 py-2 border border-dashed border-[#231f1c] text-xs text-[#575049]"
                >
                  Open survivor slot — share code {roomCode} to join
                </div>
              ))}
            </div>

            {errorText && <p className="text-xs text-[#ef4444]">{errorText}</p>}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#24201c]">
              <button
                type="button"
                onClick={onLeaveLobby}
                className="px-4 py-2.5 text-xs text-[#a8a29e] hover:text-white border border-[#2c2723] transition-colors cursor-pointer"
              >
                Leave Lobby
              </button>

              {isHost ? (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="px-6 py-2.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {allReady ? 'Start Expedition' : 'Start Now'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!(localPlayer?.ready ?? false))}
                  className={`px-6 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    localPlayer?.ready
                      ? 'bg-[#1c1917] border border-[#34d399] text-[#34d399]'
                      : 'bg-[#991b1b] hover:bg-[#b91c1c] text-white'
                  }`}
                >
                  {localPlayer?.ready ? 'Ready' : 'Mark Ready'}
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Subtle Controls Footer */}
      <footer className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#78716c]">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>Shift Sprint</span>
        <span aria-hidden="true">·</span>
        <span>C Crouch</span>
        <span aria-hidden="true">·</span>
        <span>F Flashlight</span>
        <span aria-hidden="true">·</span>
        <span>E Interact / Hide</span>
        <span aria-hidden="true">·</span>
        <span>Q Ping Teammates</span>
      </footer>

      {/* Endings Compendium Modal */}
      {showEndings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070809]/92">
          <div className="w-full max-w-2xl bg-[#11100f] border border-[#2c2723] p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#26221e] pb-4">
              <div>
                <h2 className="font-display text-xl tracking-[0.12em] text-[#f5f0e6]">
                  Six Fates of the Balete
                </h2>
                <p className="text-xs text-[#8f877d] mt-1">
                  Unlocked {unlockedEndings.length} of 6 endings in this browser
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEndings(false)}
                className="p-2 text-[#a8a29e] hover:text-white cursor-pointer"
                aria-label="Close endings guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {ENDINGS_CATALOG.map((end) => {
                const unlocked = unlockedEndings.includes(end.id);
                return (
                  <div
                    key={end.id}
                    className={`p-4 border ${
                      unlocked
                        ? 'bg-[#171412] border-[#523026]'
                        : 'bg-[#0c0b0a] border-[#211e1b]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-sm font-semibold text-[#f5f0e6]">
                        0{end.number}. {unlocked ? end.title : 'Undiscovered Fate'}
                      </h3>
                      <span
                        className={`text-xs ${
                          unlocked ? 'text-[#d97706]' : 'text-[#5c554e]'
                        }`}
                      >
                        {unlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                    {unlocked ? (
                      <>
                        <p className="text-xs italic text-[#a8a29e] mt-1">{end.tagalogSubtitle}</p>
                        <p className="text-xs text-[#c7bfb4] mt-2 leading-relaxed">{end.summary}</p>
                      </>
                    ) : (
                      <p className="text-xs text-[#78716c] mt-1.5 leading-relaxed">
                        Clue: {end.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
