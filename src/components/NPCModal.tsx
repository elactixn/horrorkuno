import { useEffect, useState } from 'react';
import { Check, MessageSquare, X } from 'lucide-react';
import type { NpcId } from '../game/types';
import { NPC_DEFINITIONS } from '../game/DialogueData';

interface NPCModalProps {
  npcId: NpcId;
  askedQuestionIds: string[];
  onAskQuestion: (npcId: NpcId, questionId: string, questionText: string, responseText: string) => void;
  onClose: () => void;
}

export function NPCModal({
  npcId,
  askedQuestionIds,
  onAskQuestion,
  onClose,
}: NPCModalProps) {
  const npc = NPC_DEFINITIONS[npcId];
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);

  useEffect(() => {
    setActiveQuestionId(null);
  }, [npcId]);

  const activeQuestion = activeQuestionId
    ? npc.questions.find((q) => q.id === activeQuestionId) ?? null
    : null;

  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 pb-8 bg-[#050506]/65 pointer-events-auto">
      <div className="w-full max-w-xl bg-[#110f0d]/96 border border-[#3a3026] shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#2a231c] pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] tracking-[0.18em] uppercase text-[#d97706]">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{npc.location}</span>
            </div>
            <h2 className="font-display text-xl tracking-[0.12em] text-[#f5f0e6]">
              {npc.name}
            </h2>
            <p className="text-xs text-[#9c9287]">{npc.role}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#a8a29e] hover:text-white transition-colors cursor-pointer"
            aria-label="Close conversation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 bg-[#0a0908]/90 border border-[#241e19] p-4 min-h-[108px]">
          {activeQuestion ? (
            <>
              <p className="text-[11px] font-mono-code text-[#d97706]">
                &ldquo;{activeQuestion.question}&rdquo;
              </p>
              {activeQuestion.tagalog && (
                <p className="text-xs italic text-[#b5aa9c]">
                  {activeQuestion.tagalog}
                </p>
              )}
              <p className="text-sm leading-relaxed text-[#f1ece2]">
                {activeQuestion.response}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs italic text-[#b5aa9c]">{npc.greetingTagalog}</p>
              <p className="text-sm leading-relaxed text-[#e7e2d5]">{npc.greeting}</p>
            </>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#8f877d]">
            Ask a question
          </p>
          <div className="space-y-1.5">
            {npc.questions.map((opt) => {
              const asked = askedQuestionIds.includes(opt.id);
              const selected = activeQuestionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setActiveQuestionId(opt.id);
                    onAskQuestion(npcId, opt.id, opt.question, opt.response);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 border text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    selected
                      ? 'bg-[#1c1610] border-[#d97706] text-[#f5f0e6]'
                      : asked
                        ? 'bg-[#0b0a09] border-[#24201c] text-[#8c8378] hover:border-[#4a3f34] hover:text-[#d6d0c4]'
                        : 'bg-[#0e0c0a] border-[#302820] text-[#e7e2d5] hover:border-[#d97706]/80 hover:bg-[#171310]'
                  }`}
                >
                  <span>{opt.question}</span>
                  {asked && <Check className="w-3.5 h-3.5 shrink-0 text-[#6e6760]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[#241e19]">
          <span className="text-[10px] text-[#78716c]">
            Answers are heard by all nearby teammates
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs border border-[#3a3026] text-[#e7e2d5] hover:border-[#d97706] transition-colors cursor-pointer"
          >
            Leave [Esc]
          </button>
        </div>
      </div>
    </div>
  );
}
