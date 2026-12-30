import type { DiaryEntry, EntityType, NpcDefinition, NpcId, StoryAct, StorySubtitleEvent } from './types';

let subtitleSeq = 0;
function nextSubId(prefix: string): string {
  subtitleSeq += 1;
  return `${prefix}_${Date.now()}_${subtitleSeq}`;
}

/**
 * Eight interconnected 1924 -> 1954 -> 1984 folk-horror documents across Barrio San Isidro.
 * Uncovers how three founding patriarchs drowned Elena Santos (Lola Soling's sister) in 1924
 * for a 60-year pact, how Father Mateo forged the Cracked Eye in 1954 to bury the confession,
 * and why the pact expires tonight — November 2, 1984.
 */
export const STORY_NOTES: DiaryEntry[] = [
  {
    id: 'note_telegram',
    number: 1,
    title: 'Note #1 — Rain-Soaked Telegram & Lullaby',
    date: 'October 30, 1984',
    author: 'Lola Soledad "Soling" Cruz',
    location: 'Ch. 1 · Waiting Shed',
    clueCategory: 'telegram',
    tagalog:
      'Apo — nanginginig na ang kamay ko. Sixty years na ngayong gabi. Putol na ang tulay sa likod mo. Huwag kang aawit ng ugoy ng duyan kapag lumamig ang hangin. Kunin ang bolt cutters sa tindahan ni Mang Kiko, putulin ang kadena ng plaza. "Tulog na, Elena ko... malalim na ang tubig..."',
    english:
      'My grandchild — my hands will barely hold this pencil. Sixty years ends tonight. The bridge behind you is gone. Do not hum the lullaby if the rain turns cold. Take the bolt cutters from Mang Kiko’s shuttered store to snap the plaza archway chain. scribbled along the torn margin in shaking ink: "Sleep now, my Elena... the water is deep..."',
  },
  {
    id: 'note_storekeeper',
    number: 2,
    title: "Note #2 — Mang Kiko's Blood-Stained Ledger",
    date: 'October 1984 (Torn Back Page)',
    author: 'Mang Kiko (Sari-Sari Store)',
    location: 'Ch. 1 · Sari-Sari Store',
    clueCategory: 'warning',
    tagalog:
      'Listahan ng hindi na bumalik: Oct 14 — Ernesto Dizon (10 yrs old, umiiyak daw malapit sa balon). Oct 21 — Clara Bautista (apo ni Kapitan Tomás). Oct 28 — Teban. Oct 29 — Soling Cruz. May nakasulat sa lumang pahina sa likod: "1924: Binayaran nina Don Aurelio Cruz, Alcalde Vicente Mendoza, at Kapitan Tomás Bautista ang utang."',
    english:
      'Stained tally ledger kept behind the canned goods — names crossed out in wet red grease pencil: Oct 14, Ernesto Dizon (10 years old, heard answering a lullaby at the dry well). Oct 21, Clara Bautista (Captain Tomás’s granddaughter). Oct 28, Teban. Oct 29, Soling Cruz. Glued inside the back cover is a brittle 1924 receipt reading: "Paid in full by Don Aurelio Cruz, Alcalde Vicente Mendoza, and Capt. Tomás Bautista."',
  },
  {
    id: 'note_logbook',
    number: 3,
    title: 'Note #3 — 1954 Parish Bell Tower Memo',
    date: 'November 2, 1954',
    author: 'Fr. Mateo Villanueva (Found in Outpost Drawer)',
    location: 'Ch. 2 · Barangay Outpost',
    clueCategory: 'logbook',
    tagalog:
      'Ipinakumpiska ng mga apo ni Don Aurelio ang lumang libro ng binyag ngayong 1954. Sabi nila, hindi raw kailangang malaman ng bagong henerasyon na may pinatay sa ilalim ng Balete. Hindi na nila ako pinatutugtog ng kampana nang alas-tres. Itinago ko ang totoo sa itaas ng belfry.',
    english:
      'Folded inside the 1984 police logbook is an older parish slip from 1954: "Don Aurelio’s sons confiscated the baptismal register today. They say our children must never read who was drowned beneath the Balete roots. They barred me from ringing the 3:00 AM bell. I have hidden the real confession inside the chapel bell tower — may God forgive my cowardice."',
  },
  {
    id: 'note_diary_1',
    number: 4,
    title: "Note #4 — Torn Wedding Vows (Nov. 2, 1924)",
    date: 'November 2, 1924',
    author: 'Elena Santos (Age 19)',
    location: 'Ch. 3 · Grand Sala',
    clueCategory: 'diary',
    tagalog:
      'Para kay Lito — kung hindi na ako dumating sa simbahan ngayong gabi, sabihin mo kay Soling na pinapunta ako nina Don Aurelio, Alcalde Mendoza, at Kapitan Bautista sa tabing-Balete para daw magpaanak. Bitbit ko ang tatlong puting sampaguita. Nangangako akong hindi ako bibitaw—',
    english:
      'Waterlogged bridal lace folded around a torn vow card: "To my betrothed — if I do not reach the altar tonight, tell my little sister Soling that Don Aurelio, Alcalde Mendoza, and Captain Bautista summoned me to the Balete grove to attend a birth. I braided three white sampaguita garlands for our walk. I promise I will never let go—" The ink bleeds out into dark river silt.',
  },
  {
    id: 'note_diary_2',
    number: 5,
    title: "Note #5 — Lola Soling's Diary: The Three Patriarchs",
    date: 'November 2, 1984 (12:15 AM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 3 · Dining Room & Kitchen',
    clueCategory: 'diary',
    tagalog:
      'Si Elena ang ate ko. Siya ay komadrona sa ilog—pinagtiwalaan niya ang tatlong ama ng San Isidro. Itinali nila siya sa mga ugat ng Balete upang ialay sa Matanda sa Punso at iligtas ang kanilang mga lupain sa baha ng 1924. Animnapung taon lang ang kasunduan. Ngayong gabi, tapos na ang utang nila.',
    english:
      'Elena was my older sister — a gentle barrio midwife who trusted the three patriarchs of San Isidro. After the 1924 flood swallowed the lower barrio, Don Aurelio raised his white clapboard house directly over the mass grave — keeping the untouched banquet table below and her torn veil upstairs as silence money. Tonight the sixty-year pact expires. Drop your gaze when she glides close — the iron kaldero on the stove is still warm.',
  },
  {
    id: 'note_diary_3',
    number: 6,
    title: "Note #6 — Father Mateo's Trembling 1954 Confession",
    date: 'November 3, 1954 (2:40 AM)',
    author: 'Fr. Mateo Villanueva',
    location: 'Ch. 4 · Master Bedroom',
    clueCategory: 'mimic_warning',
    tagalog:
      'Patawarin mo ako, Panginoon. Ako ang lumilok ng MATANG BASAG mula sa itim na balat ng Balete noong 1954! Natakot ako na kung bubuksan ng mga tao ang lumang oracion, lulubog ang buong San Isidro sa ilog. Kaya nilinlang ko sila—ginawa ko ang huwad na ika-apat na agimat upang manahimik ang sinumang magtatangka. HUWAG NIYONG SUSUNUGIN ANG MATANG BASAG.',
    english:
      'My hands shake so hard I tear the paper. In 1954, I learned what the three patriarchs drowned — and I carved the CRACKED EYE out of black Balete bark myself! I was terrified that undoing the pact would sink all of San Isidro under the river, so I forged a fourth relic to latch onto and silence whoever tried. Burn only the Sun, Moon, and Key — NEVER the Cracked Eye. My sin killed more than theirs.',
  },
  {
    id: 'note_confession',
    number: 7,
    title: "Note #7 — Founding Bloodline Seal (1924)",
    date: 'November 3, 1924',
    author: 'Don Aurelio Cruz · Alcalde V. Mendoza · Capt. T. Bautista',
    location: 'Ch. 4 · Study / Library',
    clueCategory: 'confession',
    tagalog:
      'Kami ay sumusumpa na babayaran ng aming dugo ang bawat 60 taon — 1 - 9 - 2 - 4 ang susi ng silong. Kinuha ng tatlong agimat (Araw ni Aurelio, Buwan ni Vicente, Susi ni Tomás) ang buhay ni Elena Santos kapalit ng tuyong lupa. Sinuman ang magbunyag sa pangalan ng babae ay siya nang magbabayad.',
    english:
      'Three fading wax seals pressed beside one brittle ledger line — kept directly above the 1924 mass grave beneath the house foundations: "We bind our estates and bloodlines for sixty dry harvests. Lock the cellar under the year of our bargain: 1 - 9 - 2 - 4. Aurelio’s Sun, Vicente’s Moon, and Tomás’s Key bought the silence of Elena Santos. Should her true name ever be spoken over white sampaguita, or our three brass relics burned, the river takes back San Isidro."',
  },
  {
    id: 'note_ritual_scroll',
    number: 8,
    title: "Note #8 — Lola Soling's Final Lullaby & Choice",
    date: 'November 2, 1984 (3:00 AM)',
    author: 'Lola Soling Cruz',
    location: 'Ch. 5 · Basement Oracion Altar',
    clueCategory: 'ritual_scroll',
    tagalog:
      'Apo, nandito ako sa Balete. Tapos na ang 1924. Tatlo lang ang landas natin: (1) Sunugin ang tatlong tunay na tanso ng mga salarin at hayaang lumubog ang San Isidro upang makapagpahinga ang mga patay; (2) Isara ang tarangkahan at maging bagong kabayaran; o (3) Ialay ang 3 puting Sampaguita sa puntod at sambitin ang tunay niyang pangalan—ELENA SANTOS. Patawarin mo ako, Ate.',
    english:
      'Grandchild — I am waiting at the Balete steps to finish my sister’s funeral. Three choices remain: (1) Burn the three patriarchs’ true brass relics with the Blessed Incense and let San Isidro drown so the dead may rest; (2) Pull the iron gate lever and pay the 60-year debt in blood yourself; or (3) Lay the 3 hidden white Sampaguita garlands on her grave and speak her real name — ELENA SANTOS — breaking the curse with forgiveness. Wait for me, Ate.',
  },
];

export function getActTitleBanner(act: StoryAct): StorySubtitleEvent {
  switch (act) {
    case 1:
      return {
        id: nextSubId('act1'),
        speaker: 'Narrator',
        actNumber: 1,
        actSubtitle: 'ACT I — THE WRONG ARRIVAL',
        tagalogText: 'Nobyembre 2, 1984 · Lumubog na ang Tulay',
        text: 'Your jeepney stalls in the monsoon rain. Ahead, Mang Ernesto bangs the rusted barrier gate — behind you, black river water rises across the road.',
        style: 'act_banner',
        durationMs: 7800,
      };
    case 2:
      return {
        id: nextSubId('act2'),
        speaker: 'Narrator',
        actNumber: 2,
        actSubtitle: 'ACT II — THE THREE WITNESSES',
        tagalogText: 'Tatlong Saksi sa Walang-Taong Liwasan',
        text: 'Three leads sleep in the dead plaza: the Stopped Watch, the Choir in the Dark, and the Voice in the Well. Uncover them in any order.',
        style: 'act_banner',
        durationMs: 7600,
      };
    case 3:
      return {
        id: nextSubId('act3'),
        speaker: 'Narrator',
        actNumber: 3,
        actSubtitle: 'ACT III — THE WHITE HOUSE (1924)',
        tagalogText: 'Bahay na Puti · Itinayo sa Ibabaw ng 1924',
        text: 'The house was built over the flood mass grave. Upstairs, Elena’s interrupted wedding night still waits behind locked clapboard walls.',
        style: 'act_banner',
        durationMs: 7800,
      };
    case 4:
      return {
        id: nextSubId('act4'),
        speaker: 'Narrator',
        actNumber: 4,
        actSubtitle: 'ACT IV — THE FALSE VICTORY',
        tagalogText: 'Ang Sigaw sa Ulan at ang Kawayanan',
        text: 'Run low through the lightning-lit courtyard into the bamboo maze. Follow the red cloth ribbons — the exit road lies waiting ahead.',
        style: 'act_banner',
        durationMs: 7600,
      };
    case 5:
      return {
        id: nextSubId('act5'),
        speaker: 'Narrator',
        actNumber: 5,
        actSubtitle: 'ACT V — THE SIXTY-YEAR HOUR',
        tagalogText: 'Elena Santos · 1924–1984',
        text: 'Sixty years ends beneath these Balete roots. Burn the founders’ brass to drown San Isidro, seal the gate behind yourself, or speak Elena’s name over white Sampaguita.',
        style: 'act_banner',
        durationMs: 8500,
      };
  }
}

export function getChapterIntroSubtitle(chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8): StorySubtitleEvent {
  switch (chapter) {
    case 1:
      return getActTitleBanner(1);
    case 2:
      return getActTitleBanner(2);
    case 3:
      return getActTitleBanner(3);
    case 4:
      return {
        id: nextSubId('ch4'),
        speaker: 'Narrator',
        actNumber: 3,
        actSubtitle: 'ACT III — THE 1924 MEMORY SHIFT',
        tagalogText: 'Ikalawang Palapag · 1954',
        text: 'Narra floorboards sigh beneath your boots. Find the true relics of Aurelio, Vicente, and Tomás — and beware the Cracked Eye Father Mateo forged to hush you.',
        style: 'act_banner',
        durationMs: 7200,
      };
    case 5:
      return {
        id: nextSubId('ch5'),
        speaker: 'Narrator',
        actNumber: 3,
        actSubtitle: 'ACT III — BASEMENT BETRAYAL (1-9-2-4)',
        tagalogText: 'Ang Lihim sa Silong',
        text: 'The brass trapdoor opens toward river-scented stone. Dial 1-9-2-4 below to uncover Father Mateo’s betrayal — then be ready to flee through the cellar window.',
        style: 'act_banner',
        durationMs: 7200,
      };
    case 6:
      return getActTitleBanner(4);
    case 7:
      return {
        id: nextSubId('ch7'),
        speaker: 'Narrator',
        actNumber: 4,
        actSubtitle: 'ACT IV — THE BAMBOO MAZE',
        tagalogText: 'Ang Kawayanan',
        text: 'Follow the red cloth ribbons toward the highway exit. Stay low — something wearing a familiar voice waits between the stalks.',
        style: 'act_banner',
        durationMs: 7200,
      };
    case 8:
      return getActTitleBanner(5);
  }
}

export function getPrologueIntroSubtitle(): StorySubtitleEvent {
  return getActTitleBanner(1);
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
    | 'mimic_backfire'
    | 'ernesto_warning'
    | 'flood_sealed'
    | 'am_radio_alert'
    | 'well_voice_cry'
    | 'well_capiz_reveal'
    | 'zaguan_slam'
    | 'portrait_examined'
    | 'memory_shift_1924'
    | 'cellar_escape'
    | 'false_victory_lola',
  playerName?: string,
  count?: number
): StorySubtitleEvent {
  switch (beat) {
    case 'watch_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "Lola Soling's watch — stopped dead at 3:00 AM, etched inside: 'Elena & Soling, 1924.' I need the Bolt Cutters from Mang Kiko's store.",
        style: 'character',
        durationMs: 6400,
      };
    case 'shutter_open':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'The rusted shutter shrieks upward. The ledger on the counter is still damp with ink.',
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
        text: 'Outpost Key — opens the Dry Well winch house. Someone left Father Mateo’s 1954 bell-tower slip tucked underneath.',
        style: 'character',
        durationMs: 5400,
      };
    case 'outpost_scare':
      return {
        id: nextSubId('beat'),
        speaker: 'Barangay Outpost',
        text: 'Behind your shoulder, the heavy wooden door slowly swings ajar — as if someone stepped in behind you.',
        style: 'narrative',
        durationMs: 4800,
      };
    case 'matchbox_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Dry vestry matches. Light all three candles on the chapel altar — even if the bell answers.',
        style: 'character',
        durationMs: 5000,
      };
    case 'candle_lit':
      return {
        id: nextSubId('beat'),
        speaker: 'Old Stone Chapel',
        text: `Altar candle lit (${count ?? 1}/3). A faint woman's hum answers from the rafters.`,
        style: 'narrative',
        durationMs: 3600,
      };
    case 'chapel_key_scare':
      return {
        id: nextSubId('beat'),
        speaker: 'Old Stone Chapel',
        text: 'The iron bell goes dead silent. Beneath the cross drops the rusted Tool Shed Key — warm, wet, and smelling of river silt.',
        style: 'narrative',
        durationMs: 6800,
      };
    case 'well_lowered':
      return {
        id: nextSubId('beat'),
        speaker: 'Dry Well',
        text: 'The rusted bucket hits black mud far below. A soft sobbing lullaby rises straight through the shaft.',
        style: 'narrative',
        durationMs: 6200,
      };
    case 'fuel_can':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Fuel Can salvaged from the well rim. Next: unlock the Tool Shed using the Chapel Key.',
        style: 'character',
        durationMs: 5400,
      };
    case 'crank_fuse':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: 'Generator Crank and Heavy Fuse secured. Head to the Bahay na Bato gate generator.',
        style: 'character',
        durationMs: 5200,
      };
    case 'brass_crest':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "Don Aurelio's Brass Crest! Unlocks the Grand Staircase Gate to the second floor.",
        style: 'character',
        durationMs: 5200,
      };
    case 'veil_creak':
      return {
        id: nextSubId('beat'),
        speaker: 'Master Bedroom',
        text: "The empty rocking chair creaks slowly beneath Elena Santos's yellowed 1924 wedding veil.",
        style: 'narrative',
        durationMs: 4800,
      };
    case 'plaque_solved':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "1-9-2-4. The hidden ledger slot clicks ajar — revealing Captain Tomás's Crossed Key amulet.",
        style: 'character',
        durationMs: 5400,
      };
    case 'amulet_whisper':
      return {
        id: nextSubId('beat'),
        speaker: 'Elena Santos',
        tagalogText: 'Ibigay mo sa akin ang mga pangalan nila...',
        text: `Give me their names... (${count ?? 1}/3 founding patriarch relics)`,
        style: 'whisper',
        durationMs: 5200,
      };
    case 'fake_amulet_whisper':
      return {
        id: nextSubId('beat'),
        speaker: 'Fr. Mateo (Echo · 1954)',
        tagalogText: 'Huwag mong susunugin ang uling ng Balete...',
        text: 'I carved that Cracked Eye to silence you — DO NOT throw it into the brazier!',
        style: 'whisper',
        durationMs: 6000,
      };
    case 'altar_revealed':
      return {
        id: nextSubId('beat'),
        speaker: 'Oracion Altar',
        text: "All three patriarch relics lock into the drowned stone pedestal. Lola Soling's final trembling note lies beneath.",
        style: 'narrative',
        durationMs: 6000,
      };
    case 'gate_switch':
      return {
        id: nextSubId('beat'),
        speaker: 'Rear Courtyard Gate',
        text: `Iron latch released (${count ?? 1}/2 switches). Sink low in the grass when wings sweep overhead!`,
        style: 'narrative',
        durationMs: 5000,
      };
    case 'incense_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: `Blessed Incense Stick gathered (${count ?? 1}/3). Move quietly along the red ribbons.`,
        style: 'character',
        durationMs: 4800,
      };
    case 'shawl_found':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        text: "Lola Soling's knit shawl — still warm against the wet bark beneath Elena's roots.",
        style: 'character',
        durationMs: 5600,
      };
    case 'sampaguita_found':
      return {
        id: nextSubId('beat'),
        speaker: 'Narrator',
        text: `White Sampaguita garland gathered (${count ?? 1}/3). Offer all three at Elena Santos’s grave marker to speak her name.`,
        style: 'narrative',
        durationMs: 5800,
      };
    case 'ritual_step':
      return {
        id: nextSubId('beat'),
        speaker: 'Balete Cleansing Brazier',
        tagalogText: 'Wala nang kasunduan sa ilalim ng lupa...',
        text: `Founder relic burned (${count ?? 1}/3). The river rises beneath the mud — hooves tear closer!`,
        style: 'narrative',
        durationMs: 5200,
      };
    case 'ritual_dawn':
      return {
        id: nextSubId('beat'),
        speaker: 'Narrator',
        tagalogText: 'Tapos na ang 1924. Lumaya na sila.',
        text: 'The blood pact splits to cold ash as amber dawn breaks over the rising water. Cross the Dawn Gate!',
        style: 'narrative',
        durationMs: 7400,
      };
    case 'mimic_backfire':
      return {
        id: nextSubId('beat'),
        speaker: 'Elena Santos',
        tagalogText: 'Salamat sa bagong katawan...',
        text: 'Thank you for the new vessel...',
        style: 'whisper',
        durationMs: 5000,
      };
    case 'ernesto_warning':
      return {
        id: nextSubId('beat'),
        speaker: 'Mang Ernesto (Barangay Tanod)',
        tagalogText: 'Bumalik kayo — lubog na sa tubig ang tulay sa likod niyo!',
        text: 'Turn back — the road behind you is already underwater!',
        style: 'character',
        durationMs: 6200,
      };
    case 'flood_sealed':
      return {
        id: nextSubId('beat'),
        speaker: 'San Isidro Bridge',
        tagalogText: 'Umapaw na ang itim na ilog sa likuran niyo.',
        text: 'Black floodwater surges over the stalled jeepney behind you. There is no way back — only forward through the barrier gate.',
        style: 'narrative',
        durationMs: 5600,
      };
    case 'am_radio_alert':
      return {
        id: nextSubId('beat'),
        speaker: '1984 AM Radio (DZSI)',
        tagalogText: '“...abiso sa lahat ng residente ng San Isidro... umalis bago mag-alas tres...”',
        text: '“—emergency evacuation notice for Barrio San Isidro—clear the plaza before 3:00 AM—” You click the dial dead; a shadow darts past the shutter.',
        style: 'narrative',
        durationMs: 6600,
      };
    case 'well_voice_cry':
      return {
        id: nextSubId('beat'),
        speaker: 'Dry Well',
        tagalogText: '“Tulungan niyo ako...”',
        text: 'A muffled childlike cry echoes up from the wet stone shaft. “Help me...”',
        style: 'whisper',
        durationMs: 5000,
      };
    case 'well_capiz_reveal':
      return {
        id: nextSubId('beat'),
        speaker: 'Bahay na Bato',
        tagalogText: 'Bumukas ang mga pulang capiz sa itaas...',
        text: 'Thunder splits the sky. Across the plaza, the second-floor red capiz windows blaze on — a broken-necked silhouette watches from the glass, then vanishes.',
        style: 'narrative',
        durationMs: 6400,
      };
    case 'zaguan_slam':
      return {
        id: nextSubId('beat'),
        speaker: 'Bahay na Bato',
        tagalogText: 'Sumara ang malaking pinto ng zaguan!',
        text: 'The heavy carriage doors slam shut behind the squad. Only the scratched-out 1924 founding portrait waits in the dark sala.',
        style: 'narrative',
        durationMs: 5800,
      };
    case 'portrait_examined':
      return {
        id: nextSubId('beat'),
        speaker: playerName || 'Survivor',
        tagalogText: 'Cruz · Mendoza · Bautista — tatlong uka para sa Araw, Buwan, at Susi.',
        text: 'Beneath the scratched paint: three recessed crest slots — Sun (Aurelio), Crescent (Vicente), and Crossed Key (Tomás).',
        style: 'character',
        durationMs: 6000,
      };
    case 'memory_shift_1924':
      return {
        id: nextSubId('beat'),
        speaker: '1924 Memory Echo',
        tagalogText: '“Elena! Hintayin mo ako sa hagdan!”',
        text: 'Golden candlelight floods the sala for four breathless seconds — a faint kundiman piano drifts upstairs as Elena flees up the grand staircase.',
        style: 'narrative',
        durationMs: 4600,
      };
    case 'cellar_escape':
      return {
        id: nextSubId('beat'),
        speaker: 'Basement Cellar',
        tagalogText: 'Binasag ng hangin ang bintana ng silong — labas na!',
        text: 'A deafening screech tears across the floorboards above! Climb through the busted cellar window into the monsoon courtyard!',
        style: 'narrative',
        durationMs: 5600,
      };
    case 'false_victory_lola':
      return {
        id: nextSubId('beat'),
        speaker: 'Lola Soling',
        tagalogText: 'Hindi pa kayo makakaalis. Alas-tres na. Tingnan niyo ang tulay.',
        text: '“You can’t leave yet. The clock hit three. Look at the bridge.” Floodwater seals the exit behind her — hooves erupt from the bamboo!',
        style: 'character',
        durationMs: 7400,
      };
  }
}

const ENTITY_WHISPERS: Record<
  EntityType,
  { investigate: { tagalog: string; english: string }[]; chase: { tagalog: string; english: string }[] }
> = {
  kaperosa: {
    investigate: [
      { tagalog: 'Nasaan si Soling... lumaki ka na pala...', english: 'Where is my little sister Soling... how old you have grown...' },
      { tagalog: 'Tulog na... malalim na ang tubig...', english: 'Sleep now... the water is deep beneath your floor...' },
    ],
    chase: [
      { tagalog: 'Huwag kang pumikit—sabihin mo ang pangalan ko!', english: 'Do not blink — speak my true name!' },
      { tagalog: 'Akin na ang hininga mo — animnapung taon akong naghintay!', english: 'Give me your breath — I waited sixty years!' },
    ],
  },
  tikbalang: {
    investigate: [
      { tagalog: 'Tapos na ang animnapung taon ng tatlong ama...', english: 'The three fathers’ sixty years expired at midnight...' },
      { tagalog: 'Naririnig ko ang putik sa ilalim ng sapatos mo...', english: 'I hear the mud shifting under your boots...' },
    ],
    chase: [
      { tagalog: 'Isa sa inyo ang magbabayad bago mag-umaga!', english: 'One of you pays the 1924 debt before dawn!' },
      { tagalog: 'Tumakbo ka pa — mas malakas ang kabog ng puso mo!', english: 'Run harder — I hear your heart knocking against your ribs!' },
    ],
  },
  manananggal: {
    investigate: [
      { tagalog: 'Tiktik... tiktik... amoy dugo ng mga taga-San Isidro...', english: 'Tiktik... tiktik... I scent blood from the estate...' },
      { tagalog: 'Walang kampana ang makapagliligtas sa inyo rito...', english: 'No parish bell will hush what hunts above the eaves...' },
    ],
    chase: [
      { tagalog: 'Mula sa ulap — huli ka!', english: 'Down from the storm — yours!' },
      { tagalog: 'Dapa sa talahib... kung may natitira pang hininga!', english: 'Press into the cogon grass... while you still breathe!' },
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
      ? 'Elena Santos (Kaperosa)'
      : entity === 'tikbalang'
        ? 'Tikbalang'
        : 'Manananggal';

  return {
    id: nextSubId('whisper'),
    speaker,
    tagalogText: pick.tagalog,
    text: pick.english,
    style: 'whisper',
    durationMs: behavior === 'chase' ? 4400 : 3600,
  };
}

export const NPC_DEFINITIONS: Record<NpcId, NpcDefinition> = {
  mang_ernesto: {
    id: 'mang_ernesto',
    name: 'Mang Ernesto',
    role: 'Retired Barangay Tanod (1954 Witness)',
    location: 'Barangay Outpost Doorway',
    greetingTagalog: 'Huwag kang aawit... maririnig niya sa balon.',
    greeting: 'Keep that beam off the capiz glass. I was a boy when my father held the lantern for Father Mateo back in ’54 — I stayed to warn whoever came looking.',
    avatarPreset: 6,
    questions: [
      {
        id: 'ernesto_gone',
        question: 'Why is the whole barrio empty?',
        tagalog: 'Alam ng matatanda na tapos na ang 60 taon.',
        response: 'The descendants of Cruz, Mendoza, and Bautista packed before sundown on October 30. Only those who remembered the 1924 pact realized the river was coming back to collect — everyone else thought it was just the storm.',
      },
      {
        id: 'ernesto_lola',
        question: 'What did Lola Soling tell you?',
        tagalog: 'Kapatid niya pala si Elena...',
        response: 'Elena Santos was Soling’s older sister — a midwife promised to wed in November 1924. Soling never forgave Don Aurelio. She took a bundle of brass keys and walked straight toward the Balete to finally bury her sister.',
      },
      {
        id: 'ernesto_gate',
        question: 'How do we unlock the ancestral house?',
        tagalog: 'Susi sa mesa, gasolina sa balon, piyesa sa bodega.',
        response: 'Take the desk key for the Dry Well winch house to haul up the Fuel Can. Light all three chapel candles — even when the bell answers — to drop the Tool Shed key. Start the generator outside the estate gate.',
      },
    ],
  },
  aling_pilar: {
    id: 'aling_pilar',
    name: 'Aling Pilar',
    role: 'Old Chapel Caretaker',
    location: 'Old Stone Chapel Pew',
    greetingTagalog: 'Tahimik na ang kampana ni Padre Mateo...',
    greeting: 'Father Mateo’s bell stopped at last. Sit out of the rain a moment — I kept this bench dry for Elena’s sister.',
    avatarPreset: 5,
    questions: [
      {
        id: 'pilar_elena',
        question: 'Who really drowned in 1924?',
        tagalog: 'Hindi aksidente ang nangyari kay Elena Santos.',
        response: 'It was never a flood accident. Don Aurelio Cruz, Alcalde Vicente Mendoza, and Captain Tomás Bautista forced Elena Santos beneath the Balete roots to spare their own estates. When she glides close, drop your eyes to the floorboards — staring drags you back to the mud.',
      },
      {
        id: 'pilar_fake',
        question: 'Why is there a fourth amulet?',
        tagalog: 'Inukit ni Padre Mateo ang Matang Basag noong 1954!',
        response: 'Father Mateo feared the barrio would drown if the truth got out, so in 1954 he carved the Cracked Eye from black Balete bark to silence anyone trying the ritual. Leave that cursed wood out of the brazier, or Elena takes your breath instead.',
      },
      {
        id: 'pilar_stay',
        question: 'Is there any way to save San Isidro AND free Elena?',
        tagalog: 'Ang tatlong puting sampaguita at ang tunay niyang pangalan.',
        response: 'Maybe not the stone walls — the pact was rotten from the first hour. But I kept Sampaguita Offering #1 on the back pew. Find the other two in the Kitchen and Master Bedroom, lay them on her grave under the Balete, and speak her full name: Elena Santos.',
      },
    ],
  },
  lola_soling: {
    id: 'lola_soling',
    name: 'Lola Soling Cruz',
    role: 'Elena’s Younger Sister · San Isidro Elder',
    location: 'Giant Balete Clearing Steps',
    greetingTagalog: 'Nakarating ka rin, apo... hindi ko na siya maiiwan.',
    greeting: 'You made it through the red ribbons. Listen — the water under our boots is already moving. Sixty years ago my older sister held my hand right before they called her to these roots.',
    avatarPreset: 1,
    questions: [
      {
        id: 'soling_end',
        question: 'Who pays the price if we burn the pact?',
        tagalog: 'Lulubog ang lupa, pero makapagpapahinga na ang mga patay.',
        response: 'Feed the three founding patriarchs’ brass relics and Blessed Incense into the brazier — never Father Mateo’s Cracked Eye. San Isidro will sink beneath the river tonight, washing away their guilt, and the dead will finally sleep.',
      },
      {
        id: 'soling_free',
        question: 'Can forgiveness break it instead?',
        tagalog: 'Sabihin mo lang: "Elena Santos — wala nang dapat magbayad."',
        response: 'Bring all three white Sampaguita garlands to her sunken grave marker beneath the roots. Speak her real name without fear. She never hated us — she just wanted her little sister to finish her funeral.',
      },
    ],
  },
};
