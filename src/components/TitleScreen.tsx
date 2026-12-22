import React from 'react';
import titleBgUrl from '../assets/images/title_bg_1796496365348.jpg';

interface TitleScreenProps {
  onStart: () => void;
  onOpenSaveSlots: () => void;
  onOpenCharms: () => void;
  onOpenTrials: () => void;
  onOpenPantheon: () => void;
  onOpenCodex: () => void;
  onOpenConfig: () => void;
  bestScore: number;
}

const TITLE_MOTES = [
  { left: '14%', top: '26%', size: 3, delay: '0s', dur: '7.5s' },
  { left: '28%', top: '62%', size: 2.5, delay: '-2.1s', dur: '9s' },
  { left: '46%', top: '34%', size: 3, delay: '-4.2s', dur: '8.2s' },
  { left: '61%', top: '71%', size: 2, delay: '-1.5s', dur: '6.8s' },
  { left: '72%', top: '22%', size: 3.5, delay: '-3.4s', dur: '8.8s' },
  { left: '84%', top: '48%', size: 2.5, delay: '-5.1s', dur: '7.2s' },
  { left: '53%', top: '82%', size: 2, delay: '-2.7s', dur: '9.4s' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onOpenSaveSlots,
  onOpenCharms,
  onOpenTrials,
  onOpenPantheon,
  onOpenCodex,
  onOpenConfig,
  bestScore,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#080a10]">
      {/* Illustrated Key-Art Backdrop */}
      <img
        src={titleBgUrl}
        alt="Thornweaver cathedral key art"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
      />

      {/* Measured contrast scrim preserving the calm left 40% negative space */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(95deg, rgba(9,11,18,0.94) 0%, rgba(10,12,19,0.76) 38%, rgba(10,12,19,0.20) 72%, rgba(10,12,19,0.38) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-28"
        style={{
          background:
            'linear-gradient(to top, rgba(9,11,18,0.94) 0%, rgba(10,12,19,0) 100%)',
        }}
      />

      {/* Subtle Floating Cathedral Spores (compositor-only opacity & transform) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {TITLE_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#f5e1a4]/75 animate-pulse"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDuration: m.dur,
              animationDelay: m.delay,
            }}
          />
        ))}
      </div>

      {/* Left-third Title Emblem & Primary Start CTA */}
      <div className="relative z-10 flex flex-1 items-center px-8 sm:px-14 lg:px-20">
        <div className="max-w-2xl">
          {/* Bespoke inline SVG Title Lockup */}
          <svg
            viewBox="0 0 420 156"
            className="w-full max-w-[410px] overflow-visible drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
            aria-label="Thornweaver"
            role="img"
          >
            {/* Crossed Needle-Rapier & Choir Bell Crest */}
            <g transform="translate(38, 34)">
              <line
                x1="-22"
                y1="14"
                x2="26"
                y2="-18"
                stroke="#ece6d8"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <polygon points="22,-20 32,-22 25,-12" fill="#ece6d8" />
              <line
                x1="-14"
                y1="18"
                x2="-8"
                y2="2"
                stroke="#c89e52"
                strokeWidth="2.2"
              />
              <path
                d="M-6,-14 C-6,-22 6,-22 6,-14 L12,6 L-12,6 Z"
                fill="#b83b3b"
                stroke="#ece6d8"
                strokeWidth="1.5"
              />
              <circle cx="0" cy="9" r="3" fill="#f2c96d" />
            </g>

            {/* Ornamental Silk Thread Rule & Diamond Finial */}
            <path
              d="M82 34 L360 34"
              stroke="#c89e52"
              strokeOpacity="0.6"
              strokeWidth="1.2"
            />
            <polygon points="82,30 86,34 82,38 78,34" fill="#f2c96d" />
            <polygon points="360,31 364,34 360,37 356,34" fill="#c89e52" opacity="0.7" />

            {/* Display Title */}
            <text
              x="2"
              y="98"
              fill="#f3ede0"
              fontFamily="Cinzel, Georgia, serif"
              fontWeight="700"
              fontSize="45"
              letterSpacing="5"
              stroke="#080a10"
              strokeWidth="4.5"
              paintOrder="stroke fill"
            >
              THORNWEAVER
            </text>

            {/* Subtle Subtitle Line */}
            <text
              x="4"
              y="128"
              fill="#d4aa5a"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              fontSize="13"
              letterSpacing="3.8"
            >
              CHOIR OF THE PALE BRAMBLE
            </text>
          </svg>

          {/* Primary & Secondary Actions (responsive 2-row wrap layout) */}
          <div className="mt-8 flex flex-col items-start gap-3">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#e5bd6f]/85 bg-[#a83232] px-6 py-3.5 text-sm font-semibold tracking-wider text-[#fbf6eb] ring-1 ring-inset ring-[#f7dca0]/30 shadow-[0_8px_28px_rgba(168,50,50,0.45)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#bd3d3d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c96d]"
              >
                Enter the Loom
              </button>

              <button
                type="button"
                onClick={onOpenSaveSlots}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/75 bg-[#1b2032] px-5 py-3.5 text-sm font-semibold text-[#f2c96d] ring-1 ring-inset ring-[#f2c96d]/20 transition-colors duration-150 hover:border-[#f2c96d] hover:bg-[#232b45]"
              >
                Save Slots (.json)
              </button>

              <button
                type="button"
                onClick={onOpenTrials}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/65 bg-[#1a1622]/90 px-5 py-3.5 text-sm font-medium text-[#f2c96d] ring-1 ring-inset ring-[#f2c96d]/18 transition-colors duration-150 hover:border-[#f2c96d] hover:text-[#fff3cf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c96d]"
              >
                Sanctum Trials
              </button>

              <button
                type="button"
                onClick={onOpenPantheon}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/55 bg-[#20192b]/90 px-5 py-3.5 text-sm font-medium text-[#e9d5ff] ring-1 ring-inset ring-[#c4b5fd]/15 transition-colors duration-150 hover:border-[#f2c96d] hover:text-[#fff3cf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c96d]"
              >
                Pantheon
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenCharms}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/40 bg-[#121521]/90 px-4 py-2.5 text-xs font-medium tracking-wide text-[#ece6d8] transition-colors duration-150 hover:border-[#e0b86c]/80 hover:text-[#fbf6eb]"
              >
                Loadout &amp; Charms
              </button>

              <button
                type="button"
                onClick={onOpenCodex}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/40 bg-[#121521]/90 px-4 py-2.5 text-xs font-medium tracking-wide text-[#ece6d8] transition-colors duration-150 hover:border-[#e0b86c]/80 hover:text-[#fbf6eb]"
              >
                Codex &amp; Lore
              </button>

              <button
                type="button"
                onClick={onOpenConfig}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xs border border-[#c89e52]/30 bg-[#121521]/90 px-4 py-2.5 text-xs font-medium tracking-wide text-[#d6cec0] transition-colors duration-150 hover:border-[#e0b86c]/75 hover:text-[#fbf6eb]"
              >
                Wake Word &amp; Godot 4
              </button>
            </div>
          </div>

          {bestScore > 0 && (
            <p className="mt-5 font-mono-num text-xs tracking-wider text-[#b5ae9d]">
              Best Spire Score: <span className="text-[#f2c96d]">{bestScore}</span>
            </p>
          )}
        </div>
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="relative z-10 px-8 pb-5 sm:px-14 lg:px-20">
        <p className="text-xs tracking-wide text-[#bdb5a4]">
          WASD Move · Space Jump · Shift Dash · L-Click Slash · S+Click Pogo · R-Click Harpoon · G Lance · S+G Dive · F Tool · 1/2 Swap · E Bind · Q Wake · U Loadout
        </p>
      </div>
    </div>
  );
};
