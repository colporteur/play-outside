import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../lib/classify.js';

function level(input) {
  return classify(input).level;
}

test('comfortable middle band is green', () => {
  assert.equal(level({ temperature: 41 }), 'green');
  assert.equal(level({ temperature: 55 }), 'green');
  assert.equal(level({ temperature: 72 }), 'green');
  assert.equal(level({ temperature: 79.9 }), 'green');
});

// ---- Warm side: spot-check against chart cells ----
// Chart: 80°F/40% RH → HI 80 (green); 84°F/70% → 90 (yellow);
// 84°F/95% → 100 (red); 90°F/55% → 97 (yellow); 90°F/60% → 100 (red)

test('warm side follows heat index bands from the chart', () => {
  assert.equal(level({ temperature: 80, heatIndex: 80 }), 'green');
  assert.equal(level({ temperature: 84, heatIndex: 89 }), 'green'); // 84/65%
  assert.equal(level({ temperature: 84, heatIndex: 90 }), 'yellow'); // 84/70%
  assert.equal(level({ temperature: 90, heatIndex: 97 }), 'yellow'); // 90/55%
  assert.equal(level({ temperature: 84, heatIndex: 100 }), 'red'); // 84/95%
  assert.equal(level({ temperature: 104, heatIndex: 137 }), 'red');
});

test('warm side with missing heat index falls back to air temp', () => {
  assert.equal(level({ temperature: 85 }), 'green');
  assert.equal(level({ temperature: 95 }), 'yellow');
  assert.equal(level({ temperature: 101 }), 'red');
});

test('heat index below air temp is clamped up to air temp', () => {
  // A provider glitch reporting HI 70 at 95°F should not read as green.
  assert.equal(level({ temperature: 95, heatIndex: 70 }), 'yellow');
});

// ---- Cold side: spot-check against chart cells ----
// Chart: 40°F calm → 40 (green); 40°F/15mph → 32 (green); 40°F/20mph → 30 (yellow);
// 30°F calm → 30 (yellow); 20°F/5mph → 13 (yellow); 20°F/10mph → 9 (red)

test('cold side follows wind chill bands from the chart', () => {
  assert.equal(level({ temperature: 40, windChill: 40 }), 'green');
  assert.equal(level({ temperature: 40, windChill: 32 }), 'green');
  assert.equal(level({ temperature: 40, windChill: 30 }), 'yellow');
  assert.equal(level({ temperature: 30, windChill: 30 }), 'yellow');
  assert.equal(level({ temperature: 20, windChill: 13 }), 'yellow');
  assert.equal(level({ temperature: 20, windChill: 9 }), 'red');
  assert.equal(level({ temperature: -10, windChill: -43 }), 'red');
});

test('cold side with missing wind chill falls back to air temp', () => {
  assert.equal(level({ temperature: 35 }), 'green'); // calm 35°F: wind chill = 35, above 32
  assert.equal(level({ temperature: 25 }), 'yellow');
  assert.equal(level({ temperature: 10 }), 'red');
});

test('wind chill above air temp is clamped down to air temp', () => {
  assert.equal(level({ temperature: 10, windChill: 50 }), 'red');
});

test('result carries the basis used for the verdict', () => {
  assert.equal(classify({ temperature: 90, heatIndex: 95 }).basis, 'heat index');
  assert.equal(classify({ temperature: 20, windChill: 9 }).basis, 'wind chill');
  assert.equal(classify({ temperature: 65 }).basis, 'temperature');
});

test('throws without a temperature', () => {
  assert.throws(() => classify({}));
});
