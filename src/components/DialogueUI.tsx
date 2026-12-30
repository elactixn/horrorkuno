import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Flame, Lock, X } from 'lucide-react';
import type { DiaryEntry, StorySubtitleEvent } from '../game/types';
import { STORY_NOTES } from '../game/DialogueData';

interface DialogueUIProps {
  activeSubtitle: StorySubtitleEvent | null;
  activeWhisper: StorySubtitleEvent | null;
  activeNote: DiaryEntry | null;
  readNoteIds: string[];
  studyLockOpen: boolean;
  trapdoorLockOpen: boolean;
  brazierChoiceOpen: boolean;
  onCloseNote: () => void;
  onSelectNote: (entry: DiaryEntry) => void;
  onCloseStudyLock: () => void;
  onSubmitStudyLock: (code: string) => boolean;
  onCloseTrapdoorLock: () => void;
  onSubmitTrapdoorLock: (code: string) => boolean;
  onCloseBrazierChoice: () => void;
  onSubmitBrazierChoice: (includeFake: boolean) => void;
  onDialClick?: () => void;
}

/**
 * Sleek bottom-screen Subtitle Bar, flickering Entity Whispers,
 * worn 1984 sepia Telegram & Diary Reader, Study 3-Dial Lock, and Brazier Offering Choice.
 */
export function DialogueUI({
  activeSubtitle,
  activeWhisper,
  activeNote,
  readNoteIds,
  studyLockOpen,
  trapdoorLockOpen,
  brazierChoiceOpen,
  onCloseNote,
  onSelectNote,
  onCloseStudyLock,
  onSubmitStudyLock,
  onCloseTrapdoorLock,
  onSubmitTrapdoorLock,
  onCloseBrazierChoice,
  onSubmitBrazierChoice,
  onDialClick,
}: DialogueUIProps) {
  const [dials, setDials] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [lockError, setLockError] = useState(false);

  const recoveredNotes = STORY_NOTES.filter((n) => readNoteIds.includes(n.id));
  const currentIdx = activeNote
    ? recoveredNotes.findIndex((n) => n.id === activeNote.id)
    : -1;

  const lockOpen = studyLockOpen || trapdoorLockOpen;
  const modalBlocking = Boolean(activeNote || lockOpen || brazierChoiceOpen);

  const stepDial = (index: 0 | 1 | 2 | 3, delta: number) => {
    setLockError(false);
    onDialClick?.();
    setDials((prev) => {
      const next: [number, number, number, number] = [...prev];
      next[index] = (next[index] + delta + 10) % 10;
      return next;
    });
  };

  const handleCloseLock = () => {
    setLockError(false);
    setDials([0, 0, 0, 0]);
    if (trapdoorLockOpen) onCloseTrapdoorLock();
    else onCloseStudyLock();
  };

  const handleTryUnlock = () => {
    const code = `${dials[0]}${dials[1]}${dials[2]}${dials[3]}`;
    const ok = trapdoorLockOpen ? onSubmitTrapdoorLock(code) : onSubmitStudyLock(code);
    if (!ok) {
      setLockError(true);
    } else {
      setLockError(false);
      setDials([0, 0, 0, 0]);
    }
  };

  return (
    <>
      {/* Flickering Entity Whisper Subtitle */}
      {activeWhisper && !modalBlocking && (
        <div className="fixed bottom-24 md:bottom-28 inset-x-0 z-20 flex justify-center px-4 pointer-events-none">
          <div className="max-w-lg text-center space-y-0.5 animate-[whisperFlicker_0.35s_steps(2)_infinite]">
            <p className="text-[10px] tracking-[0.22em] text-[#dc2626] font-medium">
              {activeWhisper.speaker}
            </p>
            {activeWhisper.tagalogText && (
              <p className="font-display text-sm italic tracking-wider text-[#fecaca]">
                “{activeWhisper.tagalogText}”
              </p>
            )}
            <p className="text-xs text-[#cbb0b0]">{activeWhisper.text}</p>
          </div>
        </div>
      )}

      {/* Cinematic Fading Top-Screen Act Title Card (Host -> All Clients synced) */}
      {activeSubtitle && activeSubtitle.style === 'act_banner' && !modalBlocking && (
        <div
          key={`act-${activeSubtitle.id}`}
          className="fixed top-14 md:top-16 inset-x-0 z-20 flex justify-center px-4 pointer-events-none"
        >
          <div className="max-w-xl w-full px-6 py-3.5 text-center bg-[#090707]/82 border-y border-[#8b1e1e]/80 animate-[subtitleFadeIn_0.55s_ease-out]">
            <p className="font-display text-base md:text-xl tracking-[0.22em] text-[#f5efe4] uppercase">
              {activeSubtitle.actSubtitle || activeSubtitle.speaker}
            </p>
            {activeSubtitle.tagalogText && (
              <p className="text-[11px] italic tracking-[0.12em] text-[#d97706] mt-0.5">
                {activeSubtitle.tagalogText}
              </p>
            )}
            <p className="text-[11px] md:text-xs text-[#d6cec2] mt-1.5 leading-relaxed">
              {activeSubtitle.text}
            </p>
          </div>
        </div>
      )}

      {/* Sleek Translucent Bottom Subtitle Bar (never blocks center view) */}
      {activeSubtitle && activeSubtitle.style !== 'act_banner' && !modalBlocking && (
        <div className="fixed bottom-5 md:bottom-6 inset-x-0 z-20 flex justify-center px-4 pointer-events-none">
          <div
            key={activeSubtitle.id}
            className={`max-w-2xl w-full px-5 py-3 text-center animate-[subtitleFadeIn_0.4s_ease-out] ${
              activeSubtitle.style === 'whisper'
                ? 'bg-[#0c0707]/86 border border-[#521a1a]'
                : 'bg-[#09090a]/84 border border-[#26211d]'
            }`}
          >
            <p
              className={`text-[10px] tracking-[0.18em] font-medium mb-0.5 ${
                activeSubtitle.style === 'whisper'
                  ? 'text-[#ef4444]'
                  : activeSubtitle.style === 'character'
                    ? 'text-[#d97706]'
                    : 'text-[#a8a29e]'
              }`}
            >
              {activeSubtitle.speaker}
            </p>

            <p className="text-xs md:text-sm text-[#f0eae0] leading-relaxed">
              {activeSubtitle.text}
            </p>

            {activeSubtitle.tagalogText && (
              <p className="text-[11px] italic text-[#c49a9a] mt-0.5">
                {activeSubtitle.tagalogText}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 1984 Worn Sepia Telegram & Diary Notes Reader */}
      {activeNote && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8 bg-[#070809]/88 pointer-events-auto">
          <div className="relative w-full max-w-2xl bg-[#ead9b5] text-[#231911] border-2 border-[#755b39] shadow-2xl overflow-hidden">
            <div
              className="p-6 md:p-8 space-y-5 relative"
              style={{
                background:
                  'radial-gradient(circle at 20% 15%, rgba(255,248,225,0.55), transparent 60%), radial-gradient(circle at 85% 90%, rgba(112,74,30,0.34), transparent 60%), repeating-linear-gradient(0deg, rgba(84,60,34,0.03) 0px, rgba(84,60,34,0.03) 1px, transparent 1px, transparent 4px), #e3d1a7',
              }}
            >
              <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-[#9b8055] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#7c2d12] font-mono-code">
                    <span>PT&amp;T Telegram · Doc 0{activeNote.number}/08</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeNote.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeNote.location}</span>
                  </div>
                  <h2 className="font-display text-xl md:text-2xl font-semibold text-[#1c130b] leading-snug">
                    {activeNote.title}
                  </h2>
                  <p className="text-xs font-mono-code text-[#543d24]">{activeNote.author}</p>
                </div>

                <button
                  type="button"
                  onClick={onCloseNote}
                  className="p-2 text-[#543d24] hover:text-[#1c130b] hover:bg-[#d6c295] transition-colors cursor-pointer"
                  aria-label="Close document"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#7c2d12] font-mono-code">
                    Orihinal na Sulat (Tagalog)
                  </p>
                  <p className="text-sm italic font-serif leading-relaxed text-[#2b1d12]">
                    {activeNote.tagalog}
                  </p>
                </div>

                <div className="space-y-2 md:border-l md:border-[#b59b70] md:pl-6">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-[#543d24] font-mono-code">
                    English Transcript
                  </p>
                  <p className="text-sm font-mono-code leading-relaxed text-[#1f160e]">{activeNote.english}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#b0966c]">
                <div className="flex items-center gap-2 text-xs text-[#64492b]">
                  {recoveredNotes.length > 1 && currentIdx >= 0 && (
                    <>
                      <button
                        type="button"
                        disabled={currentIdx <= 0}
                        onClick={() => onSelectNote(recoveredNotes[currentIdx - 1])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#9e8358] text-[#2b1e12] hover:bg-[#dac69b] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        disabled={currentIdx >= recoveredNotes.length - 1}
                        onClick={() => onSelectNote(recoveredNotes[currentIdx + 1])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#9e8358] text-[#2b1e12] hover:bg-[#dac69b] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <span className="font-mono-code">
                    Recovered {readNoteIds.length}/8 Documents
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onCloseNote}
                  className="px-5 py-2 bg-[#7f1d1d] hover:bg-[#991b1b] text-[#fdf8ee] text-xs font-medium tracking-wide transition-colors cursor-pointer"
                >
                  Fold Note [E]
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chapters 4 & 5: Interactive 4-Dial Combination Lock Modal (1924) */}
      {lockOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070809]/88 pointer-events-auto">
          <div className="w-full max-w-md bg-[#12100e] border border-[#3a3026] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#24201c] pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#d97706] font-display tracking-[0.14em]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {trapdoorLockOpen
                      ? 'Basement Trapdoor — 4-Dial Brass Lock'
                      : 'Study Ancestral Wall Plaque — Align 4 Dates'}
                  </span>
                </div>
                <p className="text-xs text-[#a8a29e]">
                  {trapdoorLockOpen
                    ? 'Turn the four brass wheels to the ancestral year from the Bahay na Bato portrait and study plaque to unseal the cellar stairs.'
                    : 'Align the four-digit founding year etched on the scratched-out parlor portrait to unseal the Crossed Key amulet and elder confession.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseLock}
                className="p-1.5 text-[#a8a29e] hover:text-white cursor-pointer"
                aria-label="Close lock"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-3 py-2">
              {([0, 1, 2, 3] as const).map((idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center bg-gradient-to-b from-[#2b2015] via-[#17120c] to-[#2b2015] border border-[#6e5230] py-3 space-y-2 shadow-inner"
                >
                  <span className="text-[10px] tracking-[0.16em] text-[#c79a52]">
                    {idx === 0 ? 'I' : idx === 1 ? 'II' : idx === 2 ? 'III' : 'IV'}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepDial(idx, 1)}
                    className="p-1.5 text-[#d4b47c] hover:text-[#fbbf24] cursor-pointer"
                    aria-label={`Increase dial ${idx + 1}`}
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepDial(idx, 1)}
                    className="font-mono-code text-3xl text-[#fef3c7] w-12 text-center py-1 bg-[#120d08] border border-[#856235] cursor-pointer hover:border-[#f59e0b]"
                    title="Click to rotate brass wheel"
                  >
                    {dials[idx]}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepDial(idx, -1)}
                    className="p-1.5 text-[#d4b47c] hover:text-[#fbbf24] cursor-pointer"
                    aria-label={`Decrease dial ${idx + 1}`}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            {lockError && (
              <p className="text-xs text-[#ef4444] text-center">
                The brass latch resists. Check the four-digit year carved beneath the 1924 family
                portrait.
              </p>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#24201c]">
              <button
                type="button"
                onClick={handleCloseLock}
                className="px-4 py-2 text-xs text-[#a8a29e] hover:text-white border border-[#2c2723] cursor-pointer"
              >
                Step Back
              </button>
              <button
                type="button"
                onClick={handleTryUnlock}
                className="px-5 py-2 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-xs font-medium cursor-pointer"
              >
                Turn Latch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 3.3: Cleansing Brazier Offering Choice (when carrying the counterfeit Cracked Eye!) */}
      {brazierChoiceOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070809]/88 pointer-events-auto">
          <div className="w-full max-w-md bg-[#12100e] border border-[#4a261f] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#24201c] pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#d97706] font-display tracking-[0.14em]">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Balete Cleansing Brazier</span>
                </div>
                <p className="text-xs text-[#c7bfb4] leading-relaxed">
                  You are carrying the three brass anting-anting—and the cold, blackened Cracked Eye
                  talisman from Elena’s bedroom. Choose which charms to place into the fire.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseBrazierChoice}
                className="p-1.5 text-[#a8a29e] hover:text-white cursor-pointer"
                aria-label="Close brazier"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => onSubmitBrazierChoice(false)}
                className="w-full text-left p-4 bg-[#171411] hover:bg-[#211c16] border border-[#4a3a25] transition-colors space-y-1 cursor-pointer"
              >
                <p className="text-sm font-medium text-[#f5f0e6]">
                  Offer only the 3 Sacred Brass Amulets
                </p>
                <p className="text-xs text-[#a8a29e]">
                  Discard the blackened Cracked Eye bark into the mud before lighting the oracion.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSubmitBrazierChoice(true)}
                className="w-full text-left p-4 bg-[#180d0d] hover:bg-[#261212] border border-[#5c1d1d] transition-colors space-y-1 cursor-pointer"
              >
                <p className="text-sm font-medium text-[#fecaca]">
                  Offer all 4 Amulets (Include the Cracked Eye)
                </p>
                <p className="text-xs text-[#b88989]">
                  Place the Cracked Eye talisman straight into the brazier embers alongside the brass.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
