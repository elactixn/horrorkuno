import { RotateCcw, Home } from 'lucide-react';
import type { EndingId, WorldProgressState } from '../game/types';
import { ENDINGS_CATALOG, getEndingById } from '../game/StoryState';

interface EndingScreenProps {
  endingId: EndingId;
  unlockedEndings: EndingId[];
  progress: WorldProgressState;
  sacrificeName?: string;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function EndingScreen({
  endingId,
  unlockedEndings,
  progress,
  sacrificeName,
  onPlayAgain,
  onReturnTitle,
}: EndingScreenProps) {
  const ending = getEndingById(endingId);
  const elapsedSec = Math.max(1, Math.floor((Date.now() - progress.startedAt) / 1000));
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  const toneAccent =
    ending.tone === 'dawn'
      ? 'text-[#f59e0b]'
      : ending.tone === 'peaceful'
        ? 'text-[#38bdf8]'
        : 'text-[#dc2626]';

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#070809]/95 p-6 md:p-12 flex items-center justify-center">
      <div className="w-full max-w-4xl space-y-8 my-auto">
        {/* Unlocked Ending Narrative */}
        <div className="bg-[#11100f] border border-[#2c2723] p-7 md:p-9 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#24201c] pb-4">
            <div className="space-y-1">
              <p className={`text-xs tracking-[0.22em] font-medium ${toneAccent}`}>
                Ending 0{ending.number} of 06
              </p>
              <h1 className="font-display text-3xl md:text-4xl tracking-[0.1em] text-[#f5f0e6]">
                {ending.title}
              </h1>
              <p className="text-sm italic text-[#a8a29e]">{ending.tagalogSubtitle}</p>
            </div>

            <div className="text-right text-xs text-[#8f877d] space-y-1 font-mono-code">
              <div>
                Duration {mins}m {secs.toString().padStart(2, '0')}s
              </div>
              <div>
                Survivors {progress.playersAlive}/{progress.totalPlayers}
              </div>
              <div>Sampaguita {progress.sampaguitaCollected.length}/3</div>
            </div>
          </div>

          {sacrificeName && ending.id === 'the_sacrifice' && (
            <p className="text-xs text-[#f59e0b]">
              {sacrificeName} remained behind the wrought-iron Balete gate.
            </p>
          )}

          <p className="text-sm md:text-base text-[#d6d0c4] leading-relaxed max-w-3xl">
            {ending.epilogue}
          </p>

          {/* v3.0 Match Replay Stats: MVP & Most Scared */}
          {(() => {
            const list = Object.values(progress.playerStats ?? {});
            if (list.length === 0) return null;
            const mvp = [...list].sort(
              (a, b) => b.revives * 3 + b.cluesFound - (a.revives * 3 + a.cluesFound)
            )[0];
            const scared = [...list].sort((a, b) => {
              const avgA = a.sanitySamples > 0 ? a.sanitySum / a.sanitySamples : 100;
              const avgB = b.sanitySamples > 0 ? b.sanitySum / b.sanitySamples : 100;
              return avgA - avgB;
            })[0];
            const scaredAvg =
              scared.sanitySamples > 0
                ? Math.round(scared.sanitySum / scared.sanitySamples)
                : 100;
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#24201c]">
                <div className="bg-[#171412] border border-[#2c251f] px-4 py-3">
                  <p className="text-[10px] tracking-[0.16em] text-[#f59e0b]">MVP SURVIVOR</p>
                  <p className="text-sm font-medium text-[#f5f0e6] mt-0.5">{mvp.name}</p>
                  <p className="text-[11px] text-[#8f877d] font-mono-code">
                    {mvp.revives} revives · {mvp.cluesFound} clues
                  </p>
                </div>
                <div className="bg-[#171412] border border-[#2c251f] px-4 py-3">
                  <p className="text-[10px] tracking-[0.16em] text-[#ef4444]">MOST SCARED</p>
                  <p className="text-sm font-medium text-[#f5f0e6] mt-0.5">{scared.name}</p>
                  <p className="text-[11px] text-[#8f877d] font-mono-code">
                    {scaredAvg}% avg sanity
                  </p>
                </div>
                <div className="bg-[#171412] border border-[#2c251f] px-4 py-3">
                  <p className="text-[10px] tracking-[0.16em] text-[#38bdf8]">RUN SEED</p>
                  <p className="text-sm font-mono-code text-[#f5f0e6] mt-0.5">
                    #{progress.runSeed}
                  </p>
                  <p className="text-[11px] text-[#8f877d]">
                    Shuffled relics &amp; offerings
                  </p>
                </div>
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#191614] hover:bg-[#24201c] border border-[#2c2723] text-[#e7e2d5] text-sm font-medium transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return to Title</span>
            </button>
          </div>
        </div>

        {/* Six Endings Checklist */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#a8a29e]">
            <h2 className="font-display text-sm tracking-[0.14em] text-[#e7e2d5]">
              Ending Tracker
            </h2>
            <span className="font-mono-code">
              {unlockedEndings.length} / 6 Endings Unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ENDINGS_CATALOG.map((item) => {
              const unlocked = unlockedEndings.includes(item.id);
              const isCurrent = item.id === endingId;
              return (
                <div
                  key={item.id}
                  className={`p-4 border transition-colors ${
                    isCurrent
                      ? 'bg-[#1a1312] border-[#991b1b]'
                      : unlocked
                        ? 'bg-[#121110] border-[#332c26]'
                        : 'bg-[#0b0a0a] border-[#1f1c19]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-medium text-[#f5f0e6]">
                      0{item.number}. {unlocked ? item.title : 'Remaining Ending'}
                    </h3>
                    <span
                      className={`text-[11px] ${
                        isCurrent
                          ? 'text-[#f59e0b]'
                          : unlocked
                            ? 'text-[#34d399]'
                            : 'text-[#665e56]'
                      }`}
                    >
                      {isCurrent ? 'Just Unlocked' : unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                  <p className="text-xs text-[#8f877d] mt-1.5 leading-relaxed">
                    {unlocked ? item.summary : `Hint: ${item.hint}`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
