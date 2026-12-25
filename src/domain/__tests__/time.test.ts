import { formatTime12h, makeTime, parseTime, toggleTime } from '../time';

describe('time', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['08:00', '8:00 AM'],
    ['12:00', '12:00 PM'],
    ['13:05', '1:05 PM'],
    ['20:30', '8:30 PM'],
    ['23:59', '11:59 PM'],
  ])('shows %s as %s', (value, label) => {
    expect(formatTime12h(value)).toBe(label);
  });

  it('builds and reads times', () => {
    expect(makeTime(8, 5)).toBe('08:05');
    expect(parseTime('20:30')).toEqual({ hour: 20, minute: 30 });
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('8:30')).toBeNull();
    expect(formatTime12h('nonsense')).toBe('nonsense');
  });

  it('adds and removes times, keeping them sorted', () => {
    expect(toggleTime(['20:30'], '08:00')).toEqual(['08:00', '20:30']);
    expect(toggleTime(['08:00', '20:30'], '08:00')).toEqual(['20:30']);
    expect(toggleTime([], '13:00')).toEqual(['13:00']);
  });

  it('does not change the list it is given', () => {
    const list = ['20:30'];
    toggleTime(list, '08:00');
    expect(list).toEqual(['20:30']);
  });
});
