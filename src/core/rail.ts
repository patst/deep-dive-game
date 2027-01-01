/**
 * The camera rail (GDD §3.2, ADR-0004): straight stretches joined by quarter circles. The world
 * is one flat plane (x right, y up) and the camera never rotates; only the direction of travel
 * ("heading") changes.
 */
export type Direction = 'right' | 'up' | 'left' | 'down';

export interface RailSegment {
  direction: Direction;
  /** Length of the straight stretch, without the turns. */
  length: number;
}

interface Piece {
  /** Distance along the rail where this piece begins. */
  from: number;
  length: number;
  x: number;
  y: number;
  /** Heading at the start of the piece, in radians. */
  heading: number;
  /** 0 = straight, 1 = turning counter-clockwise, -1 = clockwise. */
  turn: -1 | 0 | 1;
  /** Direction at the end of the piece. */
  direction: Direction;
}

export interface Rail {
  pieces: Piece[];
  turnRadius: number;
  length: number;
}

export interface RailPose {
  x: number;
  y: number;
  heading: number;
}

const ANGLE: Record<Direction, number> = {
  right: 0,
  up: Math.PI / 2,
  left: Math.PI,
  down: -Math.PI / 2,
};

export function buildRail(segments: readonly RailSegment[], turnRadius: number): Rail {
  const first = segments[0];
  if (!first) throw new Error('A rail needs at least one segment.');
  const pieces: Piece[] = [];
  let at: RailPose = { x: 0, y: 0, heading: ANGLE[first.direction] };
  let from = 0;
  const add = (length: number, turn: Piece['turn'], direction: Direction) => {
    const piece: Piece = { from, length, ...at, turn, direction };
    pieces.push(piece);
    at = poseIn(piece, length, turnRadius);
    from += length;
  };
  let previous: Direction | null = null;
  for (const segment of segments) {
    if (!(segment.length > 0)) throw new Error('Rail segments need a positive length.');
    if (previous && previous !== segment.direction) {
      const delta = ANGLE[segment.direction] - ANGLE[previous];
      const sin = Math.round(Math.sin(delta));
      if (sin === 0) throw new Error(`The rail cannot reverse from ${previous}.`);
      add((turnRadius * Math.PI) / 2, sin > 0 ? 1 : -1, segment.direction);
    }
    add(segment.length, 0, segment.direction);
    previous = segment.direction;
  }
  return { pieces, turnRadius, length: from };
}

function poseIn(piece: Piece, along: number, radius: number): RailPose {
  const { x, y, heading, turn } = piece;
  if (turn === 0) {
    return { x: x + Math.cos(heading) * along, y: y + Math.sin(heading) * along, heading };
  }
  const end = heading + (turn * along) / radius;
  return {
    x: x + turn * radius * (Math.sin(end) - Math.sin(heading)),
    y: y - turn * radius * (Math.cos(end) - Math.cos(heading)),
    heading: end,
  };
}

/** The camera centre and direction of travel at a distance along the rail (clamped to its ends). */
export function sampleRail(rail: Rail, distance: number): RailPose {
  const s = Math.min(Math.max(distance, 0), rail.length);
  const piece = rail.pieces.find((p) => s <= p.from + p.length) ?? rail.pieces.at(-1)!;
  return poseIn(piece, s - piece.from, rail.turnRadius);
}

/** The new direction while the rail turns, or `ahead` units before it starts to; otherwise null. */
export function turnAt(rail: Rail, distance: number, ahead = 0): Direction | null {
  const piece = rail.pieces.find(
    (p) => p.turn !== 0 && distance >= p.from - ahead && distance < p.from + p.length,
  );
  return piece?.direction ?? null;
}
