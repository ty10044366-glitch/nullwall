// ============================================================================
// NULLWALL — High-Performance 2D Uniform Grid Spatial Hash
// Pure deterministic TypeScript, zero DOM dependencies, zero query allocations.
// Logical battlefield: 1000 x 1400 units, default cell size: 80 units.
// ============================================================================

import { ARENA_HEIGHT, ARENA_WIDTH, type EnemyEntity } from '../types/contracts';

export interface SpatialEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  alive: boolean;
}

const DEFAULT_CELL_SIZE = 80;
const INITIAL_ENTITY_CAPACITY = 2048;
const INITIAL_ENTRY_CAPACITY = 8192;
const MAX_STAMP = 0x7fffffff;

export class SpatialHash<T extends SpatialEntity = EnemyEntity> {
  public readonly width: number;
  public readonly height: number;
  public readonly cellSize: number;
  public readonly cols: number;
  public readonly rows: number;

  private readonly invCellSize: number;
  private readonly cellHalfDiag: number;
  private readonly cellHeads: Int32Array;

  // Intrusive flat linked-list pools (grown only if capacity exceeded -> 0 allocs in steady state)
  private entities: (T | undefined)[];
  private seenStamp: Int32Array;
  private entryEntitySlot: Int32Array;
  private entryNext: Int32Array;

  private entityCount = 0;
  private entryCount = 0;
  private currentStamp = 0;

  constructor(
    width: number = ARENA_WIDTH,
    height: number = ARENA_HEIGHT,
    cellSize: number = DEFAULT_CELL_SIZE,
  ) {
    this.width = width;
    this.height = height;
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.cols = Math.max(1, Math.ceil(width / cellSize));
    this.rows = Math.max(1, Math.ceil(height / cellSize));
    this.cellHalfDiag = cellSize * Math.SQRT1_2;

    this.cellHeads = new Int32Array(this.cols * this.rows);
    this.cellHeads.fill(-1);

    this.entities = new Array<T | undefined>(INITIAL_ENTITY_CAPACITY);
    this.seenStamp = new Int32Array(INITIAL_ENTITY_CAPACITY);
    this.entryEntitySlot = new Int32Array(INITIAL_ENTRY_CAPACITY);
    this.entryNext = new Int32Array(INITIAL_ENTRY_CAPACITY);
  }

  /** Number of alive entities currently indexed in the grid */
  public get count(): number {
    return this.entityCount;
  }

  /** Resets the grid for a new simulation frame without releasing buffers */
  public clear(): void {
    this.cellHeads.fill(-1);
    this.entityCount = 0;
    this.entryCount = 0;
  }

  /** Clears the grid and indexes all alive entities from the provided list */
  public rebuild(list: readonly T[]): void {
    this.clear();
    const len = list.length;
    for (let i = 0; i < len; i++) {
      const entity = list[i];
      if (entity !== undefined && entity.alive) {
        this.insert(entity);
      }
    }
  }

  /** Inserts a single alive entity into all grid cells overlapped by its bounding box */
  public insert(entity: T): void {
    if (!entity.alive) return;

    const slot = this.entityCount++;
    if (slot >= this.seenStamp.length) {
      this.growEntityCapacity(slot + 1);
    }
    this.entities[slot] = entity;

    const r = entity.radius > 0 ? entity.radius : 0;
    const minCx = this.clampCol(Math.floor((entity.x - r) * this.invCellSize));
    const maxCx = this.clampCol(Math.floor((entity.x + r) * this.invCellSize));
    const minCy = this.clampRow(Math.floor((entity.y - r) * this.invCellSize));
    const maxCy = this.clampRow(Math.floor((entity.y + r) * this.invCellSize));

    const cols = this.cols;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const cellIdx = rowOffset + cx;
        const entryIdx = this.entryCount++;
        if (entryIdx >= this.entryEntitySlot.length) {
          this.growEntryCapacity(entryIdx + 1);
        }
        this.entryEntitySlot[entryIdx] = slot;
        this.entryNext[entryIdx] = this.cellHeads[cellIdx] ?? -1;
        this.cellHeads[cellIdx] = entryIdx;
      }
    }
  }

  /**
   * Zero-allocation circle query.
   * Writes all alive entities intersecting circle (x, y, radius) into outBuffer.
   */
  public queryCircle(x: number, y: number, radius: number, outBuffer: T[]): T[] {
    outBuffer.length = 0;
    if (this.entityCount === 0 || radius < 0) return outBuffer;

    const stamp = this.nextStamp();
    const minCx = this.clampCol(Math.floor((x - radius) * this.invCellSize));
    const maxCx = this.clampCol(Math.floor((x + radius) * this.invCellSize));
    const minCy = this.clampRow(Math.floor((y - radius) * this.invCellSize));
    const maxCy = this.clampRow(Math.floor((y + radius) * this.invCellSize));

    const cols = this.cols;
    const cellHeads = this.cellHeads;
    const entryEntitySlot = this.entryEntitySlot;
    const entryNext = this.entryNext;
    const seenStamp = this.seenStamp;
    const entities = this.entities;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let entryIdx = cellHeads[rowOffset + cx] ?? -1;
        while (entryIdx !== -1) {
          const slot = entryEntitySlot[entryIdx] ?? -1;
          entryIdx = entryNext[entryIdx] ?? -1;

          if (slot === -1 || seenStamp[slot] === stamp) continue;
          seenStamp[slot] = stamp;

          const e = entities[slot];
          if (e === undefined || !e.alive) continue;

          const dx = e.x - x;
          const dy = e.y - y;
          const combinedR = radius + e.radius;
          if (dx * dx + dy * dy <= combinedR * combinedR) {
            outBuffer.push(e);
          }
        }
      }
    }

    return outBuffer;
  }

  /**
   * Zero-allocation capsule / thick-segment query (beams, piercing lasers, dash paths).
   * `width` is total beam width (distance to centerline <= width * 0.5 + entity.radius).
   */
  public querySegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    outBuffer: T[],
  ): T[] {
    outBuffer.length = 0;
    if (this.entityCount === 0) return outBuffer;

    const halfWidth = width > 0 ? width * 0.5 : 0;
    const segDx = x2 - x1;
    const segDy = y2 - y1;
    const segLenSq = segDx * segDx + segDy * segDy;

    if (segLenSq <= 1e-9) {
      return this.queryCircle(x1, y1, halfWidth, outBuffer);
    }

    const invSegLenSq = 1 / segLenSq;
    const stamp = this.nextStamp();

    const minX = (x1 < x2 ? x1 : x2) - halfWidth;
    const maxX = (x1 > x2 ? x1 : x2) + halfWidth;
    const minY = (y1 < y2 ? y1 : y2) - halfWidth;
    const maxY = (y1 > y2 ? y1 : y2) + halfWidth;

    const minCx = this.clampCol(Math.floor(minX * this.invCellSize));
    const maxCx = this.clampCol(Math.floor(maxX * this.invCellSize));
    const minCy = this.clampRow(Math.floor(minY * this.invCellSize));
    const maxCy = this.clampRow(Math.floor(maxY * this.invCellSize));

    const cols = this.cols;
    const cellSize = this.cellSize;
    const cellCullDist = halfWidth + this.cellHalfDiag;
    const cellCullDistSq = cellCullDist * cellCullDist;

    const cellHeads = this.cellHeads;
    const entryEntitySlot = this.entryEntitySlot;
    const entryNext = this.entryNext;
    const seenStamp = this.seenStamp;
    const entities = this.entities;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * cols;
      const cellCenterY = (cy + 0.5) * cellSize;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let entryIdx = cellHeads[rowOffset + cx] ?? -1;
        if (entryIdx === -1) continue;

        // Fast cell-center distance reject against segment for diagonal beams
        const cellCenterX = (cx + 0.5) * cellSize;
        let ct = ((cellCenterX - x1) * segDx + (cellCenterY - y1) * segDy) * invSegLenSq;
        if (ct < 0) ct = 0;
        else if (ct > 1) ct = 1;
        const cdx = cellCenterX - (x1 + ct * segDx);
        const cdy = cellCenterY - (y1 + ct * segDy);
        if (cdx * cdx + cdy * cdy > cellCullDistSq) continue;

        while (entryIdx !== -1) {
          const slot = entryEntitySlot[entryIdx] ?? -1;
          entryIdx = entryNext[entryIdx] ?? -1;

          if (slot === -1 || seenStamp[slot] === stamp) continue;
          seenStamp[slot] = stamp;

          const e = entities[slot];
          if (e === undefined || !e.alive) continue;

          let t = ((e.x - x1) * segDx + (e.y - y1) * segDy) * invSegLenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;

          const dx = e.x - (x1 + t * segDx);
          const dy = e.y - (y1 + t * segDy);
          const combinedR = halfWidth + e.radius;
          if (dx * dx + dy * dy <= combinedR * combinedR) {
            outBuffer.push(e);
          }
        }
      }
    }

    return outBuffer;
  }

  /**
   * Zero-allocation nearest-entity query within `maxRadius`.
   * Optionally skips any entity whose `id` is present in `excludeIds`.
   */
  public queryNearest(
    x: number,
    y: number,
    maxRadius: number,
    excludeIds?: ReadonlySet<number> | null,
  ): T | null {
    if (this.entityCount === 0 || maxRadius < 0) return null;

    const stamp = this.nextStamp();
    const isFiniteRadius = Number.isFinite(maxRadius);

    const minCx = isFiniteRadius ? this.clampCol(Math.floor((x - maxRadius) * this.invCellSize)) : 0;
    const maxCx = isFiniteRadius
      ? this.clampCol(Math.floor((x + maxRadius) * this.invCellSize))
      : this.cols - 1;
    const minCy = isFiniteRadius ? this.clampRow(Math.floor((y - maxRadius) * this.invCellSize)) : 0;
    const maxCy = isFiniteRadius
      ? this.clampRow(Math.floor((y + maxRadius) * this.invCellSize))
      : this.rows - 1;

    const cols = this.cols;
    const cellHeads = this.cellHeads;
    const entryEntitySlot = this.entryEntitySlot;
    const entryNext = this.entryNext;
    const seenStamp = this.seenStamp;
    const entities = this.entities;

    let best: T | null = null;
    let bestDistSq = Infinity;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let entryIdx = cellHeads[rowOffset + cx] ?? -1;
        while (entryIdx !== -1) {
          const slot = entryEntitySlot[entryIdx] ?? -1;
          entryIdx = entryNext[entryIdx] ?? -1;

          if (slot === -1 || seenStamp[slot] === stamp) continue;
          seenStamp[slot] = stamp;

          const e = entities[slot];
          if (e === undefined || !e.alive) continue;
          if (excludeIds !== undefined && excludeIds !== null && excludeIds.has(e.id)) continue;

          const dx = e.x - x;
          const dy = e.y - y;
          const distSq = dx * dx + dy * dy;

          if (isFiniteRadius) {
            const combinedR = maxRadius + e.radius;
            if (distSq > combinedR * combinedR) continue;
          }

          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            best = e;
          }
        }
      }
    }

    return best;
  }

  private nextStamp(): number {
    this.currentStamp += 1;
    if (this.currentStamp >= MAX_STAMP) {
      this.seenStamp.fill(0);
      this.currentStamp = 1;
    }
    return this.currentStamp;
  }

  private clampCol(cx: number): number {
    if (cx < 0) return 0;
    if (cx >= this.cols) return this.cols - 1;
    return cx;
  }

  private clampRow(cy: number): number {
    if (cy < 0) return 0;
    if (cy >= this.rows) return this.rows - 1;
    return cy;
  }

  private growEntityCapacity(minCap: number): void {
    let nextCap = this.seenStamp.length;
    while (nextCap < minCap) nextCap *= 2;

    const nextStamp = new Int32Array(nextCap);
    nextStamp.set(this.seenStamp);
    this.seenStamp = nextStamp;

    this.entities.length = nextCap;
  }

  private growEntryCapacity(minCap: number): void {
    let nextCap = this.entryEntitySlot.length;
    while (nextCap < minCap) nextCap *= 2;

    const nextSlots = new Int32Array(nextCap);
    nextSlots.set(this.entryEntitySlot);
    this.entryEntitySlot = nextSlots;

    const nextLinks = new Int32Array(nextCap);
    nextLinks.set(this.entryNext);
    this.entryNext = nextLinks;
  }
}
