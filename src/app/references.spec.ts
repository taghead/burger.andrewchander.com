import { ADS } from './commercials/ads';
import { CAPTIONS, EFFECTS } from './effects/pick';
import { MASCOT_LINES } from './hud/lines';
import { AD_REFS, CAPTION_REFS, LINE_REFS, MOMENT_REFS, logReference } from './references';

describe('references for the console', () => {
  it('knows every moment, ad and mascot line (null only for original gags)', () => {
    for (const kind of EFFECTS) expect(kind in MOMENT_REFS, kind).toBe(true);
    for (const ad of ADS) expect(ad.id in AD_REFS, ad.id).toBe(true);
    for (const line of MASCOT_LINES) expect(LINE_REFS[line], line).toBeTruthy();
  });

  it('only has caption overrides for captions that exist', () => {
    const all = new Set(Object.values(CAPTIONS).flat());
    for (const caption of Object.keys(CAPTION_REFS)) expect(all.has(caption), caption).toBe(true);
  });

  it('logs what appeared and what it refers to', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    logReference('Mascot', 'Get in the burger.', LINE_REFS['Get in the burger.']);
    logReference('Burger moment', 'BURGER DETONATED', null);
    const lines = info.mock.calls.map((c) => String(c[0]));
    expect(
      lines.some((l) => l.includes('Get in the burger.') && l.includes('Neon Genesis Evangelion')),
    ).toBe(true);
    expect(lines.some((l) => l.includes('BURGER DETONATED') && l.includes('an original gag'))).toBe(
      true,
    );
    info.mockRestore();
  });
});
