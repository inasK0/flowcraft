import { Direction } from 'radix-ui';

/** Portals leave the DOM tree, so Radix components read the direction from this context. */
export const DirectionProvider = Direction.DirectionProvider;
export const useDirection = () => Direction.useDirection();
