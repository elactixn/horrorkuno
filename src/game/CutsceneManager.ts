import * as THREE from 'three';
import type { CutsceneHudState, CutsceneId } from './types';

export interface CutsceneSubtitleLine {
  startSec: number;
  endSec: number;
  speaker: string;
  tagalog?: string;
  english: string;
}

export interface CutsceneTickResult {
  active: boolean;
  cameraPos: THREE.Vector3;
  cameraLook: THREE.Vector3;
  fov: number;
  hud: CutsceneHudState | null;
  justEndedId?: CutsceneId;
  events: string[];
}

const CUTSCENE_DURATIONS: Record<CutsceneId, number> = {
  intro_ride: 16.5,
  red_windows: 6.0,
  memory_shift_1924: 6.8,
  sixty_year_hour: 7.4,
};

const INTRO_LINES: CutsceneSubtitleLine[] = [
  {
    startSec: 0.9,
    endSec: 4.1,
    speaker: 'Manong (Driver)',
    tagalog: '“Sigurado ba kayo rito? Walang masyadong bumababa sa San Isidro paglampas ng alas-diyes.”',
    english: 'Are you sure about this? Nobody goes down to San Isidro past ten.',
  },
  {
    startSec: 4.3,
    endSec: 7.0,
    speaker: 'Passenger',
    tagalog: '“Oo, Manong—may kukunin lang kaming lumang gamit ni Lola.”',
    english: 'Yeah, Manong—we just need to pick up some of Grandma’s old things.',
  },
  {
    startSec: 7.2,
    endSec: 10.6,
    speaker: 'Manong (Driver)',
    tagalog: '“Ilang taon nang tahimik ’yang lugar na ’yan... hanggang nitong nakaraang linggo.”',
    english: 'That place has been quiet for years... until this past week.',
  },
  {
    startSec: 11.4,
    endSec: 14.3,
    speaker: 'Manong (Driver)',
    tagalog: '“Hanggang dito na lang ako. Mag-ingat kayo... huwag kayong magpapagabi nang husto.”',
    english: 'This is as far as I go. Be careful... don’t stay out too late.',
  },
];

const RED_WINDOWS_LINES: CutsceneSubtitleLine[] = [
  {
    startSec: 0.6,
    endSec: 5.4,
    speaker: 'Barrio San Isidro',
    tagalog: '“May nakatingin sa itaas ng puting bahay.”',
    english: 'Two upper casement windows bleed crimson light through the rain.',
  },
];

const MEMORY_SHIFT_LINES: CutsceneSubtitleLine[] = [
  {
    startSec: 0.7,
    endSec: 3.8,
    speaker: 'Foyer · 1924',
    tagalog: '“Bumalik ang gabi ng kasal ni Elena...”',
    english: 'The heavy doors slam shut behind you. Warm candles flicker up the grand staircase.',
  },
  {
    startSec: 4.0,
    endSec: 6.4,
    speaker: '[Whisper]',
    tagalog: '“Huwag kang lilingon...”',
    english: 'Every flame snaps out at once.',
  },
];

const SIXTY_YEAR_LINES: CutsceneSubtitleLine[] = [
  {
    startSec: 0.6,
    endSec: 3.8,
    speaker: 'Lola Soling Cruz',
    tagalog: '“Animnapung taon na ngayong gabi, apo.”',
    english: 'Sixty years ends tonight beneath these roots.',
  },
  {
    startSec: 4.0,
    endSec: 7.0,
    speaker: 'Balete Clearing',
    tagalog: '“Sunugin ang tanso, isara ang tarangkahan, o sambitin ang tunay niyang pangalan.”',
    english: 'Burn the founders’ brass, lock the gate behind yourself, or speak Elena’s true name.',
  },
];

function getLines(id: CutsceneId): CutsceneSubtitleLine[] {
  switch (id) {
    case 'intro_ride':
      return INTRO_LINES;
    case 'red_windows':
      return RED_WINDOWS_LINES;
    case 'memory_shift_1924':
      return MEMORY_SHIFT_LINES;
    case 'sixty_year_hour':
      return SIXTY_YEAR_LINES;
  }
}

function getTitle(id: CutsceneId): string {
  switch (id) {
    case 'intro_ride':
      return 'ACT I — THE RIDE TO SAN ISIDRO';
    case 'red_windows':
      return 'THE RED WINDOWS AWAKEN';
    case 'memory_shift_1924':
      return 'THE 1924 MEMORY SHIFT';
    case 'sixty_year_hour':
      return 'ACT V — THE SIXTY-YEAR HOUR';
  }
}

/**
 * Real-time in-engine 3D cinematic camera & subtitle controller (zero TTS).
 * Smoothly blends camera keyframes, tracks one-shot audio/lighting cues,
 * and emits compact events consumed by SceneManager & HUD.
 */
export class CutsceneManager {
  private activeId: CutsceneId | null = null;
  private elapsed = 0;
  private firedEvents = new Set<string>();
  private readonly _pos = new THREE.Vector3();
  private readonly _look = new THREE.Vector3();

  public isPlaying(): boolean {
    return this.activeId !== null;
  }

  public getActiveId(): CutsceneId | null {
    return this.activeId;
  }

  public getElapsed(): number {
    return this.elapsed;
  }

  public getDuration(): number {
    return this.activeId ? CUTSCENE_DURATIONS[this.activeId] : 0;
  }

  public play(id: CutsceneId): void {
    this.activeId = id;
    this.elapsed = 0;
    this.firedEvents.clear();
  }

  public skip(): CutsceneId | null {
    const id = this.activeId;
    this.activeId = null;
    this.elapsed = 0;
    this.firedEvents.clear();
    return id;
  }

  public reset(): void {
    this.activeId = null;
    this.elapsed = 0;
    this.firedEvents.clear();
  }

  private fireOnce(tag: string, atSec: number, out: string[]): void {
    if (this.elapsed >= atSec && !this.firedEvents.has(tag)) {
      this.firedEvents.add(tag);
      out.push(tag);
    }
  }

  public update(dt: number): CutsceneTickResult {
    const events: string[] = [];
    if (!this.activeId) {
      return {
        active: false,
        cameraPos: this._pos,
        cameraLook: this._look,
        fov: 72,
        hud: null,
        events,
      };
    }

    const id = this.activeId;
    const dur = CUTSCENE_DURATIONS[id];
    this.elapsed += dt;

    let fov = 60;
    let fadeOpacity = 0;
    if (this.elapsed < 0.6) fadeOpacity = 1 - this.elapsed / 0.6;
    else if (this.elapsed > dur - 0.75) fadeOpacity = Math.min(1, (this.elapsed - (dur - 0.75)) / 0.75);

    if (id === 'intro_ride') {
      // One-shot cues synced to Manong's arrival & departure
      this.fireOnce('intro_engine_idle', 0.2, events);
      this.fireOnce('intro_brake_hiss', 10.2, events);
      this.fireOnce('intro_door_click', 11.1, events);
      this.fireOnce('intro_jeep_leave', 13.8, events);
      this.fireOnce('intro_bell_toll', 14.9, events);
      this.fireOnce('intro_flood_seal', 15.1, events);

      const t = Math.min(1, this.elapsed / dur);
      if (this.elapsed < 10.8) {
        // First-person passenger view inside moving jeepney cruising toward the archway
        const cruiseT = Math.min(1, this.elapsed / 10.8);
        const eased = 1 - Math.pow(1 - cruiseT, 2.2);
        const bumpY = Math.sin(this.elapsed * 9.5) * 0.025 * (1 - cruiseT * 0.85);
        const swayX = Math.sin(this.elapsed * 2.1) * 0.03 * (1 - cruiseT * 0.8);
        const zRig = THREE.MathUtils.lerp(78.0, 53.3, eased);
        this._pos.set(0.38 + swayX, 1.48 + bumpY, zRig + 0.72);
        this._look.set(-0.08 + swayX * 0.4, 1.24, zRig - 10.0);
        fov = 62;
      } else if (this.elapsed < 13.9) {
        // Stepping out onto the wet bridge beside the idling jeepney facing Manong/Archway
        const stepT = Math.min(1, (this.elapsed - 10.8) / 1.4);
        const s = stepT * stepT * (3 - 2 * stepT);
        this._pos.set(THREE.MathUtils.lerp(0.38, -0.55, s), THREE.MathUtils.lerp(1.48, 1.66, s), THREE.MathUtils.lerp(54.02, 53.4, s));
        this._look.set(THREE.MathUtils.lerp(-0.08, 0.4, s), THREE.MathUtils.lerp(1.24, 1.65, s), THREE.MathUtils.lerp(43.3, 44.0, s));
        fov = THREE.MathUtils.lerp(62, 68, s);
      } else {
        // Turn slightly to watch the jeepney's red taillights disappear into the bridge fog, then look back toward the gate
        const turnT = Math.min(1, (this.elapsed - 13.9) / 2.6);
        const lookZ = turnT < 0.65 ? THREE.MathUtils.lerp(44.0, 74.0, turnT / 0.65) : THREE.MathUtils.lerp(74.0, 42.0, (turnT - 0.65) / 0.35);
        const lookX = turnT < 0.65 ? 2.15 : THREE.MathUtils.lerp(2.15, 0, (turnT - 0.65) / 0.35);
        this._pos.set(-0.55, 1.66, 53.4);
        this._look.set(lookX, 1.55, lookZ);
        fov = THREE.MathUtils.lerp(68, 72, t);
      }
    } else if (id === 'red_windows') {
      this.fireOnce('rw_thunder', 1.4, events);
      this.fireOnce('rw_red_on', 1.85, events);
      this.fireOnce('rw_whisper', 3.4, events);
      const t = Math.min(1, this.elapsed / dur);
      const ease = t * t * (3 - 2 * t);
      this._pos.set(THREE.MathUtils.lerp(-3.5, 1.2, ease), THREE.MathUtils.lerp(3.2, 5.1, ease), THREE.MathUtils.lerp(27.5, 22.8, ease));
      this._look.set(2.2, 6.2, 13.5);
      fov = THREE.MathUtils.lerp(56, 48, ease);
    } else if (id === 'memory_shift_1924') {
      this.fireOnce('ms_door_slam', 0.25, events);
      this.fireOnce('ms_piano', 0.9, events);
      this.fireOnce('ms_candles_out', 4.35, events);
      this.fireOnce('ms_whisper', 4.55, events);
      const t = Math.min(1, this.elapsed / dur);
      const ease = t * t * (3 - 2 * t);
      this._pos.set(THREE.MathUtils.lerp(0, 1.6, ease), THREE.MathUtils.lerp(1.75, 2.35, ease), THREE.MathUtils.lerp(11.4, 6.2, ease));
      this._look.set(3.1, THREE.MathUtils.lerp(2.6, 5.05, ease), -6.2);
      fov = THREE.MathUtils.lerp(60, 50, ease);
    } else {
      // sixty_year_hour: slow orbit around Lola Soling beneath the Balete roots
      this.fireOnce('syh_lightning', 2.2, events);
      this.fireOnce('syh_bell', 0.4, events);
      const t = Math.min(1, this.elapsed / dur);
      const ang = -0.85 + t * 1.75;
      const r = THREE.MathUtils.lerp(7.2, 5.8, t);
      this._pos.set(Math.sin(ang) * r, 2.2 + Math.sin(t * Math.PI) * 1.1, -64.5 + Math.cos(ang) * r);
      this._look.set(-0.6, 1.85, -65.2);
      fov = 56;
    }

    const lines = getLines(id);
    const activeLine = lines.find((l) => this.elapsed >= l.startSec && this.elapsed <= l.endSec);

    if (this.elapsed >= dur) {
      const finishedId = this.activeId;
      this.activeId = null;
      this.elapsed = 0;
      this.firedEvents.clear();
      return {
        active: false,
        cameraPos: this._pos,
        cameraLook: this._look,
        fov: 72,
        hud: null,
        justEndedId: finishedId,
        events,
      };
    }

    return {
      active: true,
      cameraPos: this._pos,
      cameraLook: this._look,
      fov,
      hud: {
        id,
        title: getTitle(id),
        speaker: activeLine?.speaker,
        tagalog: activeLine?.tagalog,
        english: activeLine?.english,
        fadeOpacity,
      },
      events,
    };
  }
}
