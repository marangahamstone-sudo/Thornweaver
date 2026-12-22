import React from 'react';

interface CodexIllustrationProps {
  entryId: string;
  unlocked: boolean;
  className?: string;
}

export const CodexIllustration: React.FC<CodexIllustrationProps> = ({
  entryId,
  unlocked,
  className = 'h-44 w-44',
}) => {
  const stroke = unlocked ? '#080a10' : '#080a10';

  if (!unlocked) {
    return (
      <svg
        viewBox="0 0 160 160"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="veiled-bg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1d2236" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0b0d14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="80" cy="80" r="68" fill="url(#veiled-bg)" />
        <circle
          cx="80"
          cy="80"
          r="56"
          fill="none"
          stroke="#c89e52"
          strokeOpacity="0.22"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        <path
          d="M80 34 C94 54 102 68 102 84 C102 100 92 114 80 124 C68 114 58 100 58 84 C58 68 66 54 80 34 Z"
          fill="#151926"
          stroke="#353d56"
          strokeWidth="2"
        />
        <path
          d="M80 56 L92 80 L80 104 L68 80 Z"
          fill="#0c0f18"
          stroke="#c89e52"
          strokeOpacity="0.3"
          strokeWidth="1.4"
        />
        <text
          x="80"
          y="87"
          textAnchor="middle"
          fill="#6e7691"
          fontFamily="Cinzel, Georgia, serif"
          fontSize="22"
          fontWeight="600"
        >
          ?
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 160 160"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`codex-glow-${entryId}`} cx="50%" cy="48%" r="52%">
          <stop
            offset="0%"
            stopColor={
              entryId === 'boss_scarlet_cantor' || entryId === 'boss_lady_hornet'
                ? '#e04f4a'
                : entryId === 'boss_vesper' || entryId.startsWith('relic_')
                  ? '#f2c96d'
                  : '#9fb4e8'
            }
            stopOpacity="0.28"
          />
          <stop offset="60%" stopColor="#1b2033" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#0b0d14" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Halo medallion */}
      <circle cx="80" cy="80" r="70" fill={`url(#codex-glow-${entryId})`} />
      <circle
        cx="80"
        cy="80"
        r="58"
        fill="none"
        stroke="#c89e52"
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />
      <polygon points="80,18 84,22 80,26 76,22" fill="#f2c96d" opacity="0.7" />
      <polygon points="80,134 84,138 80,142 76,138" fill="#f2c96d" opacity="0.7" />

      {entryId === 'boss_vesper' && (
        <g>
          {/* Gilded cloak & stoles */}
          <path
            d="M44 128 C48 86 58 64 80 62 C102 64 112 86 116 128 Z"
            fill="#6e2329"
            stroke={stroke}
            strokeWidth="2.6"
          />
          <path d="M62 66 L58 126" stroke="#c89e52" strokeWidth="4.5" />
          <path d="M98 66 L102 126" stroke="#c89e52" strokeWidth="4.5" />
          <path d="M62 66 L58 126" stroke="#f2c96d" strokeWidth="1.2" opacity="0.8" />
          <path d="M98 66 L102 126" stroke="#f2c96d" strokeWidth="1.2" opacity="0.8" />
          {/* Censer-mace */}
          <line x1="112" y1="54" x2="128" y2="112" stroke="#c89e52" strokeWidth="4" strokeLinecap="round" />
          <circle cx="109" cy="48" r="11" fill="#c89e52" stroke={stroke} strokeWidth="2.4" />
          <circle cx="109" cy="48" r="5" fill="#f7dca0" />
          {/* Bell-mitre helm */}
          <path
            d="M54 64 L62 32 C66 20 94 20 98 32 L106 64 Z"
            fill="#d4a64c"
            stroke={stroke}
            strokeWidth="2.8"
          />
          <path d="M59 52 Q80 57 101 52" stroke="#080a10" strokeWidth="2.2" fill="none" />
          <path d="M66 35 L72 24 L80 38 L88 24 L94 35" stroke="#fce9b0" strokeWidth="1.8" fill="none" />
          {/* Hollow eyes beneath brim */}
          <ellipse cx="70" cy="60" rx="4.2" ry="3.2" fill="#0c0e17" />
          <ellipse cx="90" cy="60" rx="4.2" ry="3.2" fill="#0c0e17" />
          <circle cx="70" cy="60" r="1.6" fill="#f7dca0" />
          <circle cx="90" cy="60" r="1.6" fill="#f7dca0" />
        </g>
      )}

      {entryId === 'boss_scarlet_cantor' && (
        <g>
          {/* Flame halo wisps */}
          <circle cx="42" cy="54" r="5" fill="#ff6b52" opacity="0.85" />
          <circle cx="118" cy="56" r="5" fill="#ff6b52" opacity="0.85" />
          <circle cx="42" cy="54" r="2.2" fill="#fff2c2" />
          <circle cx="118" cy="56" r="2.2" fill="#fff2c2" />
          {/* Tattered crimson mantle */}
          <path
            d="M52 68 L108 68 L124 128 L98 118 L80 130 L62 118 L36 128 Z"
            fill="#8c1d26"
            stroke={stroke}
            strokeWidth="2.6"
          />
          <path d="M52 68 L42 46 L68 62 L92 62 L118 46 L108 68 Z" fill="#1e0b12" stroke="#e05a54" strokeWidth="1.6" />
          {/* Lit golden candle-wick spear */}
          <line x1="112" y1="112" x2="124" y2="38" stroke="#e5a365" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="125" cy="34" r="7" fill="#ff6b52" />
          <circle cx="125" cy="34" r="3" fill="#fff5cc" />
          {/* Horned porcelain mask */}
          <path
            d="M64 68 C58 46 54 34 52 22 C66 36 74 44 80 48 C86 44 94 36 108 22 C106 34 102 46 96 68 Z"
            fill="#f2ece2"
            stroke={stroke}
            strokeWidth="2.4"
          />
          {/* Glowing scarlet eyes */}
          <ellipse cx="72" cy="58" rx="3.4" ry="5" fill="#e03e42" />
          <ellipse cx="88" cy="58" rx="3.4" ry="5" fill="#e03e42" />
        </g>
      )}

      {entryId === 'boss_lady_hornet' && (
        <g>
          {/* Silk web arcs */}
          <circle cx="80" cy="80" r="46" fill="none" stroke="#f5eee0" strokeOpacity="0.28" strokeDasharray="6 5" strokeWidth="1.4" />
          {/* Tapered spire needle across back */}
          <line x1="36" y1="118" x2="128" y2="34" stroke="#edf2fa" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="34" cy="120" r="4.5" fill="none" stroke="#c89e52" strokeWidth="2.2" />
          {/* Sweeping crimson cloak */}
          <path d="M64 68 L96 68 L112 128 L90 116 L80 128 L70 116 L48 128 Z" fill="#a8232d" stroke={stroke} strokeWidth="2.5" />
          {/* Slender ivory horned spire-mask */}
          <path
            d="M66 68 C61 48 62 32 68 18 C75 34 78 44 80 48 C82 44 85 34 92 18 C98 32 99 48 94 68 Z"
            fill="#f4eee2"
            stroke={stroke}
            strokeWidth="2.4"
          />
          <ellipse cx="73" cy="58" rx="2.8" ry="5.5" fill="#0d0b14" />
          <ellipse cx="87" cy="58" rx="2.8" ry="5.5" fill="#0d0b14" />
        </g>
      )}

      {entryId === 'enemy_skitterer' && (
        <g>
          {/* Legs */}
          <path d="M46 98 L32 118 M60 100 L52 120 M96 100 L104 120 M112 96 L126 116" stroke="#c9c2b2" strokeWidth="3.5" strokeLinecap="round" />
          {/* Dorsal pale spines */}
          <path d="M54 74 L48 44 L66 66 Z" fill="#ece6d8" stroke={stroke} strokeWidth="2.2" />
          <path d="M68 68 L74 34 L86 64 Z" fill="#f4efe2" stroke={stroke} strokeWidth="2.2" />
          <path d="M84 68 L98 42 L100 72 Z" fill="#ece6d8" stroke={stroke} strokeWidth="2.2" />
          {/* Carapace body */}
          <ellipse cx="80" cy="86" rx="40" ry="22" fill="#23283d" stroke={stroke} strokeWidth="3" />
          <path d="M50 86 Q80 68 110 86" stroke="#5b668c" strokeWidth="1.8" fill="none" />
          {/* Face mask & crimson eye */}
          <path d="M36 86 C36 72 52 68 60 80 L58 98 C44 102 36 96 36 86 Z" fill="#e6dfd0" stroke={stroke} strokeWidth="2.4" />
          <circle cx="48" cy="83" r="4" fill="#b83b3b" stroke={stroke} strokeWidth="1.4" />
          {/* Ivory mandible */}
          <path d="M38 92 L24 104 L44 98 Z" fill="#ece6d8" stroke={stroke} strokeWidth="1.8" />
        </g>
      )}

      {entryId === 'enemy_bell_moth' && (
        <g>
          {/* Veined translucent moth wings */}
          <path
            d="M78 72 C46 42 22 50 28 84 C34 106 60 100 76 86 Z"
            fill="#8ea4d6"
            fillOpacity="0.62"
            stroke="#ece6d8"
            strokeWidth="2"
          />
          <path
            d="M82 72 C114 42 138 50 132 84 C126 106 100 100 84 86 Z"
            fill="#8ea4d6"
            fillOpacity="0.62"
            stroke="#ece6d8"
            strokeWidth="2"
          />
          <path d="M74 78 Q48 64 34 78 M86 78 Q112 64 126 78" stroke="#dbe5ff" strokeWidth="1.2" opacity="0.6" fill="none" />
          {/* Antennae */}
          <path d="M74 52 Q62 32 50 38 M86 52 Q98 32 110 38" stroke="#f2c96d" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Bell-shaped thorax */}
          <path
            d="M68 58 C68 48 92 48 92 58 L98 98 L62 98 Z"
            fill="#c89e52"
            stroke={stroke}
            strokeWidth="2.8"
          />
          <path d="M64 82 Q80 87 96 82" stroke="#f7dca0" strokeWidth="1.6" fill="none" />
          <circle cx="80" cy="103" r="6" fill="#f7dca0" stroke={stroke} strokeWidth="2" />
          <circle cx="74" cy="64" r="2.6" fill="#0d1019" />
          <circle cx="86" cy="64" r="2.6" fill="#0d1019" />
        </g>
      )}

      {entryId === 'enemy_spindle_charger' && (
        <g>
          {/* Broad tabard cloak */}
          <path
            d="M52 122 L62 66 L98 66 L110 122 Z"
            fill="#8f2d32"
            stroke={stroke}
            strokeWidth="2.8"
          />
          <path d="M80 66 L80 120" stroke="#c89e52" strokeWidth="5" />
          <path d="M68 84 L92 84" stroke="#c89e52" strokeWidth="3" />
          {/* Spindle lance */}
          <polygon points="18,92 126,86 126,98" fill="#d9d1c0" stroke={stroke} strokeWidth="2.4" />
          <circle cx="114" cy="92" r="6" fill="#c89e52" stroke={stroke} strokeWidth="2" />
          {/* Spire horn helmet */}
          <path
            d="M64 68 L70 34 C72 22 88 22 90 34 L96 68 Z"
            fill="#ece6d8"
            stroke={stroke}
            strokeWidth="2.8"
          />
          <rect x="68" y="48" width="24" height="7" rx="2" fill="#171b29" stroke="#c89e52" strokeWidth="1.5" />
          <line x1="74" y1="48" x2="74" y2="55" stroke="#c89e52" strokeWidth="1.2" />
          <line x1="80" y1="48" x2="80" y2="55" stroke="#c89e52" strokeWidth="1.2" />
          <line x1="86" y1="48" x2="86" y2="55" stroke="#c89e52" strokeWidth="1.2" />
        </g>
      )}

      {entryId === 'enemy_weaver_pod' && (
        <g>
          {/* Hanging silk tether */}
          <line x1="80" y1="18" x2="80" y2="48" stroke="#ece6d8" strokeWidth="2.4" />
          <line x1="68" y1="22" x2="76" y2="50" stroke="#ece6d8" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="92" y1="22" x2="84" y2="50" stroke="#ece6d8" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Cocoon sac */}
          <path
            d="M80 42 C108 50 112 88 80 118 C48 88 52 50 80 42 Z"
            fill="#28304a"
            stroke={stroke}
            strokeWidth="3"
          />
          <path d="M58 66 Q80 78 102 66 M56 86 Q80 96 104 86" stroke="#d9d1c0" strokeWidth="2" opacity="0.6" fill="none" />
          {/* Glowing amber spore vents */}
          <circle cx="80" cy="64" r="5" fill="#f2c96d" stroke={stroke} strokeWidth="1.8" />
          <circle cx="67" cy="82" r="4.5" fill="#e59e4c" stroke={stroke} strokeWidth="1.8" />
          <circle cx="93" cy="82" r="4.5" fill="#e59e4c" stroke={stroke} strokeWidth="1.8" />
          <circle cx="80" cy="96" r="4" fill="#f2c96d" stroke={stroke} strokeWidth="1.8" />
        </g>
      )}

      {entryId === 'relic_bramble_slip' && (
        <g>
          {/* Braided pale silk votive ribbon */}
          <path
            d="M52 38 C76 48 64 82 88 94 C104 102 98 122 76 128"
            fill="none"
            stroke="#ece6d8"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M52 38 C76 48 64 82 88 94 C104 102 98 122 76 128"
            fill="none"
            stroke="#b83b3b"
            strokeWidth="2.4"
            strokeDasharray="6 6"
          />
          {/* Three tiny iron needles */}
          <line x1="48" y1="68" x2="108" y2="44" stroke="#f2c96d" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="56" y1="86" x2="112" y2="62" stroke="#d9d1c0" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="60" y1="106" x2="110" y2="86" stroke="#c89e52" strokeWidth="2" strokeLinecap="round" />
          {/* Knot seal */}
          <circle cx="71" cy="67" r="7" fill="#b83b3b" stroke={stroke} strokeWidth="2" />
        </g>
      )}

      {entryId === 'relic_chime_shard' && (
        <g>
          {/* Curved broken bronze bell lip */}
          <path
            d="M52 44 L94 34 L108 82 L120 112 Q82 128 42 108 L58 84 L48 64 Z"
            fill="#c89e52"
            stroke={stroke}
            strokeWidth="2.8"
          />
          <path d="M56 58 L84 48 L96 86" stroke="#fae4ad" strokeWidth="2.2" fill="none" opacity="0.7" />
          {/* Hairline inward fracture */}
          <path d="M74 39 L80 62 L72 78 L86 98" stroke="#1b130a" strokeWidth="2.4" fill="none" />
          <path d="M74 39 L80 62 L72 78 L86 98" stroke="#f7dca0" strokeWidth="1" fill="none" opacity="0.6" />
          {/* Harmonic rings */}
          <path d="M116 54 A24 24 0 0 1 118 82" stroke="#f2c96d" strokeWidth="1.6" fill="none" opacity="0.7" />
          <path d="M124 48 A34 34 0 0 1 126 88" stroke="#f2c96d" strokeWidth="1.2" fill="none" opacity="0.4" />
        </g>
      )}

      {entryId === 'relic_choir_hymnal' && (
        <g>
          {/* Slate-bound water-stained folio */}
          <rect x="44" y="34" width="72" height="92" rx="4" fill="#232a40" stroke={stroke} strokeWidth="3" />
          <rect x="52" y="42" width="56" height="76" rx="2" fill="#e6decb" stroke="#8a7a5f" strokeWidth="1.6" />
          {/* Staff lines & hymnal glyphs */}
          <path d="M60 58 H100 M60 66 H100 M60 74 H100 M60 88 H94 M60 96 H98" stroke="#474238" strokeWidth="1.5" />
          <circle cx="72" cy="66" r="2.6" fill="#b83b3b" />
          <circle cx="88" cy="58" r="2.6" fill="#b83b3b" />
          <circle cx="80" cy="74" r="2.6" fill="#232a40" />
          {/* Gossamer binding cords */}
          <line x1="40" y1="54" x2="50" y2="54" stroke="#f2c96d" strokeWidth="2.5" />
          <line x1="40" y1="80" x2="50" y2="80" stroke="#f2c96d" strokeWidth="2.5" />
          <line x1="40" y1="106" x2="50" y2="106" stroke="#f2c96d" strokeWidth="2.5" />
        </g>
      )}

      {entryId === 'relic_spindle_seal' && (
        <g>
          {/* Octagonal brass guild signet */}
          <polygon
            points="62,32 98,32 124,58 124,96 98,122 62,122 36,96 36,58"
            fill="#b88b3f"
            stroke={stroke}
            strokeWidth="3"
          />
          <polygon
            points="66,40 94,40 116,62 116,92 94,114 66,114 44,92 44,62"
            fill="#2b2214"
            stroke="#f2c96d"
            strokeWidth="1.8"
          />
          {/* Crossed needles & hollow bell sigil */}
          <line x1="56" y1="98" x2="104" y2="54" stroke="#ece6d8" strokeWidth="3" strokeLinecap="round" />
          <line x1="104" y1="98" x2="56" y2="54" stroke="#ece6d8" strokeWidth="3" strokeLinecap="round" />
          <path d="M72 68 C72 58 88 58 88 68 L94 90 L66 90 Z" fill="#f2c96d" stroke={stroke} strokeWidth="2" />
          <circle cx="80" cy="95" r="3" fill="#b83b3b" />
        </g>
      )}

      {entryId === 'relic_vesper_petition' && (
        <g>
          {/* Folded parchment scroll tied with gold cord & wax seal */}
          <rect x="38" y="48" width="84" height="62" rx="3" fill="#eae0cb" stroke={stroke} strokeWidth="2.8" />
          <path d="M38 48 L80 82 L122 48" fill="#dfd2b6" stroke="#8d7a58" strokeWidth="1.8" />
          {/* Tarnished gold band */}
          <line x1="38" y1="84" x2="122" y2="84" stroke="#c89e52" strokeWidth="4" />
          {/* Crimson unbroken wax seal */}
          <circle cx="80" cy="84" r="13" fill="#a62c32" stroke={stroke} strokeWidth="2.2" />
          <circle cx="80" cy="84" r="8" fill="none" stroke="#f2c96d" strokeWidth="1.4" />
          <polygon points="80,78 84,84 80,90 76,84" fill="#f2c96d" />
          {/* Tassel */}
          <path d="M80 97 L74 120 M80 97 L86 120" stroke="#c89e52" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};
