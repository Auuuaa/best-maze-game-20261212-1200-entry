// pathfinding.js — breadth-first search over the tile grid. The sentries
// chase with it, the generator proves the exit reachable with it, and the
// compass beacon measures the true walking distance with it.

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function tileIndex(width, x, y) {
  return y * width + x;
}

export function inBounds(width, height, x, y) {
  return x >= 0 && y >= 0 && x < width && y < height;
}

// Distances from (sx, sy) to every tile passable() allows; -1 = unreachable.
export function bfsDistances(width, height, sx, sy, passable) {
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [tileIndex(width, sx, sy)];
  dist[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!inBounds(width, height, nx, ny)) continue;
      const ni = tileIndex(width, nx, ny);
      if (dist[ni] !== -1 || !passable(nx, ny)) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest tile path from start to goal (both inclusive), or null.
export function findPathBfs(width, height, sx, sy, gx, gy, passable) {
  if (sx === gx && sy === gy) return [{ x: sx, y: sy }];
  const prev = new Int32Array(width * height).fill(-2);
  const start = tileIndex(width, sx, sy);
  const goal = tileIndex(width, gx, gy);
  prev[start] = -1;
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goal) break;
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!inBounds(width, height, nx, ny)) continue;
      const ni = tileIndex(width, nx, ny);
      if (prev[ni] !== -2 || !passable(nx, ny)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  let cur = goal;
  while (cur !== -1) {
    path.push({ x: cur % width, y: Math.floor(cur / width) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

// The farthest reachable tile from a point — where the EXIT portal belongs.
export function farthestTile(width, height, sx, sy, passable) {
  const dist = bfsDistances(width, height, sx, sy, passable);
  let best = { x: sx, y: sy, dist: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = dist[tileIndex(width, x, y)];
      if (d > best.dist) best = { x, y, dist: d };
    }
  }
  return best;
}

export function countOpenNeighbours(width, height, x, y, isFloor) {
  let n = 0;
  for (const d of DIRS) {
    const nx = x + d.x;
    const ny = y + d.y;
    if (inBounds(width, height, nx, ny) && isFloor(nx, ny)) n++;
  }
  return n;
}
