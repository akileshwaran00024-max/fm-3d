import { useState } from 'react';
import { BookOpen, CheckCircle2, HelpCircle, RotateCcw, X, XCircle } from 'lucide-react';
import { FORMULA_SHEET, QUIZ_QUESTIONS } from '../simulation/physics';

interface FormulaQuizModalProps {
  open: boolean;
  onClose: () => void;
}

export function FormulaQuizModal({ open, onClose }: FormulaQuizModalProps) {
  const [tab, setTab] = useState<'formulas' | 'quiz'>('formulas');
  const [answers, setAnswers] = useState<Record<number, number>>({});

  if (!open) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = QUIZ_QUESTIONS.filter((q) => answers[q.id] === q.correctIndex).length;

  const handleSelect = (qId: number, idx: number) => {
    if (answers[qId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qId]: idx }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Exam Revision: Formula Sheet and Quick Quiz"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[86vh] rounded-xl bg-[#0f172a] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-semibold text-slate-100">
              Exam Revision Guide
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-md bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => setTab('formulas')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'formulas'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Formula Sheet
              </button>
              <button
                type="button"
                onClick={() => setTab('quiz')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'quiz'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Quick Quiz ({correctCount}/{QUIZ_QUESTIONS.length})
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto lab-scroll p-5 space-y-6">
          {tab === 'formulas' ? (
            FORMULA_SHEET.map((section) => (
              <section key={section.module} className="space-y-3">
                <h3 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider border-b border-slate-800 pb-1.5">
                  {section.moduleTitle}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {section.items.map((item) => (
                    <div
                      key={item.name}
                      className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800"
                    >
                      <div className="text-xs font-semibold text-slate-200">
                        {item.name}
                      </div>
                      <div className="mt-1.5 math-expr text-[15px] text-amber-300">
                        {item.equation}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="text-xs text-slate-300">
                  Progress:{' '}
                  <span className="font-mono font-semibold text-slate-100 tabular-nums">
                    {answeredCount} / {QUIZ_QUESTIONS.length}
                  </span>{' '}
                  answered · Score:{' '}
                  <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                    {correctCount} / {QUIZ_QUESTIONS.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAnswers({})}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Quiz
                </button>
              </div>

              {QUIZ_QUESTIONS.map((q, qIdx) => {
                const picked = answers[q.id];
                const isAnswered = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-lg bg-slate-900/80 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-medium text-cyan-400">
                          Question {qIdx + 1} · {q.module}
                        </span>
                        <h4 className="text-sm font-medium text-slate-100 mt-1">
                          {q.question}
                        </h4>
                      </div>
                      {isAnswered && (
                        isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                        )
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, idx) => {
                        let style =
                          'bg-slate-950 border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-slate-100';
                        if (isAnswered) {
                          if (idx === q.correctIndex) {
                            style =
                              'bg-emerald-500/15 border-emerald-500/50 text-emerald-200';
                          } else if (idx === picked) {
                            style =
                              'bg-rose-500/15 border-rose-500/50 text-rose-200';
                          } else {
                            style = 'bg-slate-950/60 border-slate-800/60 text-slate-500';
                          }
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleSelect(q.id, idx)}
                            disabled={isAnswered}
                            className={`text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                              isAnswered ? 'cursor-default' : 'cursor-pointer'
                            } ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <p className="text-xs text-slate-300 bg-slate-950/70 border border-slate-800 rounded-md px-3 py-2 leading-relaxed">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
