import test from 'node:test';
import assert from 'node:assert/strict';
import { soundEngine } from './SoundEngine';

test('SoundEngine mute state toggles cleanly and persists safely without DOM AudioContext', () => {
  soundEngine.setMuted(false);
  assert.equal(soundEngine.isMuted(), false);

  soundEngine.setMuted(true);
  assert.equal(soundEngine.isMuted(), true);
  assert.equal(soundEngine.getBusState().muted, true);

  soundEngine.setMuted(false);
  assert.equal(soundEngine.isMuted(), false);
});

test('SoundEngine music intensity & all layered SFX calls execute without throwing in non-browser context', () => {
  soundEngine.setMusicState({ intensity: 'title', paused: false });
  assert.equal(soundEngine.getBusState().intensity, 'title');

  soundEngine.setMusicState({ intensity: 'exploration', paused: false });
  assert.equal(soundEngine.getBusState().intensity, 'exploration');

  soundEngine.setMusicState({ intensity: 'boss', paused: false, bossPhase2: true });
  assert.equal(soundEngine.getBusState().intensity, 'boss');

  soundEngine.updateLanternHum(0.85);
  soundEngine.playSlash(false);
  soundEngine.playSlash(true);
  soundEngine.playPogoClang();
  soundEngine.playHit(true);
  soundEngine.playBellChime(1.0, 1.2);
  soundEngine.playJump();
  soundEngine.playFootstep('moss');
  soundEngine.playFootstep('stone');
  soundEngine.playLand('stone');
  soundEngine.playBrambleRustle(0.9);
  soundEngine.playDash();
  soundEngine.playHarpoon();
  soundEngine.playWakeResonance();
  soundEngine.playBindStart(0.6);
  soundEngine.playBindHeal();
  soundEngine.playHurt();
  soundEngine.playDiveStart();
  soundEngine.playDiveSlam();
  soundEngine.playHornetCue('entrance');
});
