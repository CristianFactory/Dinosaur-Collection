import type { DinosaurCatalogSeed } from './builder';
import { COMMON_DINOSAURS_PART_1 } from './common.part1.data';
import { COMMON_DINOSAURS_PART_2 } from './common.part2.data';

export const COMMON_DINOSAURS: readonly DinosaurCatalogSeed[] = [
  ...COMMON_DINOSAURS_PART_1,
  ...COMMON_DINOSAURS_PART_2,
];
