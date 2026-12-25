import { darkColors, fontFamily, getTheme, lightColors, typography } from '../theme';

describe('theme', () => {
  it('light and dark define the same tokens', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it('every color token is a non-empty string', () => {
    for (const colors of [lightColors, darkColors]) {
      for (const value of Object.values(colors)) {
        expect(typeof value).toBe('string');
        expect(value.length).toBeGreaterThan(0);
      }
    }
  });

  it('every text style uses a registered font family', () => {
    const families = Object.values(fontFamily) as string[];
    for (const style of Object.values(typography)) {
      expect(families).toContain(style.fontFamily);
    }
  });

  it('getTheme returns the colors for the scheme', () => {
    expect(getTheme('light').colors).toBe(lightColors);
    expect(getTheme('dark').colors).toBe(darkColors);
  });
});
