import React, { useState } from 'react';
import { BookOpen, Play, CheckCircle2, XCircle, Wrench, Lock } from 'lucide-react';
import { LEARNING_CHALLENGES, LEARNING_LESSONS, LearningLesson } from '../data/learningData';
import { LearningChallenge, ModuleId } from '../types/electronics';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { FeatureGateBanner } from './FeatureGateBanner';

interface LearningCentreProps {
  onStartChallenge: (challenge: LearningChallenge) => void;
  onGoToRepairLab: () => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

export const LearningCentre: React.FC<LearningCentreProps> = ({
  onStartChallenge,
  onGoToRepairLab,
  onOpenMarketplace,
}) => {
  const { checkFeature } = useEntitlements();
  const advancedChallengeAccess = checkFeature('pro.advanced_challenges');
  const canRunAdvanced = advancedChallengeAccess.access === 'full';

  const [levelFilter, setLevelFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [selectedLesson, setSelectedLesson] = useState<LearningLesson>(LEARNING_LESSONS[0]);
  const [quizAnswer, setQuizAnswer] = useState<Record<string, number>>({});
  const [lockedChallengeHint, setLockedChallengeHint] = useState<string | null>(null);

  const isChallengeLocked = (ch: LearningChallenge) =>
    ch.level !== 'Beginner' && !canRunAdvanced;

  const handleLaunchChallenge = (ch: LearningChallenge) => {
    if (isChallengeLocked(ch)) {
      setLockedChallengeHint(
        `"${ch.title}" (${ch.level}) is part of Engineering Pro. All Beginner lessons and challenges remain free.`
      );
      return;
    }
    setLockedChallengeHint(null);
    onStartChallenge(ch);
  };

  const visibleLessons = LEARNING_LESSONS.filter(
    (l) => levelFilter === 'All' || l.level === levelFilter
  );

  const chosenOption = quizAnswer[selectedLesson.id];
  const answered = chosenOption !== undefined;
  const isCorrect = answered && chosenOption === selectedLesson.quiz.correctIndex;

  const linkedChallenge = selectedLesson.linkedChallengeId
    ? LEARNING_CHALLENGES.find((c) => c.id === selectedLesson.linkedChallengeId)
    : null;

  return (
    <div className="flex flex-1 min-h-0 bg-[#0B0C0E] overflow-hidden">
      {/* Left Track Navigation */}
      <aside className="w-80 shrink-0 bg-[#121419] border-r border-[#262B35] flex flex-col min-h-0">
        <div className="p-4 border-b border-[#262B35] space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <BookOpen className="w-4 h-4 text-[#FACC15]" />
            Learning Centre
          </div>
          <div className="grid grid-cols-4 gap-1 text-[11px]">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`py-1.5 border text-center cursor-pointer ${
                  levelFilter === lvl
                    ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                    : 'bg-[#161920] text-[#CBD5E1] border-[#262B35] hover:border-[#4B5568]'
                }`}
              >
                {lvl === 'Intermediate' ? 'Interm.' : lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[#94A3B8] px-1">Structured Lessons</div>
            {visibleLessons.map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => setSelectedLesson(lesson)}
                className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                  selectedLesson.id === lesson.id
                    ? 'border-[#FACC15] bg-[#1B1F29]'
                    : 'border-[#232833] bg-[#15181F] hover:border-[#3A4356]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8]">
                  <span className="text-[#FACC15]">{lesson.level}</span>
                  <span>{lesson.duration}</span>
                </div>
                <div className="text-xs font-semibold text-white mt-1 leading-snug">
                  {lesson.title}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-[#262B35]">
            <div className="text-[11px] font-semibold text-[#94A3B8] px-1">
              Hands-On Circuit Challenges
            </div>
            {LEARNING_CHALLENGES.map((ch) => {
              const locked = isChallengeLocked(ch);
              return (
                <div
                  key={ch.id}
                  className="p-3 border border-[#232833] bg-[#15181F] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#FACC15]">{ch.level}</span>
                    <span className="text-[#64748B]">
                      {locked ? 'Engineering Pro' : 'Free · Hints opt-in'}
                    </span>
                  </div>
                  <div className="font-semibold text-white">{ch.title}</div>
                  <p className="text-[11px] text-[#94A3B8] leading-relaxed">{ch.objective}</p>
                  <button
                    onClick={() => handleLaunchChallenge(ch)}
                    className={`w-full flex items-center justify-center gap-1.5 py-1.5 font-semibold text-[11px] cursor-pointer ${
                      locked
                        ? 'border border-[#323948] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15]'
                        : 'bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E]'
                    }`}
                  >
                    {locked ? (
                      <>
                        <Lock className="w-3 h-3" />
                        Unlock Challenge (Pro)
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        Launch in Circuit Builder
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Lesson Reader & Quiz */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {lockedChallengeHint && !canRunAdvanced && (
            <FeatureGateBanner
              resolution={advancedChallengeAccess}
              onOpenMarketplace={onOpenMarketplace}
              customMessage={lockedChallengeHint}
            />
          )}
          <div className="pb-4 border-b border-[#262B35]">
            <div className="text-xs font-mono text-[#FACC15]">
              {selectedLesson.level} Track · {selectedLesson.duration}
            </div>
            <h1 className="text-2xl font-semibold text-white mt-1">{selectedLesson.title}</h1>
            <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed">{selectedLesson.summary}</p>
          </div>

          {selectedLesson.formula && (
            <div className="p-4 bg-[#12151C] border border-[#2C3340] font-mono text-sm text-[#FACC15] text-center">
              {selectedLesson.formula}
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-[#94A3B8]">Key Engineering Principles</h2>
            <div className="space-y-2.5">
              {selectedLesson.keyTakeaways.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-[#121419] border border-[#262B35] flex gap-3 text-sm text-[#E2E8F0] leading-relaxed"
                >
                  <span className="font-mono text-[#FACC15] shrink-0">0{idx + 1}.</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Knowledge Check Quiz */}
          <div className="p-5 bg-[#121419] border border-[#2C3340] space-y-4">
            <div className="text-xs font-semibold text-[#FACC15]">Knowledge Check</div>
            <p className="text-sm font-medium text-white">{selectedLesson.quiz.question}</p>
            <div className="space-y-2">
              {selectedLesson.quiz.options.map((opt, idx) => {
                const picked = chosenOption === idx;
                const right = idx === selectedLesson.quiz.correctIndex;
                return (
                  <button
                    key={idx}
                    onClick={() =>
                      setQuizAnswer((prev) => ({ ...prev, [selectedLesson.id]: idx }))
                    }
                    className={`w-full text-left px-4 py-2.5 text-xs border transition-colors cursor-pointer flex items-center justify-between ${
                      answered && right
                        ? 'border-emerald-500 bg-emerald-950/25 text-white'
                        : answered && picked && !right
                        ? 'border-rose-500 bg-rose-950/25 text-rose-200'
                        : 'border-[#2B3240] bg-[#161920] text-[#CBD5E1] hover:border-[#FACC15]'
                    }`}
                  >
                    <span>{opt}</span>
                    {answered && right && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    {answered && picked && !right && <XCircle className="w-4 h-4 text-rose-400" />}
                  </button>
                );
              })}
            </div>
            {answered && (
              <div
                className={`p-3 text-xs border ${
                  isCorrect
                    ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                }`}
              >
                {selectedLesson.quiz.explanation}
              </div>
            )}
          </div>

          {/* Practical Action Footer */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {linkedChallenge && (
              <button
                onClick={() => handleLaunchChallenge(linkedChallenge)}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
              >
                {isChallengeLocked(linkedChallenge) ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                Practice Now: {linkedChallenge.title}
              </button>
            )}
            <button
              onClick={onGoToRepairLab}
              className="flex items-center gap-2 px-4 py-2.5 border border-[#384152] text-xs text-[#E2E8F0] hover:border-[#FACC15] cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Open Virtual Repair Laboratory
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
