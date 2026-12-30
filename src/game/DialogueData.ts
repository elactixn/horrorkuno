import type { DiaryEntry, EntityType, NpcDefinition, NpcId, StorySubtitleEvent } from './types';

let subtitleSeq = 0;
function nextSubId(prefix: string): string {
  subtitleSeq += 1;
  return `${prefix}_${Date.now()}_${subtitleSeq}`;
}

/**
 * Eight connected 1984 documents spanning Chapters 1–5 of Barrio San Isidro.
 * Uncovers Lola Soling's disappearance, the 1924 flood pact, Elena's death date (1924),
 * and the counterfeit Cracked Eye bark warning.
 */
export const STORY_NOTES: DiaryEntry[] = [
  {
    id: 'note_telegram',
    number: 1,
    title: 'Note #1 — Rain-Stained Telegram Back',
    date: 'October 30, 1984',
    author: 'Lola Soledad "Soling" Cruz',
    location: 'Ch. 1 · Waiting Shed',
    clueCategory: 'telegram',
    tagalog:
      'Apo, kung gabihin kayo sa daan, huwag ninyong hayaang mamatay ang mga ilaw. Putol na ang tulay sa likod. May bolt cutters sa tindahan ni Mang Kiko sa gilid ng kalsada para buksan ang arko ng plaza. Ang mga susi ay nakatago sa Outpost at Kapilya.',
    english:
      'My grandchild, if night catches you on the road, do not let the lamps go out. The wooden bridge behind you is gone. There are bolt cutters inside Mang Kiko’s shuttered sari-sari store down the side path to cut the plaza archway chain. The plaza keys are inside the Outpost and the old Chapel.',
  },
  {
    id: 'note_storekeeper',
    number: 2,
    title: "Note #2 — Storekeeper's Warning",
    date: 'October 30, 1984',
    author: 'Mang Kiko (Sari-Sari Store)',
    location: 'Ch. 1 · Sari-Sari Store',
    clueCategory: 'warning',
    tagalog:
      'Lumikas ang buong baryo noong Oktubre 30 matapos sunod-sunod na mawala ang mga tao malapit sa Balete. Si Aling Soling na lang ang tumangging umalis—sabi niya ay may kailangan daw siyang tapusin bago sumapit ang ikalawang gabi ng Nobyembre.',
    english:
      'Every family evacuated Barrio San Isidro on October 30 after four neighbors vanished near the Balete grove. Only Lola Soling refused to leave—she insisted she had to finish something before the night of November 2.',
  },
  {
    id: 'note_logbook',
    number: 3,
    title: 'Note #3 — 1984 Missing Persons Logbook',
    date: 'October 14 – 29, 1984',
    author: 'Tanod Capt. R. Magsaysay',
    location: 'Ch. 2 · Barangay Outpost',
    clueCategory: 'logbook',
    tagalog:
      'Mga nawala malapit sa Balete: Ernesto Dizon (Okt 14), Clara Bautista (Okt 21), Mang Teban (Okt 28), at Soling Cruz (Okt 29). Lahat ay nakarinig umano ng yabag ng kabayo sa kawayanan at tinig mula sa tuyong balon.',
    english:
      'Missing near the giant Balete tree: Ernesto Dizon (Oct 14), Clara Bautista (Oct 21), Mang Teban (Oct 28), and Lola Soling Cruz (Oct 29). Witnesses heard heavy hooves inside the bamboo grove and faint weeping from the dry well.',
  },
  {
    id: 'note_diary_1',
    number: 4,
    title: "Note #4 — Lola's Diary Page 1: The 1924 Pact",
    date: 'November 1, 1984 (10:40 PM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 3 · Grand Sala',
    clueCategory: 'diary',
    tagalog:
      'Noong taong 1924, umapaw ang ilog at nilamon ang buong San Isidro. Nakipagkasundo ang mga matatanda sa espiritu sa ilalim ng Balete upang humupa ang baha. Kinayod muli ngayong gabi ang mukha ng dalaga sa larawan ng pamilya.',
    english:
      'In the year 1924, the river drowned all of San Isidro. The town elders struck a dark pact with what sleeps beneath the Balete tree to hold back the flood. Tonight, someone scratched out the bride’s face in our family portrait again.',
  },
  {
    id: 'note_diary_2',
    number: 5,
    title: "Note #5 — Lola's Diary Page 2: The Drowned Bride",
    date: 'November 2, 1984 (12:15 AM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 3 · Dining Room & Kitchen',
    clueCategory: 'diary',
    tagalog:
      'Elena ang pangalan niya—inialay siya noong gabi ng kanyang kasal, Nobyembre 2, 1924. Kung makikita mo siya sa pasilyo, HUWAG mong tititigan ang kanyang mukha. Hinihila siya ng bawat titig. Nasa ilalim ng mesa sa kusina at pantry ang daan upang makuha ang Brass Crest ng hagdanan.',
    english:
      'Her name was Elena—offered on her wedding night, November 2, 1924. If she glides down the corridor, NEVER stare straight at her face. Looking pulls her closer. Slip quietly beneath the long tables toward the pantry to find the Brass Crest for the staircase gate.',
  },
  {
    id: 'note_diary_3',
    number: 6,
    title: "Note #6 — Lola's Diary Page 3: The Forged Bark",
    date: 'November 2, 1984 (1:50 AM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 4 · Master Bedroom',
    clueCategory: 'mimic_warning',
    tagalog:
      'BABALA: Apat ang agimat sa bahay, ngunit isa sa kanila ay HUWAD. Ang Araw, Buwan, at Susi ay tunay na tanso. NGUNIT ANG MATANG BASAG ay inukit lamang sa itim na balat ng Balete upang umagaw ng bagong katawan. Ang tatlong Sampaguita ay nakatago sa Kapilya, Kusina, at Silid.',
    english:
      'WARNING: Four amulets lie inside the house, yet one is FORGED. The Sun, Crescent Moon, and Crossed Key are genuine brass. THE CRACKED EYE was carved from black Balete bark to steal a living vessel. Three hidden white Sampaguita garlands rest in the Chapel pew, Kitchen sill, and Bedroom window.',
  },
  {
    id: 'note_confession',
    number: 7,
    title: "Note #7 — Elder's Confession",
    date: 'November 3, 1924',
    author: 'Former Barrio Captain V. Cruz',
    location: 'Ch. 4 · Study / Library',
    clueCategory: 'confession',
    tagalog:
      'Ikinandado namin ang silong gamit ang taon ng aming kasalanan: 1 - 9 - 2 - 4. Sa loob ng lumang baul ay ang susi sa huling oracion. Patawarin mo kami, Elena—hindi namin inakalang hindi ka na matatahimik.',
    english:
      'We sealed the basement trapdoor using the year of our sin: 1 - 9 - 2 - 4. Beneath the stone altar lies the prayer that breaks the pact. Forgive us, Elena—we never knew the flood would only sleep for sixty years.',
  },
  {
    id: 'note_ritual_scroll',
    number: 8,
    title: "Note #8 — Lola's Final Letter",
    date: 'November 2, 1984 (3:00 AM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 5 · Basement Oracion Altar',
    clueCategory: 'ritual_scroll',
    tagalog:
      'Nagtungo na ako sa malaking puno ng Balete upang tapusin ito nang mag-isa. Dalhin ang tatlong tunay na agimat at ang tatlong insenso mula sa kawayanan patungo sa brasero. HUWAG SUSUNUGIN ANG MATANG BASAG. Magtago sa talahib sa patyo at tumahimik sa kawayanan.',
    english:
      'I went to the Giant Balete Tree to finish it myself. Bring the 3 true amulets and the 3 Blessed Incense Sticks from the Bamboo Maze to the brazier. Do NOT burn the Cracked Eye. Hide in cogon grass across the courtyard and tread silently through the bamboo.',
  },
];

export function getChapterIntroSubtitle(chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8): StorySubtitleEvent {
  switch (chapter) {
    case 1:
      return {
        id: nextSubId('ch1'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 1 — The Bridge & Waiting Shed',
        tagalogText: 'Nobyembre 2, 1984 · Barrio San Isidro',
        text: 'The wooden footbridge collapsed behind you in the rain. Ahead, a buzzing orange streetlamp flickers over the rusted waiting shed. A crackling radio murmurs an old Filipino ballad.',
        style: 'act_banner',
        durationMs: 9500,
      };
    case 2:
      return {
        id: nextSubId('ch2'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 2 — The Dead Plaza & Three Trials',
        tagalogText: 'Ang Walang-Taong Liwasan',
        text: 'The chain snaps away. Ahead lies the fog-choked plaza linking the Barangay Outpost, Old Stone Chapel, Dry Well, and Tool Shed. Restore power to unlock the Bahay na Bato.',
        style: 'act_banner',
        durationMs: 8500,
      };
    case 3:
      return {
        id: nextSubId('ch3'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 3 — Ground Floor of the Bahay na Bato',
        tagalogText: 'Ang Silong ng Lumang Bahay',
        text: 'The iron gate slides open. Something slender vanishes from the second-floor red capiz window—Elena is inside now. Never stare directly at her.',
        style: 'act_banner',
        durationMs: 8500,
      };
    case 4:
      return {
        id: nextSubId('ch4'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 4 — Second Floor & The Forged Amulet',
        tagalogText: 'Ikalawang Palapag',
        text: 'The Grand Staircase gate yields. Narra floorboards groan underfoot as you ascend toward the Master Bedroom, Study, and Balcony.',
        style: 'act_banner',
        durationMs: 7500,
      };
    case 5:
      return {
        id: nextSubId('ch5'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 5 — Basement Oracion Altar',
        tagalogText: '1 - 9 - 2 - 4',
        text: 'The heavy brass trapdoor groans open, revealing damp stone steps leading down to red candlelit darkness.',
        style: 'act_banner',
        durationMs: 7000,
      };
    case 6:
      return {
        id: nextSubId('ch6'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 6 — Courtyard Escape & Manananggal Hunt',
        tagalogText: 'Ang Sigaw sa Bubungan',
        text: 'Every lamp in the house snaps black! Heavy claws scrape across the tin roof—sprint out the rear cellar door and use tall cogon grass to reach the 2-Switch Back Gate.',
        style: 'act_banner',
        durationMs: 9000,
      };
    case 7:
      return {
        id: nextSubId('ch7'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 7 — The Bamboo Maze & The Tikbalang',
        tagalogText: 'Ang Kawayanan',
        text: 'Follow the red cloth ribbons through the bamboo stalks to gather 3 Blessed Incense Sticks. Stay silent—the Tikbalang hears running footsteps up to 22 meters away.',
        style: 'act_banner',
        durationMs: 8500,
      };
    case 8:
      return {
        id: nextSubId('ch8'),
        speaker: 'Narrator',
        actSubtitle: 'Chapter 8 — The Giant Balete Clearing',
        tagalogText: 'Ang Puno ng Balete',
        text: 'Gnarled aerial roots hang above the muddy clearing. Light the Cleansing Brazier with the true amulets and incense—or lay 3 white Sampaguita at Elena’s grave.',
        style: 'act_banner',
        durationMs: 8500,
      };
  }
}

export function getPrologueIntroSubtitle(): StorySubtitleEvent {
  return getChapterIntroSubtitle(1);
}

export function getStoryBeatSubtitle(
  beat:
    | 'watch_found'
    | 'shutter_open'
    | 'bolt_cutters'
    | 'outpost_key'
    | 'outpost_scare'
    | 'matchbox_found'
    | 'candle_lit'
    | 'chapel_key_scare'
    | 'well_lowered'
    | 'fuel_can'
    | 'crank_fuse'
    | 'brass_crest'
    | 'amulet_whisper'
    | 'fake_amulet_whisper'
    | 'veil_creak'
    | 'plaque_solved'
    | 'altar_revealed'
    | 'gate_switch'
    | 'incense_found'
    | 'shawl_found'
    | 'sampaguita_found'
    | 'ritual_step'
    | 'ritual_dawn'
    | 'mimic_backfire',
  playerName?: string,
  count?: number
): StorySubtitleEvent {
  switch (beat) {
    case 'watch_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "Lola Soling's brass pocket watch... stopped dead at 3:00 AM. I need the Bolt Cutters from the shuttered Sari-Sari Store.",
        style: 'character',
        durationMs: 6200,
      };
    case 'shutter_open':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'The rusted shutter shrieks upward. Nobody has opened this store since October 30.',
        style: 'character',
        durationMs: 4800,
      };
    case 'bolt_cutters':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Got the Bolt Cutters. Back to the chained Barrio Archway Gate.',
        style: 'character',
        durationMs: 4800,
      };
    case 'outpost_key':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Found the Outpost Key in the desk drawer—that unlocks the Dry Well winch house.',
        style: 'character',
        durationMs: 5200,
      };
    case 'outpost_scare':
      return {
        id: nextSubId('beat'),
        speaker: 'Barangay Outpost',
        text: 'Behind you, the heavy wooden door slowly creaks open in the wind by itself.',
        style: 'narrative',
        durationMs: 4600,
      };
    case 'matchbox_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Dry matches from the confessional. Light all three unlit candles on the chapel altar.',
        style: 'character',
        durationMs: 5000,
      };
    case 'candle_lit':
      return {
        id: nextSubId('beat'),
        speaker: 'Old Stone Chapel',
        text: `Altar candle lit (${count ?? 1}/3). The stone walls feel colder.`,
        style: 'narrative',
        durationMs: 3600,
      };
    case 'chapel_key_scare':
      return {
        id: nextSubId('beat'),
        speaker: 'Old Stone Chapel',
        text: 'The iron bell tolls overhead once on its own. All three flames bleed crimson—the Chapel Key falls from behind the cross.',
        style: 'narrative',
        durationMs: 6800,
      };
    case 'well_lowered':
      return {
        id: nextSubId('beat'),
        speaker: 'Dry Well',
        text: 'The rusted bucket hits cold mud. From the black shaft below, a faint woman’s sob echoes upward.',
        style: 'narrative',
        durationMs: 6200,
      };
    case 'fuel_can':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Generator Fuel Can recovered from the bucket. Now unlock the Tool Shed with the Chapel Key.',
        style: 'character',
        durationMs: 5400,
      };
    case 'crank_fuse':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Got the Generator Crank and Heavy Fuse. Head to the Bahay na Bato gate generator.',
        style: 'character',
        durationMs: 5200,
      };
    case 'brass_crest':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'The Brass Crest! This unlocks the Grand Staircase Gate to the second floor.',
        style: 'character',
        durationMs: 5200,
      };
    case 'veil_creak':
      return {
        id: nextSubId('beat'),
        speaker: 'Master Bedroom',
        text: "The empty rocking chair creaks once beneath Elena's yellowed wedding veil.",
        style: 'narrative',
        durationMs: 4800,
      };
    case 'plaque_solved':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: '1-9-2-4. The ancestral wall shelf clicks ajar—revealing the Crossed Key amulet.',
        style: 'character',
        durationMs: 5400,
      };
    case 'amulet_whisper':
      return {
        id: nextSubId('beat'),
        speaker: 'Elena (Kaperosa)',
        tagalogText: 'Ibalik mo ang akin...',
        text: `Give back what is mine... (${count ?? 1}/3 genuine brass amulets)`,
        style: 'whisper',
        durationMs: 5200,
      };
    case 'fake_amulet_whisper':
      return {
        id: nextSubId('beat'),
        speaker: 'Elena (Kaperosa)',
        tagalogText: 'Sunugin mo ang itim na mata...',
        text: 'Burn the black eye... It smells of wet Balete bark.',
        style: 'whisper',
        durationMs: 5800,
      };
    case 'altar_revealed':
      return {
        id: nextSubId('beat'),
        speaker: 'Oracion Altar',
        text: "The three true brass medallions lock into the stone pedestal. Lola Soling's Final Letter lies beneath.",
        style: 'narrative',
        durationMs: 6000,
      };
    case 'gate_switch':
      return {
        id: nextSubId('beat'),
        speaker: 'Rear Courtyard Gate',
        text: `Iron latch released (${count ?? 1}/2 switches). Keep low when her wings pass overhead!`,
        style: 'narrative',
        durationMs: 5000,
      };
    case 'incense_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: `Blessed Incense Stick collected (${count ?? 1}/3). Stay quiet and follow the red ribbons.`,
        style: 'character',
        durationMs: 4800,
      };
    case 'shawl_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "Lola Soling's dropped knit shawl... still warm beneath the Balete roots.",
        style: 'character',
        durationMs: 5600,
      };
    case 'sampaguita_found':
      return {
        id: nextSubId('beat'),
        speaker: 'Narrator',
        text: `White Sampaguita garland gathered (${count ?? 1}/3). Offer all three at Elena’s Grave Marker under the roots.`,
        style: 'narrative',
        durationMs: 5800,
      };
    case 'ritual_step':
      return {
        id: nextSubId('beat'),
        speaker: 'Balete Cleansing Brazier',
        tagalogText: 'Sa ngalan ng liwanag, lumisan ka...',
        text: `Cleansing flame fed (${count ?? 1}/3). Heavy hooves circle closer in the dark fog!`,
        style: 'narrative',
        durationMs: 5200,
      };
    case 'ritual_dawn':
      return {
        id: nextSubId('beat'),
        speaker: 'Narrator',
        tagalogText: 'Bukang-Liwayway sa San Isidro',
        text: 'The monsters dissolve into drifting ash as warm amber dawn splits the sky. Cross the Dawn Gate!',
        style: 'narrative',
        durationMs: 7400,
      };
    case 'mimic_backfire':
      return {
        id: nextSubId('beat'),
        speaker: 'Elena (Kaperosa)',
        tagalogText: 'Salamat sa bagong katawan...',
        text: 'Thank you for the new vessel...',
        style: 'whisper',
        durationMs: 5000,
      };
  }
}

const ENTITY_WHISPERS: Record<
  EntityType,
  { investigate: { tagalog: string; english: string }[]; chase: { tagalog: string; english: string }[] }
> = {
  kaperosa: {
    investigate: [
      { tagalog: 'Nasaan ka... bakit ka nakatingin?', english: 'Where are you... why are you staring?' },
      { tagalog: 'Ibalik mo ang akin...', english: 'Give back what is mine...' },
    ],
    chase: [
      { tagalog: 'Huwag kang pumikit—tingnan mo ako!', english: 'Do not blink—look at me!' },
      { tagalog: 'Akin na ang iyong katawan!', english: 'Your body belongs to me now!' },
    ],
  },
  tikbalang: {
    investigate: [
      { tagalog: 'Naririnig ko ang mga yapak mo sa putik...', english: 'I hear your footsteps in the mud...' },
      { tagalog: 'Naliligaw ka na sa kawayanan...', english: 'You are already lost in the bamboo...' },
    ],
    chase: [
      { tagalog: 'Hindi ka makalalabas bago mag-umaga!', english: 'You will not leave before dawn!' },
      { tagalog: 'Tumakbo ka pa... mas lalo kitang maririnig!', english: 'Keep running... I hear you even clearer!' },
    ],
  },
  manananggal: {
    investigate: [
      { tagalog: 'Tiktik... tiktik... amoy sariwang hininga...', english: 'Tiktik... tiktik... I scent living breath...' },
      { tagalog: 'Walang bubong ang magtatago sa iyo...', english: 'No roof will shelter you out here...' },
    ],
    chase: [
      { tagalog: 'Mula sa ulap—huli ka!', english: 'From the fog above—you are mine!' },
      { tagalog: 'Bumaba ka sa talahib... kung aabot ka pa!', english: 'Drop into the grass... if you still can!' },
    ],
  },
};

export function getEntityWhisperSubtitle(
  entity: EntityType,
  behavior: 'investigate' | 'chase'
): StorySubtitleEvent {
  const pool = ENTITY_WHISPERS[entity][behavior];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const speaker =
    entity === 'kaperosa'
      ? 'Elena (Kaperosa)'
      : entity === 'tikbalang'
        ? 'Tikbalang'
        : 'Manananggal';

  return {
    id: nextSubId('whisper'),
    speaker,
    tagalogText: pick.tagalog,
    text: pick.english,
    style: 'whisper',
    durationMs: behavior === 'chase' ? 4200 : 3500,
  };
}

export const NPC_DEFINITIONS: Record<NpcId, NpcDefinition> = {
  mang_ernesto: {
    id: 'mang_ernesto',
    name: 'Mang Ernesto',
    role: 'Retired Barangay Tanod',
    location: 'Barangay Outpost Doorway',
    greetingTagalog: 'Huwag kayong magpapa-abot sa hamog...',
    greeting: 'Keep your flashlight low. I stayed behind to keep the kerosene lamp lit for whoever still came looking.',
    avatarPreset: 6,
    questions: [
      {
        id: 'ernesto_gone',
        question: 'Where did everyone go?',
        tagalog: 'Lumikas sila noong Oktubre 30...',
        response: 'Every family evacuated San Isidro after three neighbors vanished near the bamboo grove. By sunset the bridge gave out—nobody has come back up that road since.',
      },
      {
        id: 'ernesto_lola',
        question: 'What happened to Lola Soling?',
        tagalog: 'May dala siyang lumang oracion at sampaguita.',
        response: 'She locked the ancestral house from the outside and carried a bundle of brass keys straight toward the giant Balete. She swore the 1924 pact was waking up again.',
      },
      {
        id: 'ernesto_gate',
        question: 'How do we open the ancestral gate?',
        tagalog: 'Kailangan ng gasolina mula sa balon at piyesa sa bodega.',
        response: 'Take the key on my desk, lower the Dry Well bucket for the Fuel Can, and light all three chapel candles to drop the Tool Shed key. Only the gate generator opens the Bahay na Bato.',
      },
    ],
  },
  aling_pilar: {
    id: 'aling_pilar',
    name: 'Aling Pilar',
    role: 'Old Chapel Caretaker',
    location: 'Old Stone Chapel Pew',
    greetingTagalog: 'Salamat at natapos ang kampana...',
    greeting: 'The bell stopped ringing. Sit a moment out of the rain—you are pale as candle wax.',
    avatarPreset: 5,
    questions: [
      {
        id: 'pilar_elena',
        question: 'Who is the woman in white?',
        tagalog: 'Si Elena—ikinasal at inialay noong 1924.',
        response: 'Her name was Elena. The elders offered her on her wedding night to hold back the river flood. If you meet her in the hall, look at the floor—never straight into her face.',
      },
      {
        id: 'pilar_fake',
        question: 'What is the fake amulet?',
        tagalog: 'Huwag mong susunugin ang Matang Basag!',
        response: 'Four medallions sit inside the house, but the Cracked Eye is carved from black Balete bark. Burn it in the brazier and you give her a living body to walk out in.',
      },
      {
        id: 'pilar_stay',
        question: 'Why did you stay behind?',
        tagalog: 'May iniwan akong puting sampaguita sa bangko.',
        response: 'I left Sampaguita Offering #1 on the back chapel pew. Gather the other two from the kitchen sill and master bedroom window—if you lay all three at her grave, she may rest without fire.',
      },
    ],
  },
  lola_soling: {
    id: 'lola_soling',
    name: 'Lola Soling Cruz',
    role: 'San Isidro Elder',
    location: 'Giant Balete Clearing Steps',
    greetingTagalog: 'Nakarating din kayo, apo...',
    greeting: 'You made it through the bamboo. Stay close to the stone steps—heavy hooves circle just past the lanterns.',
    avatarPreset: 1,
    questions: [
      {
        id: 'soling_end',
        question: 'How do we end this cleanly?',
        tagalog: 'Sunugin lamang ang tatlong tunay na tanso.',
        response: 'Feed the three Blessed Incense Sticks and the three true brass amulets into the Cleansing Brazier. Leave the black Cracked Eye bark out of the flame, then run through the Dawn Gate.',
      },
      {
        id: 'soling_free',
        question: 'Is there a way to free Elena without burning the pact?',
        tagalog: 'Ang tatlong puting sampaguita sa kanyang puntod...',
        response: 'Yes. Bring all three white Sampaguita garlands to Elena’s grave marker under the aerial roots. Forgiveness quiets the storm faster than iron or fire.',
      },
    ],
  },
};

