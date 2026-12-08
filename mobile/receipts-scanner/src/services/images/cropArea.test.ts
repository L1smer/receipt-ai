import { cropArea } from "./cropArea";

test("a preview with the photo's shape maps straight onto it", () => {
  expect(
    cropArea({ width: 3000, height: 4000 }, { width: 300, height: 400 }, { x: 50, y: 50, width: 200, height: 300 }),
  ).toEqual({ x: 400, y: 350, width: 2200, height: 3300 });
});

test("a tall preview hides the sides of the photo", () => {
  // The photo is shown 450 wide in a 300 wide view, so 75 points are hidden on each side.
  expect(
    cropArea({ width: 3000, height: 4000 }, { width: 300, height: 600 }, { x: 50, y: 100, width: 200, height: 400 }),
  ).toEqual({ x: 767, y: 533, width: 1466, height: 2934 });
});

test("the crop never leaves the photo", () => {
  expect(
    cropArea({ width: 3000, height: 4000 }, { width: 300, height: 400 }, { x: 0, y: 0, width: 300, height: 400 }),
  ).toEqual({ x: 0, y: 0, width: 3000, height: 4000 });
});
