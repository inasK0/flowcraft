import { expect, it } from 'vitest';
import { NODE_WIDTH, openingViewport } from './flow';

const at = (x: number, y = 0) => ({ position: { x, y } });

it('centres a small workflow without enlarging it', () => {
  const view = openingViewport([at(100)], { width: 1000, height: 600 });
  expect(view).toMatchObject({ zoom: 1, x: (1000 - NODE_WIDTH) / 2 - 100 });
});

it('shows a medium workflow in full', () => {
  const view = openingViewport([at(0), at(1000)], { width: 1000, height: 600 });
  expect(view.zoom).toBeCloseTo(940 / (1000 + NODE_WIDTH));
});

it('opens a large workflow at its beginning, still readable', () => {
  const view = openingViewport([at(200), at(6000)], { width: 1000, height: 600 });
  expect(view.zoom).toBe(0.7);
  expect(200 * view.zoom + view.x).toBeCloseTo(20);
});
