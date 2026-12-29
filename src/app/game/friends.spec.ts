import { BOND_STEPS, FRIENDS, crew, crewMoments, hearts } from './friends';

describe('friends', () => {
  it('bonds grow in threes, five hearts, one memory each', () => {
    expect(BOND_STEPS).toEqual([3, 33, 111, 333, 666]);
    expect([0, 2, 3, 32, 33, 111, 333, 666, 999].map(hearts)).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 5]);
    for (const f of FRIENDS) {
      expect(f.memories).toHaveLength(5);
      expect(f.leaves === undefined || f.goodbye).toBeTruthy();
    }
  });

  it('meets friends on the way and reports joins, hearts and reassignments', () => {
    expect(crew(1, false)).toEqual([]);
    expect(crew(12, false).map((c) => c.friend.id)).toEqual(['pip', 'mira', 'nori']);
    const joins = crewMoments(1, 2, false);
    expect(joins.map((m) => `${m.kind}:${m.friend.id}`)).toEqual(['join:pip', 'join:mira']);
    const heart = crewMoments(4, 5, false).find((m) => m.friend.id === 'pip');
    expect(heart).toEqual(expect.objectContaining({ kind: 'heart', hearts: 1 }));
  });

  it('only sends friends to the night shift with the dark chapters on', () => {
    expect(crew(400, false).some((c) => c.away)).toBe(false);
    const dark = crew(400, true);
    expect(dark.find((c) => c.friend.id === 'pip')?.away).toBe(true);
    expect(dark.find((c) => c.friend.id === 'mira')?.away).toBe(false);
    const gone = crewMoments(332, 333, true).find((m) => m.friend.id === 'pip');
    expect(gone?.kind).toBe('away');
    expect(crewMoments(333, 340, true).some((m) => m.friend.id === 'pip')).toBe(false);
  });
});
