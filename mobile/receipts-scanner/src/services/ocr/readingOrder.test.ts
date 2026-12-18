// The package's exports hide its internals, so the file is loaded by path.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { orderByReadingOrder } = require("../../../node_modules/@react-native-ocr/core/lib/module/ocr/geometry") as {
  orderByReadingOrder: <T>(items: T[]) => T[];
};

// The library's helper needs the native module; this one is plain math.
jest.mock("react-native-executorch/cv", () => ({
  boundingBoxOfPoints: (quad: { x: number; y: number }[]) => {
    const xs = quad.map((p) => p.x);
    const ys = quad.map((p) => p.y);
    return {
      xmin: Math.min(...xs),
      ymin: Math.min(...ys),
      xmax: Math.max(...xs),
      ymax: Math.max(...ys),
    };
  },
}));

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  quad: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
});

// patches/@react-native-ocr+core+0.11.0.patch: a wide line starting just inside a gutter between
// narrow boxes made the reading order loop forever, so the OCR of such a photo never returned
// (IMG_5147 and others froze the training export).
it("orders a layout whose hidden gutter no box crosses", () => {
  const items = [
    box(612, 111, 855, 152),
    box(144, 22, 489, 63),
    box(233, 9, 580, 44),
    box(59, 159, 92, 190),
    box(366, 161, 842, 202),
    box(138, 2, 621, 23),
    box(523, 282, 597, 294),
  ];
  const order = orderByReadingOrder(items);
  expect(new Set(order)).toEqual(new Set(items));
  expect(order[order.length - 1]).toBe(items[6]);
});
