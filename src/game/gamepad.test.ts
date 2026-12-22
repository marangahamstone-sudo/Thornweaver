import test from 'node:test';
import assert from 'node:assert/strict';
import { GamepadPoller } from './gamepad';

function makePad(buttonsPressed: number[], axes: number[] = [0, 0]): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, idx) => ({
    pressed: buttonsPressed.includes(idx),
    touched: buttonsPressed.includes(idx),
    value: buttonsPressed.includes(idx) ? 1 : 0,
  }));
  return {
    id: 'Mock Standard Gamepad',
    index: 0,
    connected: true,
    timestamp: 0,
    mapping: 'standard',
    axes,
    buttons,
    hapticActuators: [],
    vibrationActuator: null,
  } as unknown as Gamepad;
}

test('GamepadPoller.poll enforces analog deadzone and detects edge-triggered button presses', () => {
  const poller = new GamepadPoller();

  // Within deadzone -> zero directional input, Jump (0) + Slash (2) pressed
  const snap1 = poller.poll(makePad([0, 2], [0.12, -0.15]));
  assert.equal(snap1.connected, true);
  assert.equal(snap1.left, false);
  assert.equal(snap1.right, false);
  assert.equal(snap1.jumpJustPressed, true);
  assert.equal(snap1.jumpHeld, true);
  assert.equal(snap1.slashJustPressed, true);

  // Next frame holding Jump (0) and pushing stick right -> no repeat justPressed, jumpHeld stays true
  const snap2 = poller.poll(makePad([0], [0.85, 0]));
  assert.equal(snap2.right, true);
  assert.equal(snap2.jumpJustPressed, false);
  assert.equal(snap2.jumpHeld, true);
  assert.equal(snap2.slashJustPressed, false);

  // Release Jump (0) -> jumpJustReleased fires once
  const snap3 = poller.poll(makePad([4, 5, 8], [0, 0]));
  assert.equal(snap3.jumpJustReleased, true);
  assert.equal(snap3.toolJustPressed, true); // LB (4)
  assert.equal(snap3.spellJustPressed, true); // RB (5)
  assert.equal(snap3.cycleToolJustPressed, true); // Select (8)
});
