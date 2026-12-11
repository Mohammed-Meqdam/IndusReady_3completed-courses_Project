import { durationToSeconds } from './duration';

describe('durationToSeconds', () => {
  it.each([
    ['30s', 30],
    ['15m', 900],
    ['12h', 43200],
    ['7d', 604800],
  ])('%s -> %i', (input, expected) => {
    expect(durationToSeconds(input)).toBe(expected);
  });

  it.each(['', '15', 'm', '1.5h', '7w', '-1d'])('rejects %p', (input) => {
    expect(() => durationToSeconds(input)).toThrow();
  });
});
