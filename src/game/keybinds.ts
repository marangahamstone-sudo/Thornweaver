export type KeybindAction =
  | 'moveLeft'
  | 'moveRight'
  | 'moveUp'
  | 'moveDown'
  | 'jump'
  | 'dash'
  | 'slash'
  | 'harpoon'
  | 'lance'
  | 'useTool'
  | 'swapTool'
  | 'bindHeal'
  | 'wake'
  | 'loadout'
  | 'codex';

export type KeybindMap = Record<KeybindAction, string>;

export interface KeybindMeta {
  action: KeybindAction;
  label: string;
}

export const KEYBINDS_STORAGE_KEY = 'thornweaver_keybinds';

export const DEFAULT_KEYBINDS: KeybindMap = {
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  jump: 'Space',
  dash: 'ShiftLeft',
  slash: 'Mouse0',
  harpoon: 'Mouse2',
  lance: 'KeyG',
  useTool: 'KeyF',
  swapTool: 'Digit1',
  bindHeal: 'KeyE',
  wake: 'KeyQ',
  loadout: 'KeyU',
  codex: 'KeyC',
};

export const KEYBIND_META: readonly KeybindMeta[] = [
  { action: 'moveLeft', label: 'Move Left' },
  { action: 'moveRight', label: 'Move Right' },
  { action: 'moveUp', label: 'Move Up / Aim' },
  { action: 'moveDown', label: 'Move Down / Pogo' },
  { action: 'jump', label: 'Jump' },
  { action: 'dash', label: 'Dash' },
  { action: 'slash', label: 'Needle Slash' },
  { action: 'harpoon', label: 'Harpoon' },
  { action: 'lance', label: 'Lance / Dive' },
  { action: 'useTool', label: 'Use Tool' },
  { action: 'swapTool', label: 'Swap Tool' },
  { action: 'bindHeal', label: 'Bind Heal' },
  { action: 'wake', label: 'Wake' },
  { action: 'loadout', label: 'Loadout' },
  { action: 'codex', label: 'Codex' },
];

export function formatKeybindLabel(code: string): string {
  if (code === 'Mouse0') return 'L-Click';
  if (code === 'Mouse2') return 'R-Click';
  if (code === 'Mouse1') return 'M-Click';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'ControlRight') return 'R-Ctrl';
  if (code === 'AltLeft') return 'L-Alt';
  if (code === 'AltRight') return 'R-Alt';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'Enter') return 'Enter';
  if (code === 'Tab') return 'Tab';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function findKeybindConflicts(binds: KeybindMap): Set<KeybindAction> {
  const buckets = new Map<string, KeybindAction[]>();
  for (const meta of KEYBIND_META) {
    const code = binds[meta.action];
    const list = buckets.get(code) ?? [];
    list.push(meta.action);
    buckets.set(code, list);
  }
  const conflicts = new Set<KeybindAction>();
  for (const actions of buckets.values()) {
    if (actions.length > 1) {
      for (const act of actions) conflicts.add(act);
    }
  }
  return conflicts;
}

export function loadKeybinds(): KeybindMap {
  if (typeof window === 'undefined') return { ...DEFAULT_KEYBINDS };
  try {
    const raw = window.localStorage.getItem(KEYBINDS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_KEYBINDS };
    const obj = parsed as Record<string, unknown>;
    const merged: KeybindMap = { ...DEFAULT_KEYBINDS };
    for (const meta of KEYBIND_META) {
      const val = obj[meta.action];
      if (typeof val === 'string' && val.trim().length > 0) {
        merged[meta.action] = val.trim();
      }
    }
    return merged;
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export function saveKeybinds(binds: KeybindMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(binds));
  } catch {
    // ignore storage quota errors
  }
}

export function resetKeybinds(): KeybindMap {
  const next = { ...DEFAULT_KEYBINDS };
  saveKeybinds(next);
  return next;
}
