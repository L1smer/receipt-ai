import { faces, skinTicks } from "./moods";

// The mascot sheet pairs each mood with a distinct face, so no two may look the same.
test("every mood has its own face", () => {
  const drawn = Object.values(faces).map((face) => JSON.stringify(face));
  expect(new Set(drawn).size).toBe(6);
});

test("skin ticks stay clear of the face", () => {
  const centres = [...skinTicks.matchAll(/Q(\S+) (\S+) /g)].map((m) => [+m[1], +m[2] + 2]);
  expect(centres.length).toBeGreaterThan(10);
  for (const [x, y] of centres) {
    expect(((x - 60) / 22) ** 2 + ((y - 113) / 14) ** 2).toBeGreaterThan(1);
  }
});
