import React, { useEffect, useState } from 'react';
import {
  CODEX_ENTRIES,
  getCodexStats,
  getEntryCountLabel,
  isEntryUnlocked,
  type CodexCategory,
  type CodexProgress,
} from '../game/codex';
import { CodexIllustration } from './CodexIllustration';

interface CodexModalProps {
  progress: CodexProgress;
  onClose: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{ id: CodexCategory; label: string }> = [
  { id: 'bosses', label: 'Bosses' },
  { id: 'enemies', label: 'Bestiary' },
  { id: 'items', label: 'Relics & Lore' },
];

export const CodexModal: React.FC<CodexModalProps> = ({ progress, onClose }) => {
  const [category, setCategory] = useState<CodexCategory>('bosses');
  const [selectedId, setSelectedId] = useState<string>('boss_vesper');

  const stats = getCodexStats(progress);
  const categoryEntries = CODEX_ENTRIES.filter((entry) => entry.category === category);
  const activeEntry =
    categoryEntries.find((entry) => entry.id === selectedId) ?? categoryEntries[0];
  const unlocked = activeEntry ? isEntryUnlocked(activeEntry, progress) : false;

  const handleSelectCategory = (nextCat: CodexCategory) => {
    setCategory(nextCat);
    const firstInCat = CODEX_ENTRIES.find((entry) => entry.category === nextCat);
    if (firstInCat) setSelectedId(firstInCat.id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#07090f]/86 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xs border border-[#c89e52]/60 bg-[#10131e] p-5 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#2b3145] pb-4">
          <div>
            <h2
              id="codex-modal-title"
              className="font-display text-xl font-semibold tracking-[0.16em] text-[#f3ede0] sm:text-2xl"
            >
              CODEX &amp; LORE
            </h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-[#a9a190]">
              <span>Chronicle of the Pale Bramble</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#d8b162]">
                {stats.unlockedCount} of {stats.totalCount} recorded
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#3a4158] bg-[#171b2b] px-3.5 py-2 text-xs font-medium text-[#d4ccb9] transition-colors hover:border-[#c89e52] hover:text-[#fbf6eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c96d]"
          >
            Close
          </button>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Codex categories"
          className="mt-4 flex flex-wrap gap-2 border-b border-[#242a3b] pb-3"
        >
          {CATEGORY_TABS.map((tab) => {
            const counts = stats.byCategory[tab.id];
            const isActive = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectCategory(tab.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-xs border px-4 py-2 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c96d] ${
                  isActive
                    ? 'border-[#e5bd6f]/80 bg-[#a83232] text-[#fbf6eb]'
                    : 'border-[#2f364b] bg-[#171b2a] text-[#b4ac9b] hover:border-[#c89e52]/55 hover:text-[#ece6d8]'
                }`}
              >
                {tab.label}{' '}
                <span className={`ml-1.5 font-mono-num ${isActive ? 'text-[#f7e3b2]' : 'text-[#8e95ac]'}`}>
                  {counts.unlocked}/{counts.total}
                </span>
              </button>
            );
          })}
        </div>

        {/* Split-Pane Manuscript Layout */}
        <div className="mt-4 grid min-h-0 flex-1 gap-5 overflow-hidden md:grid-cols-[248px_1fr]">
          {/* Entry Index Rail */}
          <nav
            aria-label={`${category} entries`}
            className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-1"
          >
            {categoryEntries.map((entry) => {
              const entryUnlocked = isEntryUnlocked(entry, progress);
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className={`cursor-pointer w-full rounded-xs border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#f2c96d] ${
                    isSelected
                      ? 'border-[#c89e52]/80 bg-[#1a1e2f] text-[#f3ede0]'
                      : 'border-[#252b3d] bg-[#131724] text-[#bfb8a8] hover:border-[#414a66] hover:text-[#ece6d8]'
                  }`}
                >
                  <div className="truncate text-sm font-medium leading-snug">
                    {entryUnlocked ? entry.name : 'Undiscovered Entry'}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#8d94aa]">
                    <span className="truncate">{entry.zone}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`shrink-0 font-mono-num ${entryUnlocked ? 'text-[#d8b162]' : 'text-[#6c7388]'}`}>
                      {getEntryCountLabel(entry, progress)}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Dossier Detail Pane */}
          {activeEntry && (
            <section
              aria-live="polite"
              className="flex min-h-0 flex-col overflow-y-auto rounded-xs border border-[#2a3044] bg-[#0c0f18] p-5 sm:p-6"
            >
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                <div className="shrink-0 rounded-xs border border-[#2c3348] bg-[#111522] p-2">
                  <CodexIllustration
                    entryId={activeEntry.id}
                    unlocked={unlocked}
                    className="h-32 w-32 sm:h-36 sm:w-36"
                  />
                </div>

                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#c89e52]">
                    {unlocked ? activeEntry.subtitle : 'Veiled Chronicle'}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold tracking-wide text-[#f3ede0]">
                    {unlocked ? activeEntry.name : 'Undiscovered'}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#9c9688] sm:justify-start">
                    <span>{activeEntry.zone}</span>
                    <span aria-hidden="true">·</span>
                    <span className={unlocked ? 'font-mono-num text-[#f2c96d]' : 'text-[#788097]'}>
                      {getEntryCountLabel(activeEntry, progress)}
                    </span>
                    {unlocked && typeof activeEntry.maxHp === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-[#d4ccb9]">
                          Vitality {activeEntry.maxHp}
                        </span>
                      </>
                    )}
                  </div>

                  {unlocked ? (
                    <blockquote className="mt-4 border-t border-[#252b3c] pt-3 text-sm italic leading-relaxed text-[#e8d5a8]">
                      {activeEntry.quote}
                    </blockquote>
                  ) : (
                    <p className="mt-4 border-t border-[#252b3c] pt-3 text-sm leading-relaxed text-[#9ca3b8]">
                      {activeEntry.hint}
                    </p>
                  )}
                </div>
              </div>

              {unlocked ? (
                <div className="mt-5 space-y-4 border-t border-[#252b3c] pt-4 text-sm leading-relaxed text-[#d9d2c3]">
                  <p>{activeEntry.description}</p>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c89e52]">
                      {activeEntry.category === 'items' ? 'Provenance Note' : 'Field Observation'}
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#b9b2a1]">
                      {activeEntry.fieldNote}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-5 border-t border-[#252b3c] pt-4 text-xs leading-relaxed text-[#7e859c]">
                  {activeEntry.category === 'bosses'
                    ? 'Vanquish this warden inside the Gilded Bell-Sanctum to transcribe their chronicle.'
                    : activeEntry.category === 'enemies'
                      ? 'Defeat at least one specimen in the caverns to record its entry in the bestiary.'
                      : 'Locate and gather this relic within the caverns to reveal its inscription and history.'}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
