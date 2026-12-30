import type { EntityType, StoryAct, StoryStage } from './types';

export type EscalationMode =
  | 'dormant'
  | 'scripted'
  | 'stalk'
  | 'hunt'
  | 'active_chase'
  | 'courtyard'
  | 'clearing'
  | 'frozen';

export interface EntityGateInput {
  type: EntityType;
  act: StoryAct;
  stage: StoryStage;
  playerZ: number;
  crestsPlaced: number; // 0..3
  houseBlackout: boolean;
  chapelHoldoutActive: boolean;
  falseVictoryTriggered: boolean;
  dawnBreaking: boolean;
  endingTriggered: boolean;
  dualThreatActive?: boolean;
}

export interface EntityGateResult {
  active: boolean;
  mode: EscalationMode;
  speedMultiplier: number;
  hearingMultiplier: number;
  retreatOnHighSanityStare: boolean;
  forceChasePressure: boolean;
}

/**
 * Strict 5-Act Progress-Gated Escalation Director.
 * Ensures zero premature monster camping in Act I/II, clean narrative pacing in Act III,
 * courtyard-only Manananggal in Act IV, Lola Soling-triggered Tikbalang ambush, and
 * instant freeze/dissolve on any Ending.
 */
export function evaluateEntityGate(input: EntityGateInput): EntityGateResult {
  if (input.endingTriggered || input.dawnBreaking) {
    return {
      active: false,
      mode: 'frozen',
      speedMultiplier: 0,
      hearingMultiplier: 0,
      retreatOnHighSanityStare: false,
      forceChasePressure: false,
    };
  }

  // ACT I — Cold Open Trap: zero roaming monsters (scripted tension only)
  if (input.act === 1) {
    return {
      active: false,
      mode: 'dormant',
      speedMultiplier: 0,
      hearingMultiplier: 0,
      retreatOnHighSanityStare: false,
      forceChasePressure: false,
    };
  }

  // ACT II — Three Witnesses: Elena scripted ONLY during Chapel Bell holdout
  if (input.act === 2) {
    if (input.type === 'kaperosa' && input.chapelHoldoutActive) {
      return {
        active: true,
        mode: 'scripted',
        speedMultiplier: 0.92,
        hearingMultiplier: 1.0,
        retreatOnHighSanityStare: true,
        forceChasePressure: false,
      };
    }
    return {
      active: false,
      mode: 'dormant',
      speedMultiplier: 0,
      hearingMultiplier: 0,
      retreatOnHighSanityStare: false,
      forceChasePressure: false,
    };
  }

  // ACT III — 1924 Memory Shift inside Bahay na Bato
  if (input.act === 3) {
    if (input.type === 'kaperosa') {
      if (input.houseBlackout) {
        // Basement betrayal solved: despawn Elena, awaken Manananggal
        return {
          active: false,
          mode: 'dormant',
          speedMultiplier: 0,
          hearingMultiplier: 0,
          retreatOnHighSanityStare: false,
          forceChasePressure: false,
        };
      }
      if (input.crestsPlaced <= 0) {
        // Dormant on house entry until first crest is slotted
        return {
          active: false,
          mode: 'dormant',
          speedMultiplier: 0,
          hearingMultiplier: 0,
          retreatOnHighSanityStare: false,
          forceChasePressure: false,
        };
      }
      if (input.crestsPlaced === 1) {
        // Crest 1 -> STALK: quietly follows behind walls, retreats on high-sanity stare
        return {
          active: true,
          mode: 'stalk',
          speedMultiplier: 0.78,
          hearingMultiplier: 0.85,
          retreatOnHighSanityStare: true,
          forceChasePressure: false,
        };
      }
      if (input.crestsPlaced === 2) {
        // Crest 2 -> HUNT: actively patrols player's floor, reacts to sprint/creaks/radio
        return {
          active: true,
          mode: 'hunt',
          speedMultiplier: 1.02,
          hearingMultiplier: 1.25,
          retreatOnHighSanityStare: false,
          forceChasePressure: false,
        };
      }
      // Crest 3 -> Full Active Chase across both floors until basement blackout
      return {
        active: true,
        mode: 'active_chase',
        speedMultiplier: 1.14,
        hearingMultiplier: 1.4,
        retreatOnHighSanityStare: false,
        forceChasePressure: true,
      };
    }

    if (input.type === 'manananggal') {
      if (input.houseBlackout) {
        return {
          active: true,
          mode: 'courtyard',
          speedMultiplier: 1.0,
          hearingMultiplier: 1.1,
          retreatOnHighSanityStare: false,
          forceChasePressure: false,
        };
      }
      return {
        active: false,
        mode: 'dormant',
        speedMultiplier: 0,
        hearingMultiplier: 0,
        retreatOnHighSanityStare: false,
        forceChasePressure: false,
      };
    }

    return {
      active: false,
      mode: 'dormant',
      speedMultiplier: 0,
      hearingMultiplier: 0,
      retreatOnHighSanityStare: false,
      forceChasePressure: false,
    };
  }

  // ACT IV — Monsoon Courtyard & False Victory Bamboo Maze
  if (input.act === 4) {
    if (input.type === 'manananggal') {
      // Strictly Courtyard only — deactivates entering bamboo treeline (z < -31)
      const inCourtyard = input.stage === 'ch6_courtyard' && input.playerZ >= -31.5;
      return {
        active: inCourtyard,
        mode: inCourtyard ? 'courtyard' : 'dormant',
        speedMultiplier: 1.06,
        hearingMultiplier: 1.2,
        retreatOnHighSanityStare: false,
        forceChasePressure: false,
      };
    }
    if (input.type === 'tikbalang') {
      // Awakens ONLY after Lola Soling triggers the False Victory ambush at the exit gate
      const active = input.falseVictoryTriggered || Boolean(input.dualThreatActive && input.playerZ < -38);
      return {
        active,
        mode: active ? 'hunt' : 'dormant',
        speedMultiplier: 1.12,
        hearingMultiplier: 1.35,
        retreatOnHighSanityStare: false,
        forceChasePressure: input.falseVictoryTriggered,
      };
    }
    return {
      active: false,
      mode: 'dormant',
      speedMultiplier: 0,
      hearingMultiplier: 0,
      retreatOnHighSanityStare: false,
      forceChasePressure: false,
    };
  }

  // ACT V — Giant Balete Clearing: Elena + Tikbalang converge on clearing perimeter
  if (input.type === 'kaperosa' || input.type === 'tikbalang') {
    return {
      active: true,
      mode: 'clearing',
      speedMultiplier: 1.08,
      hearingMultiplier: 1.35,
      retreatOnHighSanityStare: false,
      forceChasePressure: true,
    };
  }

  return {
    active: false,
    mode: 'dormant',
    speedMultiplier: 0,
    hearingMultiplier: 0,
    retreatOnHighSanityStare: false,
    forceChasePressure: false,
  };
}
