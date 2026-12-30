import type {
  EndingDefinition,
  EndingId,
  StorySubtitleEvent,
  WorldActionPayload,
  WorldProgressState,
} from './types';
import { getChapterIntroSubtitle, getStoryBeatSubtitle, STORY_NOTES } from './DialogueData';

const STORAGE_KEY = 'balete_unlocked_endings_v1';

export const DIARY_ENTRIES = STORY_NOTES;

export const ENDINGS_CATALOG: EndingDefinition[] = [
  {
    id: 'ritual_complete',
    number: 1,
    title: 'Dawn Over San Isidro',
    tagalogSubtitle: 'Bukang-Liwayway sa San Isidro',
    summary: 'Burned the three founding patriarchs’ relics and blessed incense while refusing the forged Cracked Eye, letting San Isidro sink so the dead may rest.',
    epilogue:
      'As the three genuine brass anting-anting and blessed incense flare inside the stone brazier, the 1924 blood pact snaps like wet cord. Beneath the gnarled Balete roots, the river rises quietly over the old stone walls of San Isidro—washing away Don Aurelio’s estate, Mendoza’s seal, and Captain Bautista’s ledger. The dead no longer owe the soil a name. Above the floodwater, amber dawn breaks clean over the ridge.',
    hint: 'Consecrate the 3 true brass amulets and 3 Blessed Incense Sticks at the Balete Brazier (do NOT burn the Cracked Eye), then cross the Dawn Gate.',
    tone: 'dawn',
  },
  {
    id: 'the_sacrifice',
    number: 2,
    title: 'The Sacrifice',
    tagalogSubtitle: 'Ang Naiwan sa Tarangkahan',
    summary: 'Paid the expired 1924 pact yourself—sealing the iron gate from inside so the others could outrun the Tikbalang.',
    epilogue:
      'Sixty years to the hour, the Matanda sa Punso demanded a living debt. You wrench the rusted Iron Gate Lever downward as cloven hooves tear through the red-ribboned mud. The wrought-iron bars slam shut behind your shoulders, binding the beast to your side of the grove while your friends stumble onto the provincial highway. In the rain, your flashlight rests upright until the sky turns silver.',
    hint: 'In Chapter 8 at the Balete Clearing, pull the Iron Gate Lever to lock the clearing from the inside.',
    tone: 'tragic',
  },
  {
    id: 'mimics_vessel',
    number: 3,
    title: "The Mimic's Vessel",
    tagalogSubtitle: 'Salamat sa Bagong Katawan',
    summary: 'Bad Ending — Burned Father Mateo’s forged Cracked Eye bark inside the brazier, handing Elena the living vessel she was promised in 1954.',
    epilogue:
      'Black embers erupt the instant the Cracked Eye splits inside the brazier. Father Mateo’s trembling 1954 confession comes roaring back too late: carved from drowned Balete bark to hush the truth, it was never a ward—it was a latch. Cold river water pours up your throat as the storm stops breathing and Elena whispers inside your ribs: "Salamat sa bagong katawan."',
    hint: 'Take the fake Cracked Eye from the locked balcony case and include it inside the Balete Cleansing Brazier.',
    tone: 'cursed',
  },
  {
    id: 'abandoned',
    number: 4,
    title: 'Abandoned',
    tagalogSubtitle: 'Iniwan sa Dilim',
    summary: 'Fled down the provincial road while the 1924 pact collapsed behind you, leaving Lola Soling alone beneath the Balete.',
    epilogue:
      'You slip past the rusted chains of the Side Road Exit and never turn back toward San Isidro. You live to see the sun dry the mud off your boots—yet every November 2, you wake smelling wet linen and hearing the muffled hum of a lullaby through your hallway floorboards. Somewhere behind you, the second-floor red capiz window is still lit.',
    hint: 'Turn back to the Side Road Exit along the south road and flee without lighting the Balete brazier.',
    tone: 'hollow',
  },
  {
    id: 'lost_in_fog',
    number: 5,
    title: 'Lost in the Fog',
    tagalogSubtitle: 'Nilamon ng Hamog',
    summary: 'The 60-year debt collected everyone before the brazier could burn or Elena’s name could be spoken.',
    epilogue:
      'Your flashlight beam narrows to a dying orange filament and goes dark. The wet bamboo stalks lean inward until every red ribbon loops back to the same drowned bend. Three paces behind your shoulder, heavy hooves pause—and Elena Santos tilts her broken neck toward the rain, whispering your name the way they once called hers.',
    hint: 'Lose all sanity, let the fog timer expire, or fall to Elena, the Manananggal, or the Tikbalang.',
    tone: 'consumed',
  },
  {
    id: 'secret_sampaguita',
    number: 6,
    title: 'The Sampaguita Crossing',
    tagalogSubtitle: 'Lihim na Pamamaalam (Secret Ending)',
    summary: 'Secret Ending — Gathered the 3 hidden white Sampaguita garlands and spoke Elena Santos’s real name to break the curse with forgiveness.',
    epilogue:
      'You kneel beside the sunken grave marker and lay three white sampaguita garlands across the mud. Softly, over the rain, you speak her true name: "Elena Santos—wala nang dapat magbayad." For the first time since November 2, 1924, she straightens her head. Her torn wedding veil lifts into silver mist, Lola Soling drops to her knees weeping in relief, and the Tikbalang lowers its skull beneath the quiet canopy as dawn rises over San Isidro.',
    hint: 'Find all 3 hidden Sampaguita garlands (Chapel back pew, Kitchen windowsill, Master Bedroom window) and offer them at Elena’s Grave Marker.',
    tone: 'peaceful',
  },
];

export function createInitialProgress(totalPlayers: number): WorldProgressState {
  const count = Math.max(1, totalPlayers);
  const requiredParts = count >= 6 ? 4 : count >= 4 ? 2 : 0;
  const requiredIncense = count >= 6 ? 5 : count >= 4 ? 4 : 3;
  const requiredSeals = count >= 6 ? 3 : count >= 2 ? 2 : 1;

  return {
    act: 1,
    chapter: 1,
    stage: 'ch1_bridge',

    watchFound: false,
    sariShutterOpen: false,
    boltCuttersFound: false,
    archwayCut: false,

    outpostKeyFound: false,
    matchboxFound: false,
    chapelCandlesLit: [],
    chapelKeyFound: false,
    chapelBellTriggered: false,
    chapelBellActive: false,
    chapelBellCompleted: false,
    chapelBellTimer: 0,
    wellBucketLowered: false,
    wellCompleted: false,
    fuelCanFound: false,
    tarnishedLocketFound: false,
    crankFuseFound: false,
    generatorRestored: false,
    houseDoorUnlocked: false,

    brassCrestFound: false,
    stairGateUnlocked: false,

    studyPlaqueSolved: false,
    amuletsCollected: [],
    hasFakeAmulet: false,
    discardedFakeAmulet: false,

    trapdoorUnlocked: false,
    altarUnlocked: false,
    scrollCollected: false,
    houseBlackout: false,
    backDoorUnlocked: false,

    backGateSwitches: [],
    courtyardCleared: false,

    incenseCollected: [],
    baleteEntered: false,

    shawlFound: false,
    ritualStepsDone: 0,
    ritualPoisoned: false,
    dawnBreaking: false,

    act1WarningHeard: false,
    floodSealedBehind: false,
    radioSilenced: false,
    witnessWatchDone: false,
    witnessChapelDone: false,
    witnessWellDone: false,
    wellCapizFlashDone: false,
    houseLockedIn: false,
    portraitExamined: false,
    crestsPlaced: 0,
    cellarWindowEscaped: false,
    falseVictoryTriggered: false,
    exitFlooded: false,

    requiredParts,
    extraPartsFound: [],
    requiredIncense,
    requiredSeals,
    stairSealsUnlocked: false,
    chapelHoldoutActive: false,
    chapelHoldoutRemaining: count >= 3 ? 45 : 18,
    basementGrateCranked: false,
    basementGrateProgress: 0,
    decoyItemsFound: [],
    brazierHoldProgress: 0,
    isolatedPlayerIds: [],

    sampaguitaCollected: [],
    diariesRead: [],
    askedNpcQuestions: [],
    sacrificePlayerName: null,
    fogTimerSeconds: count >= 6 ? 660 : count >= 4 ? 540 : 420,
    playersAlive: count,
    totalPlayers: count,
    endingTriggered: null,
    startedAt: Date.now(),
    runSeed: Math.floor(Math.random() * 999999) + 1,
    polaroidFound: false,
    playerStats: {},
  };
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getEndingById(id: EndingId): EndingDefinition {
  return ENDINGS_CATALOG.find((e) => e.id === id) ?? ENDINGS_CATALOG[0];
}

export function loadUnlockedEndings(): EndingId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is EndingId => ENDINGS_CATALOG.some((e) => e.id === x));
  } catch {
    return [];
  }
}

export function saveUnlockedEnding(id: EndingId): EndingId[] {
  const current = loadUnlockedEndings();
  if (!current.includes(id)) {
    const next = [...current, id];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    return next;
  }
  return current;
}

export interface ObjectiveView {
  stageLabel: string;
  primary: string;
  subtasks: { label: string; done: boolean; warning?: boolean }[];
}

export function getCurrentObjectives(progress: WorldProgressState): ObjectiveView {
  const sampTask =
    progress.sampaguitaCollected.length > 0
      ? [
          {
            label: `Hidden Sampaguita garlands (${progress.sampaguitaCollected.length}/3)`,
            done: progress.sampaguitaCollected.length >= 3,
          },
        ]
      : [];

  switch (progress.stage) {
    case 'ch1_bridge':
      return {
        stageLabel: 'Act I — The Wrong Arrival',
        primary: progress.boltCuttersFound
          ? 'The archway chain is rusted thin'
          : 'Silence the crackling radio — the shutter hides heavy iron',
        subtasks: [
          { label: 'Something brass ticks softly in the waiting shed', done: progress.watchFound },
          { label: 'Behind Mang Kiko’s shutter — ink still wet', done: progress.sariShutterOpen },
          { label: 'Cold bolt cutters leaning by the jars', done: progress.boltCuttersFound },
          { label: 'Break the chain on San Isidro’s archway', done: progress.archwayCut },
          ...sampTask,
        ],
      };

    case 'ch2_plaza': {
      const partsDone = progress.extraPartsFound.length >= progress.requiredParts;
      const dualGen = progress.totalPlayers >= 2;
      return {
        stageLabel: 'Act II — The Three Witnesses',
        primary: progress.chapelBellActive && !progress.chapelBellCompleted
          ? `The belfry answers (${Math.ceil(progress.chapelBellTimer)}s)`
          : progress.fuelCanFound && progress.crankFuseFound && partsDone
            ? dualGen
              ? 'Hold the fuel valve and crank together'
              : 'Feed the estate generator — wake the white house'
            : 'Three silences keep the white house locked',
        subtasks: [
          { label: 'The tanod desk holds a key to the dry well', done: progress.outpostKeyFound },
          {
            label: progress.chapelBellCompleted
              ? 'The bell went quiet — a key waits beneath the cross'
              : progress.chapelBellActive
                ? `Hold ground under the tolling bell (${Math.ceil(progress.chapelBellTimer)}s)`
                : `Three unlit tapers wait at the stone altar (${progress.chapelCandlesLit.length}/3)`,
            done: progress.chapelBellCompleted && progress.chapelKeyFound,
            warning: progress.chapelBellActive && !progress.chapelBellCompleted,
          },
          ...(progress.chapelBellCompleted
            ? [{ label: 'Chapel Bell survived', done: true }]
            : []),
          {
            label: progress.wellCompleted
              ? 'The bucket returned heavy with mud, fuel & silver'
              : 'A voice weeps beneath the dry well rope',
            done: progress.fuelCanFound,
          },
          { label: 'Tool shed workbench — crank & heavy fuse', done: progress.crankFuseFound },
          ...(progress.requiredParts > 0
            ? [
                {
                  label: `Relay Fuse Parts (${progress.extraPartsFound.length}/${progress.requiredParts})`,
                  done: partsDone,
                },
              ]
            : []),
          ...sampTask,
        ],
      };
    }

    case 'ch3_ground':
      return {
        stageLabel: 'Act III — The White House (1924)',
        primary: !progress.portraitExamined
          ? 'Someone has been standing in the parlor — inspect the portrait'
          : !progress.stairSealsUnlocked && progress.totalPlayers >= 2
            ? `Press ${progress.requiredSeals} brass floor seals together`
            : progress.brassCrestFound
              ? 'Fresh mud leads up the crimson runner'
              : 'The rice pot is still warm. Search the dining hall & pantry',
        subtasks: [
          { label: 'Something brass gleams in the warm kaldero', done: progress.amuletsCollected.includes('amulet_sun') },
          { label: 'A crest left behind in the servant’s pantry', done: progress.brassCrestFound },
          ...(progress.totalPlayers >= 2
            ? [
                {
                  label: `Simultaneous Brass Seals (${progress.requiredSeals} plates)`,
                  done: progress.stairSealsUnlocked,
                },
              ]
            : []),
          { label: 'Unlatch the grand staircase gate', done: progress.stairGateUnlocked },
          ...sampTask,
        ],
      };

    case 'ch4_upper':
      return {
        stageLabel: 'Act III — Elena’s Wedding Night',
        primary:
          progress.amuletsCollected.length >= 3
            ? 'The house holds its breath — descend to the cellar (1-9-2-4)'
            : 'Every room upstairs still waits for a bride who never arrived',
        subtasks: [
          { label: 'A silver crescent watches the cracked vanity mirror', done: progress.amuletsCollected.includes('amulet_moon') },
          { label: 'The study remembers the flood year (1924)', done: progress.amuletsCollected.includes('amulet_key') },
          ...(progress.hasFakeAmulet && !progress.discardedFakeAmulet
            ? [{ label: 'Carrying black Balete bark — DO NOT feed the fire', done: false, warning: true }]
            : []),
          ...sampTask,
        ],
      };

    case 'ch5_basement':
      return {
        stageLabel: 'Act III — Built Over the Mass Grave',
        primary: !progress.trapdoorUnlocked
          ? 'The cellar lock remembers the year the river rose (1-9-2-4)'
          : !progress.basementGrateCranked
            ? 'Force open the rusted iron grate'
            : !progress.altarUnlocked
              ? 'Return the three bloodlines’ brass to the stone'
              : 'Read Lola’s last letter — then run for the window',
        subtasks: [
          { label: 'Unlock cellar trapdoor (1-9-2-4)', done: progress.trapdoorUnlocked },
          { label: 'Crank open the iron cellar grate', done: progress.basementGrateCranked },
          { label: 'Set the three brass relics on the altar', done: progress.altarUnlocked },
          { label: 'Take Lola’s folded final letter', done: progress.scrollCollected },
          ...sampTask,
        ],
      };

    case 'ch6_courtyard':
      return {
        stageLabel: 'Act IV — Monsoon Courtyard',
        primary: `Two rusted gate switches (${progress.backGateSwitches.length}/2) — drop low in the grass`,
        subtasks: [
          { label: 'West courtyard latch', done: progress.backGateSwitches.includes('sw_left') },
          { label: 'East courtyard latch', done: progress.backGateSwitches.includes('sw_right') },
          { label: 'Slip past the iron into the bamboo', done: progress.courtyardCleared },
          ...sampTask,
        ],
      };

    case 'ch7_maze':
      return {
        stageLabel: 'Act IV — The Red-Ribbon Bamboo',
        primary: `Don’t trust familiar voices in the dark (${progress.incenseCollected.length}/${progress.requiredIncense} incense)`,
        subtasks: [
          {
            label: `Blessed Incense Sticks (${progress.incenseCollected.length}/${progress.requiredIncense})`,
            done: progress.incenseCollected.length >= progress.requiredIncense,
          },
          { label: 'Reach the roots where the road ends', done: progress.baleteEntered },
          ...sampTask,
        ],
      };

    case 'ch8_balete':
      return {
        stageLabel: 'Act V — The Sixty-Year Hour',
        primary:
          progress.ritualStepsDone >= 3
            ? 'Amber dawn breaks beyond the wrought iron'
            : progress.totalPlayers >= 2
              ? 'Hold the ritual circle together beneath the Balete'
              : 'Feed the brazier — or speak Elena’s name over white sampaguita',
        subtasks: [
          { label: 'Lola’s wool shawl lies damp beneath the roots', done: progress.shawlFound },
          {
            label: `Blessed Incense (${progress.incenseCollected.length}/${progress.requiredIncense})`,
            done: progress.incenseCollected.length >= progress.requiredIncense,
          },
          { label: `Cleansing Brazier (${progress.ritualStepsDone}/3)`, done: progress.ritualStepsDone >= 3 },
          ...(progress.sampaguitaCollected.length >= 3
            ? [{ label: 'Lay the 3 Sampaguita garlands at Elena’s marker', done: false }]
            : sampTask),
        ],
      };
  }
}

/**
 * Pure authoritative state reducer executed on Host (or local in Solo Mode).
 * Returns next state and strictly event-driven story subtitles.
 */
export function applyWorldAction(
  prev: WorldProgressState,
  action: WorldActionPayload
): { next: WorldProgressState; dialogue: StorySubtitleEvent | null } {
  if (prev.endingTriggered) return { next: prev, dialogue: null };

  const next: WorldProgressState = {
    ...prev,
    chapelCandlesLit: [...prev.chapelCandlesLit],
    amuletsCollected: [...prev.amuletsCollected],
    backGateSwitches: [...prev.backGateSwitches],
    incenseCollected: [...prev.incenseCollected],
    sampaguitaCollected: [...prev.sampaguitaCollected],
    diariesRead: [...prev.diariesRead],
    askedNpcQuestions: [...prev.askedNpcQuestions],
    extraPartsFound: [...prev.extraPartsFound],
    decoyItemsFound: [...prev.decoyItemsFound],
    isolatedPlayerIds: [...prev.isolatedPlayerIds],
  };

  let dialogue: StorySubtitleEvent | null = null;

  switch (action.kind) {
    case 'collect_watch':
      if (!next.watchFound) {
        next.watchFound = true;
        next.witnessWatchDone = true;
        dialogue = getStoryBeatSubtitle('watch_found', action.playerName);
      }
      break;

    case 'open_sari_shutter':
      if (!next.sariShutterOpen) {
        next.sariShutterOpen = true;
        dialogue = getStoryBeatSubtitle('shutter_open', action.playerName);
      }
      break;

    case 'collect_bolt_cutters':
      if (!next.boltCuttersFound) {
        next.boltCuttersFound = true;
        dialogue = getStoryBeatSubtitle('bolt_cutters', action.playerName);
      }
      break;

    case 'cut_archway':
      if (!next.archwayCut && next.boltCuttersFound) {
        next.archwayCut = true;
        next.act = 2;
        next.chapter = 2;
        next.stage = 'ch2_plaza';
        dialogue = getChapterIntroSubtitle(2);
      }
      break;

    case 'collect_outpost_key':
      if (!next.outpostKeyFound) {
        next.outpostKeyFound = true;
        dialogue = getStoryBeatSubtitle('outpost_key', action.playerName);
      }
      break;

    case 'collect_matchbox':
      if (!next.matchboxFound) {
        next.matchboxFound = true;
        dialogue = getStoryBeatSubtitle('matchbox_found', action.playerName);
      }
      break;

    case 'light_chapel_candle':
      if (next.matchboxFound && !next.chapelCandlesLit.includes(action.candleId)) {
        next.chapelCandlesLit.push(action.candleId);
        if (next.chapelCandlesLit.length >= 3 && !next.chapelBellTriggered && !next.chapelBellCompleted && !next.chapelBellActive) {
          next.chapelBellTriggered = true;
          next.chapelBellActive = true;
          next.chapelHoldoutActive = true;
          next.chapelBellTimer = 14;
          next.chapelHoldoutRemaining = 14;
          dialogue = {
            id: `chapel-holdout-${Date.now()}`,
            speaker: 'Old Chapel Bell',
            tagalogText: 'Huwag kayong aalis! Binubuksan ng kampana ang 1954 na lihim!',
            text: 'The iron bell tolls overhead — hold your ground for 14 seconds until the key drops!',
            style: 'narrative',
            durationMs: 4800,
          };
        } else {
          dialogue = getStoryBeatSubtitle('candle_lit', action.playerName, next.chapelCandlesLit.length);
        }
      }
      break;

    case 'complete_chapel_holdout':
      if (!next.chapelBellCompleted) {
        next.chapelBellCompleted = true;
        next.witnessChapelDone = true;
        next.chapelBellActive = false;
        next.chapelBellTimer = 0;
        next.chapelHoldoutActive = false;
        next.chapelHoldoutRemaining = 0;
        next.chapelKeyFound = true;
        dialogue = getStoryBeatSubtitle('chapel_key_scare', 'Chapel');
      }
      break;

    case 'lower_well_bucket':
      if (!next.wellCompleted) {
        next.wellBucketLowered = true;
        next.wellCompleted = true;
        next.witnessWellDone = true;
        next.wellCapizFlashDone = true;
        dialogue = getStoryBeatSubtitle('well_capiz_reveal', action.playerName);
      }
      break;

    case 'collect_fuel_can':
      if (next.wellBucketLowered && !next.fuelCanFound) {
        next.fuelCanFound = true;
        dialogue = getStoryBeatSubtitle('fuel_can', action.playerName);
      }
      break;

    case 'collect_locket':
      if (next.wellBucketLowered && !next.tarnishedLocketFound) {
        next.tarnishedLocketFound = true;
        dialogue = {
          id: `locket-${Date.now()}`,
          speaker: action.playerName,
          tagalogText: 'Medalyon ni Elena... basang-basa pa ng putik.',
          text: "Elena's Tarnished Locket recovered from the well ledge. Engraved inside: Nov. 2, 1924.",
          style: 'character',
          durationMs: 5200,
        };
      }
      break;

    case 'ask_npc':
      if (!next.askedNpcQuestions.includes(action.questionId)) {
        next.askedNpcQuestions.push(action.questionId);
      }
      break;

    case 'collect_crank_fuse':
      if (next.chapelKeyFound && !next.crankFuseFound) {
        next.crankFuseFound = true;
        dialogue = getStoryBeatSubtitle('crank_fuse', action.playerName);
      }
      break;

    case 'collect_extra_part':
      if (!next.extraPartsFound.includes(action.partId)) {
        next.extraPartsFound.push(action.partId);
        dialogue = {
          id: `part-${action.partId}`,
          speaker: action.playerName,
          tagalogText: `May piyesa pa (${next.extraPartsFound.length}/${next.requiredParts})...`,
          text: `${action.playerName} recovered a brass relay fuse (${next.extraPartsFound.length}/${next.requiredParts}).`,
          style: 'character',
          durationMs: 3200,
        };
      }
      break;

    case 'inspect_decoy':
      if (!next.decoyItemsFound.includes(action.decoyId)) {
        next.decoyItemsFound.push(action.decoyId);
        dialogue = {
          id: `decoy-${action.decoyId}`,
          speaker: action.playerName,
          tagalogText: 'Huwad ito—gawa sa kalawang at bulok na kahoy.',
          text: 'False lead! This relic is corroded and worthless—cross-check the notes before trusting your eyes.',
          style: 'whisper',
          durationMs: 4200,
        };
      }
      break;

    case 'restore_generator':
      if (
        !next.generatorRestored &&
        next.fuelCanFound &&
        next.crankFuseFound &&
        next.extraPartsFound.length >= next.requiredParts
      ) {
        next.generatorRestored = true;
        next.houseDoorUnlocked = true;
        next.act = 3;
        next.chapter = 3;
        next.stage = 'ch3_ground';
        dialogue = getChapterIntroSubtitle(3);
      }
      break;

    case 'collect_brass_crest':
      if (!next.brassCrestFound) {
        next.brassCrestFound = true;
        dialogue = getStoryBeatSubtitle('brass_crest', action.playerName);
      }
      break;

    case 'unlock_stair_seals':
      if (!next.stairSealsUnlocked) {
        next.stairSealsUnlocked = true;
        dialogue = {
          id: `seals-${Date.now()}`,
          speaker: action.playerName,
          tagalogText: 'Sabay-sabay na bumigay ang mga selyo!',
          text: 'The ancestral floor seals groan open in unison—the Grand Staircase lock is now vulnerable.',
          style: 'narrative',
          durationMs: 4000,
        };
      }
      break;

    case 'unlock_stair_gate':
      if (
        next.brassCrestFound &&
        !next.stairGateUnlocked &&
        (next.totalPlayers < 2 || next.stairSealsUnlocked)
      ) {
        next.stairGateUnlocked = true;
        next.chapter = 4;
        next.stage = 'ch4_upper';
        dialogue = getChapterIntroSubtitle(4);
      }
      break;

    case 'solve_study_plaque':
      if (!next.studyPlaqueSolved) {
        next.studyPlaqueSolved = true;
        dialogue = getStoryBeatSubtitle('plaque_solved', action.playerName);
      }
      break;

    case 'unlock_trapdoor':
      if (!next.trapdoorUnlocked) {
        next.trapdoorUnlocked = true;
        next.chapter = 5;
        next.stage = 'ch5_basement';
        dialogue = getChapterIntroSubtitle(5);
      }
      break;

    case 'complete_basement_grate':
      if (next.trapdoorUnlocked && !next.basementGrateCranked) {
        next.basementGrateCranked = true;
        next.basementGrateProgress = 1;
        dialogue = {
          id: `grate-${Date.now()}`,
          speaker: action.playerName,
          tagalogText: 'Bukas na ang rehas sa ilalim...',
          text: 'The heavy iron grate slams upward into the cellar ceiling. The Oracion Altar awaits below.',
          style: 'narrative',
          durationMs: 3800,
        };
      }
      break;

    case 'collect_amulet':
      if (action.isFake) {
        if (!next.hasFakeAmulet) {
          next.hasFakeAmulet = true;
          dialogue = getStoryBeatSubtitle('fake_amulet_whisper', action.playerName);
        }
      } else if (!next.amuletsCollected.includes(action.amuletId)) {
        next.amuletsCollected.push(action.amuletId);
        // Track crest placement escalating Elena's Act III AI (DORMANT -> STALK -> HUNT -> CHASE)
        next.crestsPlaced = Math.min(3, next.amuletsCollected.length);
        dialogue = getStoryBeatSubtitle('memory_shift_1924', action.playerName, next.crestsPlaced);
        if (next.amuletsCollected.length >= 3 && next.chapter < 5) {
          next.chapter = 5;
          next.stage = 'ch5_basement';
        }
      }
      break;

    case 'read_diary':
      if (!next.diariesRead.includes(action.id)) {
        next.diariesRead.push(action.id);
      }
      break;

    case 'unlock_altar':
      if (!next.altarUnlocked && next.trapdoorUnlocked && next.amuletsCollected.length >= 3) {
        next.altarUnlocked = true;
        dialogue = getStoryBeatSubtitle('altar_revealed', action.playerName);
      }
      break;

    case 'collect_scroll':
      if (next.altarUnlocked && !next.scrollCollected) {
        next.scrollCollected = true;
        next.houseBlackout = true;
        next.backDoorUnlocked = true;
        next.cellarWindowEscaped = true;
        next.act = 4;
        next.chapter = 6;
        next.stage = 'ch6_courtyard';
        if (!next.diariesRead.includes('note_ritual_scroll')) {
          next.diariesRead.push('note_ritual_scroll');
        }
        dialogue = getChapterIntroSubtitle(6);
      }
      break;

    case 'flip_back_gate_switch':
      if (next.act >= 4 && !next.backGateSwitches.includes(action.switchId)) {
        next.backGateSwitches.push(action.switchId);
        if (next.backGateSwitches.length >= 2) {
          next.courtyardCleared = true;
          next.chapter = 7;
          next.stage = 'ch7_maze';
          dialogue = getChapterIntroSubtitle(7);
        } else {
          dialogue = getStoryBeatSubtitle('gate_switch', action.playerName, next.backGateSwitches.length);
        }
      }
      break;

    case 'enter_maze':
      if (next.act >= 4 && !next.courtyardCleared) {
        next.courtyardCleared = true;
        next.chapter = 7;
        next.stage = 'ch7_maze';
        dialogue = getChapterIntroSubtitle(7);
      }
      break;

    case 'collect_incense':
      if (!next.incenseCollected.includes(action.incenseId)) {
        next.incenseCollected.push(action.incenseId);
        dialogue = getStoryBeatSubtitle('incense_found', action.playerName, next.incenseCollected.length);
      }
      break;

    case 'enter_balete':
      if (next.act >= 4 && !next.baleteEntered) {
        next.baleteEntered = true;
        next.courtyardCleared = true;
        next.act = 5;
        next.chapter = 8;
        next.stage = 'ch8_balete';
        dialogue = getChapterIntroSubtitle(8);
      }
      break;

    case 'find_shawl':
      if (!next.shawlFound) {
        next.shawlFound = true;
        dialogue = getStoryBeatSubtitle('shawl_found', action.playerName);
      }
      break;

    case 'collect_sampaguita':
      if (!next.sampaguitaCollected.includes(action.id)) {
        next.sampaguitaCollected.push(action.id);
        dialogue = getStoryBeatSubtitle(
          'sampaguita_found',
          action.playerName,
          next.sampaguitaCollected.length
        );
      }
      break;

    case 'collect_polaroid':
      if (!next.polaroidFound) {
        next.polaroidFound = true;
      }
      break;

    case 'advance_ritual':
      if (next.act >= 5 && next.ritualStepsDone < 3) {
        if (action.useFake) {
          next.ritualPoisoned = true;
          next.ritualStepsDone = 3;
          next.endingTriggered = 'mimics_vessel';
          dialogue = getStoryBeatSubtitle('mimic_backfire', action.playerName);
        } else {
          if (next.hasFakeAmulet) {
            next.discardedFakeAmulet = true;
          }
          next.ritualStepsDone += 1;
          if (next.ritualStepsDone >= 3) {
            next.dawnBreaking = true;
            dialogue = getStoryBeatSubtitle('ritual_dawn', action.playerName);
          } else {
            dialogue = getStoryBeatSubtitle('ritual_step', action.playerName, next.ritualStepsDone);
          }
        }
      }
      break;

    case 'offer_sampaguita_grave':
      if (next.act >= 5 && next.sampaguitaCollected.length >= 3) {
        next.dawnBreaking = true;
        next.endingTriggered = 'secret_sampaguita';
      }
      break;

    case 'pull_sacrifice_lever':
      if (next.act >= 5) {
        next.sacrificePlayerName = action.playerName;
        next.endingTriggered = 'the_sacrifice';
      }
      break;

    case 'escape_dawn':
      if (next.act >= 5 && next.ritualStepsDone >= 3 && !next.ritualPoisoned) {
        next.endingTriggered = 'ritual_complete';
      }
      break;

    case 'escape_backroad':
      if (next.watchFound || next.generatorRestored) {
        next.endingTriggered = 'abandoned';
      }
      break;

    case 'seal_bridge_flood':
      if (!next.floodSealedBehind) {
        next.floodSealedBehind = true;
        next.act1WarningHeard = true;
        dialogue = getStoryBeatSubtitle('flood_sealed', action.playerName);
      }
      break;

    case 'silence_am_radio':
      if (!next.radioSilenced) {
        next.radioSilenced = true;
        dialogue = getStoryBeatSubtitle('am_radio_alert', action.playerName);
      }
      break;

    case 'lock_house_zaguan':
      if (!next.houseLockedIn && next.houseDoorUnlocked) {
        next.houseLockedIn = true;
        next.act = 3;
        dialogue = getStoryBeatSubtitle('zaguan_slam', action.playerName);
      }
      break;

    case 'examine_portrait':
      if (!next.portraitExamined) {
        next.portraitExamined = true;
        dialogue = getStoryBeatSubtitle('portrait_examined', action.playerName);
      }
      break;

    case 'slot_portrait_crest':
      if (next.crestsPlaced < 3) {
        next.crestsPlaced = Math.min(3, Math.max(next.crestsPlaced + 1, action.crestIndex + 1));
        dialogue = getStoryBeatSubtitle('memory_shift_1924', action.playerName, next.crestsPlaced);
      }
      break;

    case 'escape_cellar_window':
      if (!next.cellarWindowEscaped && next.houseBlackout) {
        next.cellarWindowEscaped = true;
        next.act = 4;
        next.chapter = 6;
        next.stage = 'ch6_courtyard';
        dialogue = getStoryBeatSubtitle('cellar_escape', action.playerName);
      }
      break;

    case 'trigger_false_victory':
      if (!next.falseVictoryTriggered && next.act >= 4) {
        next.falseVictoryTriggered = true;
        next.exitFlooded = true;
        dialogue = getStoryBeatSubtitle('false_victory_lola', action.playerName);
      }
      break;
  }

  return { next, dialogue };
}
