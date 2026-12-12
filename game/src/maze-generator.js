// maze-generator.js — grows one wing of the Moss Archive: a recursive
// backtracker carves the hedge-walls, then braiding knocks through a share
// of dead ends so the maze has loops worth choosing between, not one answer.

import { DIRS, countOpenNeighbours, inBounds, tileIndex } from './pathfinding.js';
import { shuffleInPlace } from './rng.js';

export const WALL = 1;
export const FLOOR = 0;

export function generateBraidedMaze(width, height, rng, braidShare = 0.16) {
  const w = width % 2 === 0 ? width + 1 : width;
  const h = height % 2 === 0 ? height + 1 : height;
  const grid = new Uint8Array(w * h).fill(WALL);
  carveWithBacktracker(grid, w, h, rng);
  braidDeadEnds(grid, w, h, rng, braidShare);
  openEntranceAndExitClearing(grid, w, h);
  return { grid, width: w, height: h };
}

function carveWithBacktracker(grid, w, h, rng) {
  const visited = new Uint8Array(w * h);
  const stack = [{ x: 1, y: 1 }];
  grid[tileIndex(w, 1, 1)] = FLOOR;
  visited[tileIndex(w, 1, 1)] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.x * 2;
      const ny = cur.y + d.y * 2;
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && !visited[tileIndex(w, nx, ny)]) {
        options.push({ x: nx, y: ny, wx: cur.x + d.x, wy: cur.y + d.y });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rng() * options.length)];
    grid[tileIndex(w, next.wx, next.wy)] = FLOOR;
    grid[tileIndex(w, next.x, next.y)] = FLOOR;
    visited[tileIndex(w, next.x, next.y)] = 1;
    stack.push({ x: next.x, y: next.y });
  }
}

// Remove the wall behind some dead ends: loops make sentry chases escapable
// and wrong turns recoverable, at the price of a longer way home.
function braidDeadEnds(grid, w, h, rng, braidShare) {
  const deadEnds = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[tileIndex(w, x, y)] !== FLOOR) continue;
      const open = countOpenNeighbours(w, h, x, y, (nx, ny) => grid[tileIndex(w, nx, ny)] === FLOOR);
      if (open === 1) deadEnds.push({ x, y });
    }
  }
  shuffleInPlace(rng, deadEnds);
  const toBraid = Math.floor(deadEnds.length * braidShare);
  for (let i = 0; i < toBraid; i++) {
    const cell = deadEnds[i];
    const walls = DIRS
      .map((d) => ({ x: cell.x + d.x, y: cell.y + d.y, bx: cell.x + d.x * 2, by: cell.y + d.y * 2 }))
      .filter((c) => inBounds(w, h, c.bx, c.by) && c.bx > 0 && c.by > 0 && c.bx < w - 1 && c.by < h - 1
        && grid[tileIndex(w, c.x, c.y)] === WALL && grid[tileIndex(w, c.bx, c.by)] === FLOOR);
    if (walls.length > 0) {
      const wall = walls[Math.floor(rng() * walls.length)];
      grid[tileIndex(w, wall.x, wall.y)] = FLOOR;
    }
  }
}

// A small clearing at the entrance so the keeper never spawns in a corridor.
function openEntranceAndExitClearing(grid, w, h) {
  grid[tileIndex(w, 1, 1)] = FLOOR;
  grid[tileIndex(w, 2, 1)] = FLOOR;
  grid[tileIndex(w, 1, 2)] = FLOOR;
  grid[tileIndex(w, 2, 2)] = FLOOR;
}

export function listFloorTiles(grid, w, h) {
  const tiles = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[tileIndex(w, x, y)] === FLOOR) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function listDeadEnds(grid, w, h) {
  return listFloorTiles(grid, w, h).filter((t) =>
    countOpenNeighbours(w, h, t.x, t.y, (nx, ny) => grid[tileIndex(w, nx, ny)] === FLOOR) === 1);
}
