import { useState } from 'react';
import {
  BookOpen,
  EyeOff,
  Flashlight,
  FlashlightOff,
  MapPin,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  DiaryEntry,
  HudSnapshot,
  NpcId,
  StorySubtitleEvent,
  WorldProgressState,
} from '../game/types';
import { DIARY_ENTRIES, getCurrentObjectives } from '../game/StoryState';
import { getJumpscarePortraitDataUrl } from '../game/JumpscareTexture';
import { DialogueUI } from './DialogueUI';
import { NPCModal } from './NPCModal';

interface HUDProps {
  hud: HudSnapshot;
  progress: WorldProgressState;
  activeSubtitle: StorySubtitleEvent | null;
  activeWhisper: StorySubtitleEvent | null;
  roomCode: string;
  isMultiplayer: boolean;
  playersCount?: number;
  maxPlayers?: number;
  paused: boolean;
  muted: boolean;
  volume: number;
  sensitivity: number;
  onResume: () => void;
  onLockPointer: () => void;
  onCloseDiary: () => void;
  onOpenDiary: (entry: DiaryEntry) => void;
  onCloseStudyLock: () => void;
  onSubmitStudyLock: (code: string) => boolean;
  onCloseTrapdoorLock: () => void;
  onSubmitTrapdoorLock: (code: string) => boolean;
  onCloseBrazierChoice: () => void;
  onSubmitBrazierChoice: (includeFake: boolean) => void;
  onCloseNpcModal: () => void;
  onAskNpcQuestion: (npcId: NpcId, questionId: string, questionText: string, responseText: string) => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onSensitivityChange: (s: number) => void;
  onLeaveGame: () => void;
  voiceEnabled?: boolean;
  voiceToast?: string | null;
  onToggleVoice?: () => void;
  onDialClick?: () => void;
  onSkipCutscene?: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function HUD({
  hud,
  progress,
  activeSubtitle,
  activeWhisper,
  roomCode,
  isMultiplayer,
  playersCount = 1,
  maxPlayers = 1,
  paused,
  muted,
  volume,
  sensitivity,
  onResume,
  onLockPointer,
  onCloseDiary,
  onOpenDiary,
  onCloseStudyLock,
  onSubmitStudyLock,
  onCloseTrapdoorLock,
  onSubmitTrapdoorLock,
  onCloseBrazierChoice,
  onSubmitBrazierChoice,
  onCloseNpcModal,
  onAskNpcQuestion,
  onToggleMute,
  onVolumeChange,
  onSensitivityChange,
  onLeaveGame,
  voiceEnabled = false,
  voiceToast = null,
  onToggleVoice,
  onDialClick,
  onSkipCutscene,
}: HUDProps) {
  const [showJournal, setShowJournal] = useState(false);
  const objectives = getCurrentObjectives(progress);

  const sanityLoss = Math.max(0, (100 - hud.sanity) / 100);
  const lowSanityFactor = hud.sanity < 40 ? Math.min(1, (40 - hud.sanity) / 40) : 0;
  const chaseFactor = Math.max(0, Math.min(1, hud.chaseIntensity ?? 0));
  const breathFactor = Math.max(0, Math.min(1, hud.breathIntensity ?? 0));
  const terrorFactor = Math.max(lowSanityFactor, chaseFactor);
  const vignetteInnerStop = Math.round(42 - lowSanityFactor * 16 - chaseFactor * 10);
  const vignetteStrength = Math.min(
    0.96,
    0.35 + sanityLoss * 0.45 + hud.dangerLevel * 0.3 + lowSanityFactor * 0.14 + chaseFactor * 0.18
  );
  const redEdgeOpacity = Math.min(
    0.72,
    hud.dangerLevel * 0.45 + hud.gazeTerror * 0.55 + lowSanityFactor * 0.18 + chaseFactor * 0.24
  );
  const grainOpacity = Math.min(0.76, 0.3 + lowSanityFactor * 0.24 + chaseFactor * 0.24 + breathFactor * 0.08);
  const cutsceneActive = Boolean(hud.cutscene);
  const modalOpen = Boolean(
    hud.activeDiary || hud.activeNpcId || hud.studyLockOpen || hud.trapdoorLockOpen || hud.brazierChoiceOpen
  );

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden"
      style={hud.isSpirit ? { filter: 'grayscale(0.92) brightness(0.92) contrast(1.08)' } : undefined}
    >
      {/* 1984 Polaroid Strobe Flash Overlay */}
      {Boolean(hud.polaroidFlashAlpha && hud.polaroidFlashAlpha > 0.02) && (
        <div
          className="fixed inset-0 z-40 pointer-events-none bg-[#f5f7ff]"
          style={{ opacity: hud.polaroidFlashAlpha }}
        />
      )}

      {/* Brief Possession Hijack Edge Distortion */}
      {hud.isPossessed && (
        <div className="fixed inset-0 z-20 pointer-events-none border-4 border-[#dc2626]/70 animate-pulse" />
      )}

      {/* Atmospheric Film Grain (spikes during chases & low sanity) */}
      <div
        className="fixed inset-0 horror-grain pointer-events-none transition-opacity duration-150"
        style={{ opacity: grainOpacity }}
      />

      {/* Sanity & Danger Tunnel-Vision Vignette (tightens steeply below 40% sanity & during chases) */}
      <div
        className="fixed inset-0 pointer-events-none transition-opacity duration-150"
        style={{
          background: `radial-gradient(circle at center, transparent ${vignetteInnerStop}%, rgba(5, 5, 7, ${vignetteStrength}) 100%)`,
        }}
      />

      {/* Visceral Chase / Low-Sanity Chromatic Aberration Edge Fringe */}
      {terrorFactor > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset ${Math.round(5 + terrorFactor * 18)}px 0 ${Math.round(
              24 + terrorFactor * 44
            )}px rgba(220, 38, 38, ${Math.min(0.42, terrorFactor * 0.28)}), inset -${Math.round(
              5 + terrorFactor * 18
            )}px 0 ${Math.round(24 + terrorFactor * 44)}px rgba(56, 189, 248, ${Math.min(0.32, terrorFactor * 0.22)})`,
          }}
        />
      )}

      {/* Subtle Low-Sanity (<40%) / Active Chase Breathing Pulse Edge */}
      {(lowSanityFactor > 0.02 || chaseFactor > 0.15) && (
        <div
          className="fixed inset-0 pointer-events-none animate-pulse"
          style={{
            boxShadow: `inset 0 0 ${Math.round(30 + terrorFactor * 48)}px rgba(127, 29, 29, ${
              Math.min(0.35, lowSanityFactor * 0.2 + chaseFactor * 0.22)
            })`,
            background: `radial-gradient(circle at center, transparent ${Math.round(
              58 - terrorFactor * 16
            )}%, rgba(30, 6, 8, ${Math.min(0.38, lowSanityFactor * 0.22 + chaseFactor * 0.16)}) 100%)`,
          }}
        />
      )}

      {/* Crimson Danger / Elena Gaze Distortion / Backfire Flash */}
      {(redEdgeOpacity > 0.04 || hud.gazeTerror > 0.08 || hud.crimsonFlash > 0.02) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${Math.round(70 + hud.dangerLevel * 90)}px rgba(185, 28, 28, ${redEdgeOpacity})`,
            backgroundColor:
              hud.crimsonFlash > 0.02
                ? `rgba(185, 20, 20, ${hud.crimsonFlash * 0.72})`
                : hud.gazeTerror > 0.15
                  ? `rgba(180, 200, 215, ${hud.gazeTerror * 0.12})`
                  : undefined,
          }}
        />
      )}

      {/* Aparador Wooden Slat Peephole Frame when Hiding */}
      {hud.isHiding && (
        <div className="fixed inset-0 pointer-events-none flex flex-col justify-between bg-[#060403]/55">
          <div className="h-[18%] bg-[#090604] border-b border-[#24160e] flex items-end justify-center pb-4">
            {hud.heartbeatGameActive && (
              <div className="w-72 max-w-[85vw] space-y-1.5 text-center">
                <p
                  className={`text-[11px] font-medium tracking-[0.14em] ${
                    hud.heartbeatFeedback === 'miss'
                      ? 'text-[#ef4444]'
                      : hud.heartbeatFeedback === 'ok'
                        ? 'text-[#34d399]'
                        : 'text-[#e7e2d5]'
                  }`}
                >
                  {hud.heartbeatFeedback === 'miss'
                    ? 'You gasped!'
                    : hud.heartbeatFeedback === 'ok'
                      ? 'Breath held'
                      : 'Press [SPACE] to hold breath'}
                </p>
                <div className="relative h-3 w-full bg-[#1a120e] border border-[#4a3528] overflow-hidden">
                  {/* Target Safe Zone: 0.36 to 0.64 */}
                  <div
                    className={`absolute top-0 bottom-0 transition-colors ${
                      hud.heartbeatFeedback === 'miss'
                        ? 'bg-[#7f1d1d]/70'
                        : hud.heartbeatFeedback === 'ok'
                          ? 'bg-[#065f46]/80'
                          : 'bg-[#b45309]/55'
                    }`}
                    style={{ left: '36%', width: '28%' }}
                  />
                  {/* Sweeping Heartbeat Cursor */}
                  <div
                    className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-[#f5f0e6]"
                    style={{ left: `${Math.max(0, Math.min(100, hud.heartbeatCursor * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
          <div className="flex-1 flex justify-between">
            <div className="w-[22%] bg-[#090604] border-r border-[#24160e]" />
            <div className="w-[22%] bg-[#090604] border-l border-[#24160e]" />
          </div>
          <div className="h-[18%] bg-[#090604] border-t border-[#24160e]" />
        </div>
      )}

      {/* Top-Right: Strict Co-Op Squad Badge (HIDDEN in Solo Mode) */}
      {isMultiplayer && (
        <div className="fixed top-4 right-4 bg-[#09090a]/85 border border-[#2c251f] px-3.5 py-2 flex items-center gap-3 text-[11px]">
          <span className="font-mono-code text-[#34d399]">
            {playersCount}/{maxPlayers} Players
          </span>
          {roomCode && (
            <>
              <span className="text-[#4a4038]" aria-hidden="true">|</span>
              <span className="font-mono-code text-[#fbbf24]">Room {roomCode}</span>
            </>
          )}
        </div>
      )}

      {/* 3D Projected Teammate Nametags & Ping Beacons (Multiplayer ONLY) */}
      {isMultiplayer &&
        hud.screenMarkers.map((m) => {
        const tagOpacity =
          m.kind === 'ping'
            ? Math.max(0.45, Math.min(1, 1 - (m.distance - 24) / 48))
            : Math.max(0.14, Math.min(0.95, 1 - Math.max(0, m.distance - 8) / 28));
        return (
          <div
            key={m.id}
            className="fixed -translate-x-1/2 -translate-y-full pointer-events-none text-center"
            style={{ left: `${m.x}px`, top: `${m.y}px`, opacity: tagOpacity }}
          >
            {m.kind === 'ping' ? (
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1 px-2 py-0.5 bg-[#0c0a09]/85 border border-[#d97706]/70 text-[#fbbf24] text-[11px] font-medium whitespace-nowrap">
                  <MapPin className="w-3 h-3" />
                  <span>{m.label}</span>
                </div>
                {m.sublabel && (
                  <span className="text-[10px] text-[#d6d0c4] mt-0.5 font-mono-code">
                    {m.sublabel}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center">
                {m.isSpeaking && (
                  <span
                    className="mb-0.5 inline-flex items-center justify-center rounded-full p-0.5 bg-[#052e16]/85 border border-[#34d399]/75 text-[#6ee7b7] animate-pulse"
                    style={{ boxShadow: '0 0 8px rgba(52, 211, 153, 0.7)' }}
                    aria-label="Speaking"
                  >
                    <Volume2 className="w-2.5 h-2.5" />
                  </span>
                )}
                <span
                  className="text-xs font-medium tracking-wide drop-shadow"
                  style={{ color: m.color || '#e7e2d5' }}
                >
                  {m.label}
                </span>
                {m.sublabel && (
                  <span className="text-[10px] text-[#a8a29e] font-mono-code">{m.sublabel}</span>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Top-Left: Compact Stage-Driven Objective Tracker (No Oversized Top Warning Banners!) */}
      <div
        className={`fixed top-4 left-4 max-w-xs bg-[#09090a]/80 border px-3.5 py-3 space-y-1.5 ${
          progress.chapelHoldoutActive ? 'border-[#991b1b]' : 'border-[#24201c]'
        }`}
      >
        <div className="flex items-center justify-between gap-3 text-[10px] text-[#a8a29e]">
          <span className="font-display tracking-[0.14em] text-[#d97706]">
            {objectives.stageLabel}
          </span>
        </div>

        <p className="text-xs font-medium text-[#f5f0e6] leading-snug">{objectives.primary}</p>

        <ul className="space-y-0.5 pt-0.5">
          {objectives.subtasks.map((task, idx) => (
            <li
              key={idx}
              className={`text-[11px] flex items-baseline gap-1.5 ${
                task.warning
                  ? 'text-[#f87171]'
                  : task.done
                    ? 'text-[#6e6760] line-through'
                    : 'text-[#bfb7ac]'
              }`}
            >
              <span aria-hidden="true">{task.done ? '✓' : '—'}</span>
              <span>{task.label}</span>
            </li>
          ))}
        </ul>

        <div className="pt-1 border-t border-[#1e1b18] flex items-center justify-between gap-3 text-[10px] text-[#8f877d]">
          <span className="truncate">{hud.zoneName}</span>
          {progress.act >= 4 && !progress.dawnBreaking ? (
            <span className="font-mono-code text-[#ef4444] shrink-0">
              Fog {formatTimer(progress.fogTimerSeconds)}
            </span>
          ) : hud.dualThreatActive ? (
            <span className="font-mono-code text-[#ef4444] shrink-0">
              Dual Threat
            </span>
          ) : null}
        </div>
      </div>

      {/* Center Reticle, Contextual [E] Prompt & Hold-Progress Bar */}
      {!paused && !modalOpen && !hud.jumpscareEntity && !cutsceneActive && (
        <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div
            className={`w-1.5 h-1.5 rounded-full transition-transform duration-150 ${
              hud.interactionPrompt
                ? 'bg-[#f59e0b] scale-150'
                : 'bg-[#e7e2d5]/65 scale-100'
            }`}
          />

          {hud.holdProgress > 0 && hud.holdLabel ? (
            <div className="mt-5 w-60 px-4 py-2.5 bg-[#0b0a09]/92 border border-[#4a3a25] space-y-1.5 text-center">
              <p className="text-xs font-medium text-[#f5f0e6]">{hud.holdLabel}</p>
              <div className="h-1.5 w-full bg-[#1f1b18] overflow-hidden">
                <div
                  className="h-full bg-[#d97706] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.holdProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            hud.interactionPrompt && (
              <div className="mt-5 px-3.5 py-2 bg-[#0b0a09]/88 border border-[#362d26] text-center max-w-xs">
                <div className="text-xs font-medium text-[#f5f0e6]">
                  <span className="font-mono-code text-[#f59e0b] mr-1.5">[E]</span>
                  {hud.interactionPrompt}
                </div>
                {hud.interactionSubtext && (
                  <div className="text-[11px] text-[#a8a29e] mt-0.5">{hud.interactionSubtext}</div>
                )}
              </div>
            )
          )}

          {!hud.pointerLocked && !hud.downed && (
            <button
              type="button"
              onClick={onLockPointer}
              className="mt-12 px-4 py-2 bg-[#121110]/90 hover:bg-[#1f1b18] border border-[#3a3129] text-xs text-[#e7e2d5] pointer-events-auto cursor-pointer transition-colors"
            >
              Click anywhere to look around (or drag / arrow keys)
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left: Minimalist Stamina, Sanity & Stealth Bar */}
      <div className="fixed bottom-4 left-4 w-56 bg-[#09090a]/80 border border-[#24201c] px-3.5 py-2.5 space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#a8a29e]">
            <span>Stamina</span>
            <span className="font-mono-code text-[#e7e2d5]">{Math.round(hud.stamina)}%</span>
          </div>
          <div className="h-1 w-full bg-[#1c1917] overflow-hidden">
            <div
              className="h-full bg-[#d6d0c4] transition-[width] duration-75"
              style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#a8a29e]">
            <span>Sanity</span>
            <span
              className={`font-mono-code ${
                hud.sanity < 35 ? 'text-[#ef4444]' : 'text-[#e7e2d5]'
              }`}
            >
              {Math.round(hud.sanity)}%
            </span>
          </div>
          <div className="h-1 w-full bg-[#1c1917] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.sanity < 35 ? 'bg-[#dc2626]' : 'bg-[#d97706]'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.sanity))}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[#1e1b18] text-[10px] text-[#a8a29e]">
          <div className="flex items-center gap-1.5">
            {hud.flashlightOn ? (
              <Flashlight className="w-3 h-3 text-[#f59e0b]" />
            ) : (
              <FlashlightOff className="w-3 h-3 text-[#665e56]" />
            )}
            <span>{hud.flashlightOn ? 'Light [F]' : 'Off [F]'}</span>
          </div>

          <span className="font-mono-code text-[#c7bfb4]">
            {hud.isHiding
              ? 'Hidden'
              : hud.inTallGrass
                ? 'In Grass'
                : hud.isCrouching
                  ? 'Crouched'
                  : `Pulse ${hud.grabsRemaining}/3`}
          </span>
        </div>

        {(hud.isHiding || hud.inTallGrass) && (
          <div className="flex items-center gap-1.5 text-[10px] text-[#34d399]">
            <EyeOff className="w-3 h-3" />
            <span>
              {hud.isHiding ? 'Concealed in Aparador' : 'Hidden in Tall Cogon Grass'}
            </span>
          </div>
        )}

        {hud.isIsolated && !hud.downed && !hud.isSpirit && (
          <div className="pt-1 border-t border-[#3a1f1f] text-[10px] text-[#f87171]">
            Isolated — stay with squad!
          </div>
        )}

        {/* v3.0 Toolbelt: Flashlight Battery, Spare D-Cells, Gasera, Polaroid, Radio */}
        <div className="pt-1 border-t border-[#1e1b18] space-y-1 text-[10px]">
          <div className="flex items-center justify-between text-[#a8a29e]">
            <span>Battery {Math.round(hud.batteryLevel ?? 100)}%</span>
            <span className="font-mono-code text-[#d6d0c4]">
              {hud.batteriesHeld ?? 0} D-Cell [R]
            </span>
          </div>
          <div className="h-1 w-full bg-[#1c1917] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-100 ${
                (hud.batteryLevel ?? 100) < 20 ? 'bg-[#f59e0b]' : 'bg-[#fde68a]'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.batteryLevel ?? 100))}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[#9c9287]">
            {hud.hasGasera && (
              <span className={hud.gaseraOn ? 'text-[#fbbf24]' : ''}>
                Gasera [G] {hud.gaseraOn ? 'On' : 'Off'}
              </span>
            )}
            {hud.hasPolaroid && (
              <span className="text-[#cbd5e1]">
                Polaroid [P] {hud.polaroidFilm ?? 0}
              </span>
            )}
            {isMultiplayer && (
              <span className={hud.radioActive ? 'text-[#34d399]' : ''}>
                <Radio className="inline w-3 h-3 mr-0.5" />
                [T] {Math.round(hud.radioBattery ?? 100)}%
              </span>
            )}
          </div>
          {hud.creakAlert && (
            <div className="text-[#f87171]">Loud step! Crouch [C] to stay quiet</div>
          )}
        </div>
      </div>

      {/* Bottom-Right: Non-blocking Voice Toast + Mic/Radio Toggle, Controls & Notes */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2 pointer-events-none">
        {isMultiplayer && voiceToast && (
          <div className="px-3 py-1.5 bg-[#110e0c]/95 border border-[#4a3528] text-[11px] text-[#f5e7d0] shadow-lg max-w-xs text-right">
            {voiceToast}
          </div>
        )}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          {isMultiplayer && onToggleVoice && (
            <button
              type="button"
              onClick={onToggleVoice}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs transition-colors cursor-pointer ${
                hud.radioActive
                  ? 'bg-[#2a1f08]/92 border-[#f59e0b] text-[#fde68a]'
                  : voiceEnabled
                    ? 'bg-[#0c261c]/90 border-[#10b981] text-[#a7f3d0]'
                    : 'bg-[#09090a]/85 border-[#24201c] text-[#a8a29e] hover:text-white'
              }`}
              title="Toggle Proximity Voice Chat [V] · Hold [T] for Walkie-Talkie"
            >
              {hud.radioActive ? (
                <Radio className="w-3.5 h-3.5" />
              ) : voiceEnabled ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              <span>
                {hud.radioActive ? 'Radio TX' : voiceEnabled ? 'Mic On' : 'Muted'}
              </span>
              <span className="text-[10px] font-mono-code opacity-80">
                · [T] Radio
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowJournal((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#09090a]/85 hover:bg-[#171412] border border-[#24201c] text-xs text-[#d6d0c4] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d97706]" />
            <span>Notes ({progress.diariesRead.length}/8)</span>
          </button>

          <div className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 bg-[#09090a]/80 border border-[#24201c] text-[10px] text-[#8f877d]">
            <span>C Crouch</span>
            <span aria-hidden="true">·</span>
            <span>U Unstuck</span>
            <span aria-hidden="true">·</span>
            <span>Z / RMB Zoom</span>
            {isMultiplayer && (
              <>
                <span aria-hidden="true">·</span>
                <span>Q Ping</span>
                <span aria-hidden="true">·</span>
                <span>V Mic</span>
                <span aria-hidden="true">·</span>
                <span>T Radio</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Esc Menu</span>
          </div>
        </div>
      </div>

      {/* Downed Crawl / Haunted Spectator Spirit Banner */}
      {hud.isSpirit && !progress.endingTriggered && (
        <div className="fixed inset-x-0 top-16 flex justify-center">
          <div className="px-5 py-2.5 bg-[#0a1420]/90 border border-[#38bdf8]/70 text-xs text-[#bae6fd]">
            Spirit Mode — Glide freely · Press [SPACE] to chime warning
            {hud.spiritCooldown && hud.spiritCooldown > 0
              ? ` (${Math.ceil(hud.spiritCooldown)}s)`
              : ' (Ready)'}
          </div>
        </div>
      )}
      {hud.downed && !hud.isSpirit && !progress.endingTriggered && (
        <div className="fixed inset-x-0 top-16 flex justify-center">
          <div className="px-5 py-2.5 bg-[#1a0909]/92 border border-[#7f1d1d] text-xs text-[#fecaca]">
            You are downed — crawl toward light! Revive window:{' '}
            <span className="font-mono-code font-semibold">
              {Math.ceil(hud.downedTimeLeft ?? 45)}s
            </span>
          </div>
        </div>
      )}

      {/* Subtitles, Whispers, Sepia Note Reader, 4-Dial Locks, Brazier Offering */}
      <DialogueUI
        activeSubtitle={activeSubtitle}
        activeWhisper={activeWhisper}
        activeNote={hud.activeDiary}
        readNoteIds={progress.diariesRead}
        studyLockOpen={hud.studyLockOpen}
        trapdoorLockOpen={hud.trapdoorLockOpen}
        brazierChoiceOpen={hud.brazierChoiceOpen}
        onCloseNote={onCloseDiary}
        onSelectNote={onOpenDiary}
        onCloseStudyLock={onCloseStudyLock}
        onSubmitStudyLock={onSubmitStudyLock}
        onCloseTrapdoorLock={onCloseTrapdoorLock}
        onSubmitTrapdoorLock={onSubmitTrapdoorLock}
        onCloseBrazierChoice={onCloseBrazierChoice}
        onSubmitBrazierChoice={onSubmitBrazierChoice}
        onDialClick={onDialClick}
      />

      {/* Interactive Branching NPC Dialogue Modal */}
      {hud.activeNpcId && !paused && (
        <NPCModal
          npcId={hud.activeNpcId}
          askedQuestionIds={progress.askedNpcQuestions}
          onAskQuestion={onAskNpcQuestion}
          onClose={onCloseNpcModal}
        />
      )}

      {/* Collected 1984 Documents Drawer */}
      {showJournal && !modalOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070809]/85 pointer-events-auto">
          <div className="w-full max-w-lg bg-[#12100e] border border-[#2c2723] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#24201c] pb-3">
              <h2 className="font-display text-base tracking-[0.12em] text-[#f5f0e6]">
                1984 San Isidro Documents & Clues
              </h2>
              <button
                type="button"
                onClick={() => setShowJournal(false)}
                className="p-1.5 text-[#a8a29e] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
              {DIARY_ENTRIES.map((entry) => {
                const found = progress.diariesRead.includes(entry.id);
                return (
                  <div
                    key={entry.id}
                    className="p-3 bg-[#0c0b0a] border border-[#24201c] flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#e7e2d5]">
                        {found ? entry.title : `Unfound Document 0${entry.number}`}
                      </p>
                      <p className="text-[11px] text-[#8f877d] mt-0.5">{entry.location}</p>
                    </div>
                    {found && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowJournal(false);
                          onOpenDiary(entry);
                        }}
                        className="px-3 py-1.5 text-xs border border-[#3a3129] text-[#f5f0e6] hover:border-[#d97706] cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* In-Engine Cinematic Cutscene Letterbox, Subtitles & [Space] Skip */}
      {hud.cutscene && (
        <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
          {/* Fade-in / fade-out veil */}
          {hud.cutscene.fadeOpacity > 0.01 && (
            <div
              className="fixed inset-0 bg-black pointer-events-none"
              style={{ opacity: Math.min(1, Math.max(0, hud.cutscene.fadeOpacity)) }}
            />
          )}
          {/* Top Letterbox Bar */}
          <div className="relative w-full h-[12vh] min-h-[56px] bg-black flex items-end justify-center pb-3">
            {hud.cutscene.title && (
              <span className="font-display text-xs tracking-[0.26em] text-[#d6c7ab]/85 uppercase">
                {hud.cutscene.title}
              </span>
            )}
          </div>
          {/* Bottom Letterbox Bar + Subtitles + Skip Button */}
          <div className="relative w-full h-[16vh] min-h-[96px] bg-black flex flex-col items-center justify-center px-6 text-center">
            {hud.cutscene.english && (
              <div className="max-w-2xl space-y-1">
                {hud.cutscene.speaker && (
                  <p className="font-display text-[10px] tracking-[0.22em] text-[#d97706] uppercase">
                    {hud.cutscene.speaker}
                  </p>
                )}
                {hud.cutscene.tagalog && (
                  <p className="text-xs italic text-[#b5aa99] leading-snug">
                    {hud.cutscene.tagalog}
                  </p>
                )}
                <p className="text-sm font-medium text-[#f5f0e6] leading-snug">
                  {hud.cutscene.english}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onSkipCutscene}
              className="pointer-events-auto cursor-pointer absolute right-5 bottom-4 px-3 py-1.5 bg-[#121110]/90 hover:bg-[#1f1c18] border border-[#3a3129] text-[11px] font-mono-code text-[#e7e2d5] tracking-wider transition-colors"
            >
              [Space] Skip
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen 512x512 Procedural Canvas Portrait Jumpscare + Chromatic Split + Hard-Light Flash */}
      {hud.jumpscareEntity && (() => {
        const portraitUrl = getJumpscarePortraitDataUrl(hud.jumpscareEntity);
        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040202]/96 pointer-events-none overflow-hidden">
            {/* Hard-light desaturated/crimson flash layer */}
            <div
              className="fixed inset-0 jumpscare-flash"
              style={{
                mixBlendMode: 'hard-light',
                background:
                  'radial-gradient(circle at center, rgba(220, 210, 200, 0.45) 0%, rgba(145, 18, 22, 0.78) 65%, rgba(10, 2, 2, 0.95) 100%)',
              }}
            />
            {/* Chromatic Aberration Red/Cyan Ghost Splits + Primary Portrait */}
            <div className="relative w-[92vmin] h-[92vmin] jumpscare-active">
              <img
                src={portraitUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-contain opacity-45"
                style={{
                  transform: 'translate(-12px, 4px) scale(1.03)',
                  filter: 'sepia(1) hue-rotate(-52deg) saturate(3.2) contrast(1.6)',
                  mixBlendMode: 'screen',
                }}
              />
              <img
                src={portraitUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-contain opacity-38"
                style={{
                  transform: 'translate(11px, -3px) scale(1.02)',
                  filter: 'sepia(1) hue-rotate(155deg) saturate(2.6) contrast(1.5)',
                  mixBlendMode: 'screen',
                }}
              />
              <img
                src={portraitUrl}
                alt=""
                draggable={false}
                className="relative w-full h-full object-contain"
              />
            </div>
            {/* High-intensity film grain spike */}
            <div className="fixed inset-0 jumpscare-grain-spike opacity-75" />
          </div>
        );
      })()}

      {/* Pause Menu Overlay */}
      {paused && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070809]/88 pointer-events-auto">
          <div className="w-full max-w-md bg-[#11100f] border border-[#2c2723] p-6 space-y-6">
            <div className="border-b border-[#24201c] pb-4">
              <h2 className="font-display text-2xl tracking-[0.16em] text-[#f5f0e6]">Paused</h2>
              <p className="text-xs text-[#8f877d] mt-1">{hud.zoneName}</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#c7bfb4]">
                <span>Master Audio</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#2c2723] hover:border-[#dc2626] text-[#e7e2d5] cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#ef4444]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>{muted ? 'Muted' : 'Enabled'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#c7bfb4]">
                  <span>Audio Volume</span>
                  <span className="font-mono-code">{Math.round(volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="w-full accent-[#dc2626]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#c7bfb4]">
                  <span>Mouse Sensitivity</span>
                  <span className="font-mono-code">{(sensitivity * 1000).toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.0008}
                  max={0.005}
                  step={0.0002}
                  value={sensitivity}
                  onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                  className="w-full accent-[#dc2626]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#24201c]">
              <button
                type="button"
                onClick={onLeaveGame}
                className="px-4 py-2.5 text-xs text-[#ef4444] hover:text-white hover:bg-[#7f1d1d] border border-[#3a2222] transition-colors cursor-pointer"
              >
                Leave Barrio
              </button>
              <button
                type="button"
                onClick={onResume}
                className="px-6 py-2.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Resume
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
