export type GamePhase = 'title' | 'lobby' | 'playing' | 'ending';

export type CutsceneId = 'intro_ride' | 'red_windows' | 'memory_shift_1924' | 'sixty_year_hour';

export interface CutsceneHudState {
  id: CutsceneId;
  title?: string;
  speaker?: string;
  tagalog?: string;
  english?: string;
  fadeOpacity: number;
}

export type StoryAct = 1 | 2 | 3 | 4 | 5;

export type StoryChapter = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type StoryStage =
  | 'ch1_bridge'
  | 'ch2_plaza'
  | 'ch3_ground'
  | 'ch4_upper'
  | 'ch5_basement'
  | 'ch6_courtyard'
  | 'ch7_maze'
  | 'ch8_balete';

export type EndingId =
  | 'ritual_complete'
  | 'the_sacrifice'
  | 'mimics_vessel'
  | 'abandoned'
  | 'lost_in_fog'
  | 'secret_sampaguita';

export interface EndingDefinition {
  id: EndingId;
  number: number;
  title: string;
  tagalogSubtitle: string;
  summary: string;
  epilogue: string;
  hint: string;
  tone: 'dawn' | 'tragic' | 'cursed' | 'hollow' | 'consumed' | 'peaceful';
}

export interface PlayerLobbyInfo {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  color: string;
  avatarPreset: number; // 0..7 unique Filipino avatar preset
}

export interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  avatarPreset: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flashlightOn: boolean;
  isCrouching: boolean;
  isHiding: boolean;
  alive: boolean;
  isDowned?: boolean;
  downedTimeLeft?: number;
  isSpirit?: boolean;
  isPossessed?: boolean;
  radioActive?: boolean;
  gaseraOn?: boolean;
  batteryLevel?: number;
  isSpeaking?: boolean;
  lastUpdated: number;
}

export interface PlayerRunStat {
  id: string;
  name: string;
  revives: number;
  cluesFound: number;
  sanitySum: number;
  sanitySamples: number;
  timesDowned: number;
}

export interface PingMarker {
  id: string;
  playerId: string;
  playerName: string;
  x: number;
  y: number;
  z: number;
  label: string;
  createdAt: number;
}

export interface DiaryEntry {
  id: string;
  number: number;
  title: string;
  date: string;
  author: string;
  tagalog: string;
  english: string;
  location: string;
  clueCategory: 'telegram' | 'warning' | 'logbook' | 'diary' | 'confession' | 'mimic_warning' | 'ritual_scroll';
}

export type EntityType = 'kaperosa' | 'tikbalang' | 'manananggal';
export type EntityBehavior = 'patrol' | 'investigate' | 'chase' | 'stunned';

export interface StorySubtitleEvent {
  id: string;
  speaker: string;
  text: string;
  tagalogText?: string;
  style: 'narrative' | 'character' | 'whisper' | 'act_banner';
  durationMs: number;
  actSubtitle?: string;
  actNumber?: StoryAct;
}

export interface EntitySyncState {
  id: string;
  type: EntityType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  behavior: EntityBehavior;
  active: boolean;
}

export interface WorldProgressState {
  act: StoryAct;
  chapter: StoryChapter;
  stage: StoryStage;

  // Chapter 1: Bridge & Waiting Shed
  watchFound: boolean;
  sariShutterOpen: boolean;
  boltCuttersFound: boolean;
  archwayCut: boolean;

  // Chapter 2: Dead Plaza & Three Trials
  outpostKeyFound: boolean;
  matchboxFound: boolean;
  chapelCandlesLit: string[]; // 'c1','c2','c3'
  chapelKeyFound: boolean;
  chapelBellTriggered: boolean;
  chapelBellActive: boolean;
  chapelBellCompleted: boolean;
  chapelBellTimer: number;
  wellBucketLowered: boolean;
  wellCompleted: boolean;
  fuelCanFound: boolean;
  tarnishedLocketFound: boolean;
  crankFuseFound: boolean;
  generatorRestored: boolean;
  houseDoorUnlocked: boolean;

  // Chapter 3: Ground Floor of Bahay na Bato
  brassCrestFound: boolean;
  stairGateUnlocked: boolean;

  // Chapter 4: Second Floor & Forged Amulet
  studyPlaqueSolved: boolean; // '1924'
  amuletsCollected: string[]; // 'amulet_sun', 'amulet_moon', 'amulet_key'
  hasFakeAmulet: boolean; // 'amulet_cracked_eye'
  discardedFakeAmulet: boolean;

  // Chapter 5: Basement Oracion Altar & Blackout
  trapdoorUnlocked: boolean; // '1924' 4-dial lock
  altarUnlocked: boolean;
  scrollCollected: boolean;
  houseBlackout: boolean;
  backDoorUnlocked: boolean;

  // Chapter 6: Courtyard Escape (Manananggal)
  backGateSwitches: string[]; // 'sw_left', 'sw_right'
  courtyardCleared: boolean;

  // Chapter 7: Bamboo Maze (Tikbalang)
  incenseCollected: string[]; // 'incense_1', 'incense_2', 'incense_3'
  baleteEntered: boolean;

  // Chapter 8: Giant Balete Clearing & Endings
  shawlFound: boolean;
  ritualStepsDone: number; // 0..3
  ritualPoisoned: boolean;
  dawnBreaking: boolean;

  // 5-Act Cinematic Horror Flow flags
  act1WarningHeard: boolean;
  floodSealedBehind: boolean;
  radioSilenced: boolean;
  witnessWatchDone: boolean;
  witnessChapelDone: boolean;
  witnessWellDone: boolean;
  wellCapizFlashDone: boolean;
  houseLockedIn: boolean;
  portraitExamined: boolean;
  crestsPlaced: number; // 0..3 true crests slotted into Founding Portrait
  cellarWindowEscaped: boolean;
  falseVictoryTriggered: boolean;
  exitFlooded: boolean;

  // Anti-speedrun co-op scaling (5–8 players)
  requiredParts: number; // Extra generator fuses/parts (0 for 1-3p, 2 for 4-5p, 4 for 6-8p)
  extraPartsFound: string[];
  requiredIncense: number; // 3 for 1-3p, 4 for 4-5p, 5 for 6-8p
  requiredSeals: number; // 1 solo, 2 for 2-5p, 3 for 6-8p
  stairSealsUnlocked: boolean;
  chapelHoldoutActive: boolean;
  chapelHoldoutRemaining: number; // 45s co-op (20s solo)
  basementGrateCranked: boolean;
  basementGrateProgress: number; // 0..1
  decoyItemsFound: string[];
  brazierHoldProgress: number; // 0..1 (30s co-op simultaneous ritual circle)
  isolatedPlayerIds: string[];

  // Shared collectibles & status
  sampaguitaCollected: string[]; // 3 hidden garlands for Ending 6
  diariesRead: string[];
  askedNpcQuestions: string[];
  sacrificePlayerName: string | null;
  fogTimerSeconds: number;
  playersAlive: number;
  totalPlayers: number;
  endingTriggered: EndingId | null;
  startedAt: number;
  runSeed: number;
  polaroidFound: boolean;
  playerStats: Record<string, PlayerRunStat>;
}

export interface HudSnapshot {
  stamina: number; // 0..100
  sanity: number; // 0..100
  flashlightOn: boolean;
  isCrouching: boolean;
  isHiding: boolean;
  inTallGrass: boolean;
  pointerLocked: boolean;
  interactionPrompt: string | null;
  interactionSubtext: string | null;
  holdProgress: number; // 0..1
  holdLabel: string | null;
  dangerLevel: number; // 0..1
  gazeTerror: number; // 0..1
  zoneName: string;
  activeDiary: DiaryEntry | null;
  activeNpcId: NpcId | null;
  studyLockOpen: boolean; // 4-digit ancestral plaque (1924)
  trapdoorLockOpen: boolean; // 4-dial brass trapdoor lock (1924)
  brazierChoiceOpen: boolean;
  heartbeatGameActive: boolean;
  heartbeatCursor: number; // 0..1
  heartbeatFeedback: 'ok' | 'miss' | null;
  jumpscareEntity: EntityType | null;
  crimsonFlash: number; // 0..1
  downed: boolean;
  grabsRemaining: number;
  isIsolated?: boolean;
  dualThreatActive?: boolean;
  activeHoldStation?: CoopHoldStation | null;
  generatorHoldProgress?: number;
  brazierHoldProgress?: number;
  activeSealsCount?: number;
  // v3.0 Systems
  batteryLevel?: number; // 0..100
  batteriesHeld?: number;
  hasGasera?: boolean;
  gaseraOn?: boolean;
  hasPolaroid?: boolean;
  polaroidFilm?: number;
  polaroidFlashAlpha?: number;
  radioActive?: boolean;
  radioBattery?: number; // 0..100
  voiceEnabled?: boolean;
  isSpeaking?: boolean;
  isSpirit?: boolean;
  spiritCooldown?: number; // 0..20s
  downedTimeLeft?: number; // 0..45s
  isPossessed?: boolean;
  weatherIntensity?: number; // 0..1
  creakAlert?: boolean;
  chaseIntensity?: number; // 0..1 visceral chase chromatic/grain/vignette overlay
  breathIntensity?: number; // 0..1 stamina/terror breathing pulse
  cutscene?: CutsceneHudState | null;
  screenMarkers: ScreenMarker[];
}

export type CoopHoldStation =
  | 'fuel_valve'
  | 'gen_crank'
  | 'plate_dining'
  | 'plate_sala'
  | 'plate_upper'
  | 'brazier_circle';

export interface ScreenMarker {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  distance: number;
  kind: 'teammate' | 'ping';
  color?: string;
  isSpeaking?: boolean;
}

export interface LobbyConfig {
  mode: 'solo' | 'host' | 'join';
  roomCode: string;
  maxPlayers: number;
  playerName: string;
}

export type NetMessage =
  | { type: 'join_request'; name: string; avatarPreset?: number }
  | { type: 'join_accepted'; playerId: string; players: PlayerLobbyInfo[]; maxPlayers: number; roomCode: string }
  | { type: 'join_rejected'; reason: string }
  | { type: 'lobby_update'; players: PlayerLobbyInfo[]; maxPlayers: number }
  | { type: 'player_ready'; ready: boolean }
  | { type: 'player_avatar_change'; avatarPreset: number }
  | { type: 'game_start'; progress: WorldProgressState }
  | { type: 'player_state'; state: RemotePlayerState }
  | { type: 'PICKUP'; id: string; action: WorldActionPayload }
  | { type: 'world_action'; action: WorldActionPayload }
  | { type: 'world_sync'; progress: WorldProgressState }
  | { type: 'entities_sync'; entities: EntitySyncState[] }
  | { type: 'ping'; ping: PingMarker }
  | { type: 'dialogue_event'; event: StorySubtitleEvent }
  | { type: 'player_downed'; playerId: string; playerName: string }
  | { type: 'player_revived'; targetPlayerId: string; reviverName: string }
  | { type: 'coop_hold_state'; playerId: string; station: CoopHoldStation | null }
  | { type: 'isolation_update'; isolatedPlayerIds: string[] }
  | { type: 'spirit_ping'; x: number; y: number; z: number; playerName: string }
  | { type: 'player_stat_delta'; playerId: string; playerName: string; revives?: number; cluesFound?: number; sanitySample?: number; timesDowned?: number }
  | { type: 'mimic_call'; x: number; y: number; z: number; line: string }
  | { type: 'player_spirit'; playerId: string; playerName: string }
  | { type: 'CHAPEL_COMPLETE' }
  | { type: 'CUTSCENE_START'; id: CutsceneId }
  | { type: 'CUTSCENE_SKIP'; id: CutsceneId }
  | { type: 'NPC_DIALOGUE'; npcId: NpcId; questionId: string; questionText: string; responseText: string; askedBy: string }
  | { type: 'trigger_ending'; endingId: EndingId; sacrificeName?: string };

export type NpcId = 'mang_ernesto' | 'aling_pilar' | 'lola_soling';

export interface NpcQuestionOption {
  id: string;
  question: string;
  response: string;
  tagalog?: string;
}

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  location: string;
  greeting: string;
  greetingTagalog: string;
  avatarPreset: number;
  questions: NpcQuestionOption[];
}

export type WorldActionPayload =
  | { kind: 'collect_watch'; playerName: string }
  | { kind: 'open_sari_shutter'; playerName: string }
  | { kind: 'collect_bolt_cutters'; playerName: string }
  | { kind: 'cut_archway'; playerName: string }
  | { kind: 'collect_outpost_key'; playerName: string }
  | { kind: 'collect_matchbox'; playerName: string }
  | { kind: 'light_chapel_candle'; candleId: string; playerName: string }
  | { kind: 'complete_chapel_holdout' }
  | { kind: 'lower_well_bucket'; playerName: string }
  | { kind: 'collect_fuel_can'; playerName: string }
  | { kind: 'collect_locket'; playerName: string }
  | { kind: 'collect_crank_fuse'; playerName: string }
  | { kind: 'ask_npc'; npcId: NpcId; questionId: string; playerName: string }
  | { kind: 'collect_extra_part'; partId: string; playerName: string }
  | { kind: 'inspect_decoy'; decoyId: string; playerName: string }
  | { kind: 'restore_generator'; playerName: string }
  | { kind: 'collect_brass_crest'; playerName: string }
  | { kind: 'unlock_stair_seals'; playerName: string }
  | { kind: 'unlock_stair_gate'; playerName: string }
  | { kind: 'solve_study_plaque'; playerName: string }
  | { kind: 'unlock_trapdoor'; playerName: string }
  | { kind: 'complete_basement_grate'; playerName: string }
  | { kind: 'collect_amulet'; amuletId: string; isFake: boolean; playerName: string }
  | { kind: 'unlock_altar'; playerName: string }
  | { kind: 'collect_scroll'; playerName: string }
  | { kind: 'flip_back_gate_switch'; switchId: string; playerName: string }
  | { kind: 'collect_incense'; incenseId: string; playerName: string }
  | { kind: 'collect_sampaguita'; id: string; playerName: string }
  | { kind: 'collect_polaroid'; playerName: string }
  | { kind: 'read_diary'; id: string }
  | { kind: 'enter_maze'; playerName: string }
  | { kind: 'enter_balete'; playerName: string }
  | { kind: 'find_shawl'; playerName: string }
  | { kind: 'advance_ritual'; useFake: boolean; playerName: string }
  | { kind: 'offer_sampaguita_grave'; playerName: string }
  | { kind: 'pull_sacrifice_lever'; playerName: string }
  | { kind: 'escape_dawn'; playerName: string }
  | { kind: 'escape_backroad'; playerName: string }
  | { kind: 'seal_bridge_flood'; playerName: string }
  | { kind: 'silence_am_radio'; playerName: string }
  | { kind: 'lock_house_zaguan'; playerName: string }
  | { kind: 'examine_portrait'; playerName: string }
  | { kind: 'slot_portrait_crest'; crestIndex: number; playerName: string }
  | { kind: 'escape_cellar_window'; playerName: string }
  | { kind: 'trigger_false_victory'; playerName: string };
