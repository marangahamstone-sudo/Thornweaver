import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface TouchLayoutConfig {
  opacity: number; // 0.2 to 1.0
  scale: number; // 0.8 to 1.3
  dpadX: number;
  dpadY: number;
  buttonsX: number;
  buttonsY: number;
}

const DEFAULT_TOUCH_LAYOUT: TouchLayoutConfig = {
  opacity: 0.75,
  scale: 1.0,
  dpadX: 24,
  dpadY: 24,
  buttonsX: 24,
  buttonsY: 24,
};

const TOUCH_LAYOUT_KEY = 'thornweaver_touch_layout_v1';

export interface TouchControlsProps {
  onVirtualInput: (actions: {
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
    jump: boolean;
    slash: boolean;
    dash: boolean;
    harpoon: boolean;
    bind: boolean;
    spell: boolean;
    tool: boolean;
    wake: boolean;
    map: boolean;
    pause: boolean;
  }) => void;
  touchMode: 'auto' | 'on' | 'off';
  onOpenCustomizer?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onVirtualInput,
  touchMode,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [layout, setLayout] = useState<TouchLayoutConfig>(() => {
    try {
      const saved = localStorage.getItem(TOUCH_LAYOUT_KEY);
      return saved ? (JSON.parse(saved) as TouchLayoutConfig) : DEFAULT_TOUCH_LAYOUT;
    } catch {
      return DEFAULT_TOUCH_LAYOUT;
    }
  });

  const activeActionsRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    slash: false,
    dash: false,
    harpoon: false,
    bind: false,
    spell: false,
    tool: false,
    wake: false,
    map: false,
    pause: false,
  });

  const joystickRef = useRef<{ active: boolean; startX: number; startY: number; dx: number; dy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
  });

  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const shouldShow = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  const vibrate = () => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(12);
      }
    } catch {
      // ignore
    }
  };

  const updateActions = useCallback(
    (updater: (act: typeof activeActionsRef.current) => void) => {
      updater(activeActionsRef.current);
      onVirtualInput({ ...activeActionsRef.current });
    },
    [onVirtualInput]
  );

  if (!shouldShow) return null;

  return (
    <div
      className="absolute inset-0 pointer-events-none z-30 select-none overflow-hidden"
      style={{ opacity: layout.opacity }}
    >
      {/* Top Center Map & Pause Buttons */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-3">
        <button
          className="px-4 py-2 bg-neutral-900/80 border border-amber-500/60 text-amber-200 rounded-xl font-mono text-xs shadow-lg backdrop-blur-sm active:bg-amber-600/50 transition"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.map = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.map = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.map = true));
            setTimeout(() => updateActions((a) => (a.map = false)), 150);
          }}
        >
          MAP [Tab]
        </button>
        <button
          className="px-4 py-2 bg-neutral-900/80 border border-amber-500/60 text-amber-200 rounded-xl font-mono text-xs shadow-lg backdrop-blur-sm active:bg-amber-600/50 transition"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.pause = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.pause = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.pause = true));
            setTimeout(() => updateActions((a) => (a.pause = false)), 150);
          }}
        >
          PAUSE [Esc]
        </button>
      </div>

      {/* Left Virtual Thumbstick / D-Pad */}
      <div
        className="absolute bottom-8 left-8 pointer-events-auto flex items-center justify-center rounded-full bg-neutral-900/50 border-2 border-amber-500/40 backdrop-blur-sm shadow-2xl"
        style={{
          width: `${140 * layout.scale}px`,
          height: `${140 * layout.scale}px`,
        }}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          joystickRef.current = {
            active: true,
            startX: touch.clientX,
            startY: touch.clientY,
            dx: 0,
            dy: 0,
          };
        }}
        onTouchMove={(e) => {
          if (!joystickRef.current.active) return;
          const touch = e.touches[0];
          const dx = touch.clientX - joystickRef.current.startX;
          const dy = touch.clientY - joystickRef.current.startY;
          const dist = Math.hypot(dx, dy);
          const maxR = 50;
          const angle = Math.atan2(dy, dx);
          const clampedDist = Math.min(dist, maxR);
          const cx = Math.cos(angle) * clampedDist;
          const cy = Math.sin(angle) * clampedDist;
          setJoystickPos({ x: cx, y: cy });

          updateActions((a) => {
            a.left = cx < -18;
            a.right = cx > 18;
            a.up = cy < -18;
            a.down = cy > 18;
          });
        }}
        onTouchEnd={() => {
          joystickRef.current.active = false;
          setJoystickPos({ x: 0, y: 0 });
          updateActions((a) => {
            a.left = false;
            a.right = false;
            a.up = false;
            a.down = false;
          });
        }}
      >
        <div
          className="absolute rounded-full bg-amber-500/80 border border-amber-200 shadow-md transition-transform"
          style={{
            width: `${56 * layout.scale}px`,
            height: `${56 * layout.scale}px`,
            transform: `translate(${joystickPos.x}px, ${joystickPos.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons Arc */}
      <div
        className="absolute bottom-8 right-8 pointer-events-auto grid grid-cols-4 gap-3 p-3 rounded-2xl bg-neutral-900/40 border border-amber-500/30 backdrop-blur-sm shadow-2xl"
        style={{ transform: `scale(${layout.scale})`, transformOrigin: 'bottom right' }}
      >
        {/* Dash */}
        <button
          className="w-14 h-14 rounded-full bg-neutral-950/80 border-2 border-rose-500/60 text-rose-200 font-mono text-xs font-bold flex items-center justify-center active:bg-rose-900/60 shadow-lg"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.dash = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.dash = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.dash = true));
            setTimeout(() => updateActions((a) => (a.dash = false)), 100);
          }}
        >
          DASH
        </button>

        {/* Jump */}
        <button
          className="w-16 h-16 rounded-full bg-neutral-950/80 border-2 border-amber-500 text-amber-100 font-mono text-sm font-bold flex items-center justify-center active:bg-amber-700/60 shadow-xl col-span-2"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.jump = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.jump = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.jump = true));
            setTimeout(() => updateActions((a) => (a.jump = false)), 120);
          }}
        >
          JUMP
        </button>

        {/* Slash */}
        <button
          className="w-16 h-16 rounded-full bg-neutral-950/80 border-2 border-amber-400 text-amber-200 font-mono text-sm font-bold flex items-center justify-center active:bg-amber-600/60 shadow-xl"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.slash = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.slash = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.slash = true));
            setTimeout(() => updateActions((a) => (a.slash = false)), 100);
          }}
        >
          SLASH
        </button>

        {/* Harpoon */}
        <button
          className="w-12 h-12 rounded-full bg-neutral-950/80 border border-sky-500/60 text-sky-200 font-mono text-[10px] font-bold flex items-center justify-center active:bg-sky-900/60 shadow-md"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.harpoon = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.harpoon = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.harpoon = true));
            setTimeout(() => updateActions((a) => (a.harpoon = false)), 100);
          }}
        >
          CLAW
        </button>

        {/* Bind (Heal) */}
        <button
          className="w-12 h-12 rounded-full bg-neutral-950/80 border border-emerald-500/60 text-emerald-200 font-mono text-[10px] font-bold flex items-center justify-center active:bg-emerald-900/60 shadow-md"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.bind = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.bind = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.bind = true));
            setTimeout(() => updateActions((a) => (a.bind = false)), 150);
          }}
        >
          BIND
        </button>

        {/* Tool */}
        <button
          className="w-12 h-12 rounded-full bg-neutral-950/80 border border-purple-500/60 text-purple-200 font-mono text-[10px] font-bold flex items-center justify-center active:bg-purple-900/60 shadow-md"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.tool = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.tool = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.tool = true));
            setTimeout(() => updateActions((a) => (a.tool = false)), 100);
          }}
        >
          TOOL
        </button>

        {/* Wake */}
        <button
          className="w-12 h-12 rounded-full bg-neutral-950/80 border border-amber-300/60 text-amber-200 font-mono text-[10px] font-bold flex items-center justify-center active:bg-amber-900/60 shadow-md"
          onTouchStart={(e) => {
            e.preventDefault();
            vibrate();
            updateActions((a) => (a.wake = true));
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            updateActions((a) => (a.wake = false));
          }}
          onMouseDown={() => {
            vibrate();
            updateActions((a) => (a.wake = true));
            setTimeout(() => updateActions((a) => (a.wake = false)), 100);
          }}
        >
          WAKE
        </button>
      </div>
    </div>
  );
};
