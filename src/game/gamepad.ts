export interface GamepadInputState {
  connected: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  slashJustPressed: boolean;
  dashJustPressed: boolean;
  bindJustPressed: boolean;
  spellJustPressed: boolean;
  harpoonJustPressed: boolean;
  toolJustPressed: boolean;
  wakeJustPressed: boolean;
  cycleToolJustPressed: boolean;
  pauseJustPressed: boolean;
  interactUpJustPressed: boolean;
}

export interface GamepadLike {
  connected?: boolean;
  axes?: readonly number[];
  buttons?: ReadonlyArray<{ pressed: boolean; value?: number }>;
}

export const GAMEPAD_DEADZONE = 0.22;

export class GamepadPoller {
  private prevButtons: boolean[] = new Array(18).fill(false);
  private prevUpAxis = false;

  public poll(pad: GamepadLike | null | undefined): GamepadInputState {
    if (!pad || pad.connected === false) {
      this.prevButtons.fill(false);
      this.prevUpAxis = false;
      return {
        connected: false,
        left: false,
        right: false,
        up: false,
        down: false,
        jumpHeld: false,
        jumpJustPressed: false,
        jumpJustReleased: false,
        slashJustPressed: false,
        dashJustPressed: false,
        bindJustPressed: false,
        spellJustPressed: false,
        harpoonJustPressed: false,
        toolJustPressed: false,
        wakeJustPressed: false,
        cycleToolJustPressed: false,
        pauseJustPressed: false,
        interactUpJustPressed: false,
      };
    }

    const axes = pad.axes ?? [];
    const btns = pad.buttons ?? [];
    const isPressed = (idx: number): boolean => {
      const b = btns[idx];
      if (!b) return false;
      return Boolean(b.pressed || (typeof b.value === 'number' && b.value > 0.45));
    };

    const axX = axes[0] ?? 0;
    const axY = axes[1] ?? 0;
    const dpadLeft = isPressed(14);
    const dpadRight = isPressed(15);
    const dpadUp = isPressed(12);
    const dpadDown = isPressed(13);

    const left = dpadLeft || axX < -GAMEPAD_DEADZONE;
    const right = dpadRight || axX > GAMEPAD_DEADZONE;
    const up = dpadUp || axY < -0.5;
    const down = dpadDown || axY > 0.45;

    const just = (idx: number): boolean => {
      const cur = isPressed(idx);
      const prev = this.prevButtons[idx] ?? false;
      return cur && !prev;
    };

    const jumpCur = isPressed(0); // A / Cross
    const jumpPrev = this.prevButtons[0] ?? false;
    const jumpJustPressed = jumpCur && !jumpPrev;
    const jumpJustReleased = !jumpCur && jumpPrev;

    const interactUpJustPressed = (up && !this.prevUpAxis) || just(12);

    const result: GamepadInputState = {
      connected: true,
      left,
      right,
      up,
      down,
      jumpHeld: jumpCur,
      jumpJustPressed,
      jumpJustReleased,
      dashJustPressed: just(1), // B / Circle
      slashJustPressed: just(2), // X / Square
      bindJustPressed: just(3), // Y / Triangle
      toolJustPressed: just(4), // LB / L1
      spellJustPressed: just(5), // RB / R1
      wakeJustPressed: just(6), // LT / L2
      harpoonJustPressed: just(7), // RT / R2
      cycleToolJustPressed: just(8), // Select / View
      pauseJustPressed: just(9), // Start / Menu
      interactUpJustPressed,
    };

    for (let i = 0; i < 18; i++) {
      this.prevButtons[i] = isPressed(i);
    }
    this.prevUpAxis = up;

    return result;
  }
}

export function pollBrowserGamepad(poller: GamepadPoller): GamepadInputState {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return poller.poll(null);
  }
  const pads = navigator.getGamepads();
  let active: Gamepad | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected) {
      active = p;
      break;
    }
  }
  return poller.poll(active);
}
