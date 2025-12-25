
import { BlockType, BlockData } from './types';

export const SETTINGS = {
  WORLD_WIDTH: 100,
  WORLD_HEIGHT: 60,
  BLOCK_SIZE: 32,
  GRAVITY: 0.6,
  JUMP_STRENGTH: -12,
  MOVE_SPEED: 4,
  MAX_FALL_SPEED: 15,
  FRICTION: 0.85,
  VIEWPORT_PADDING: 10,
  MOB_SPAWN_CHANCE: 0.005,
  MAX_MOBS: 15,
};

export const BLOCKS: Record<BlockType, BlockData> = {
  [BlockType.AIR]: { id: BlockType.AIR, name: 'Air', hardness: 0 },
  [BlockType.GRASS]: { id: BlockType.GRASS, name: 'Grass Block', hardness: 500 },
  [BlockType.DIRT]: { id: BlockType.DIRT, name: 'Dirt', hardness: 400 },
  [BlockType.STONE]: { id: BlockType.STONE, name: 'Stone', hardness: 1200, toolRequired: 'pickaxe' },
  [BlockType.COAL]: { id: BlockType.COAL, name: 'Coal Ore', hardness: 1500, toolRequired: 'pickaxe' },
  [BlockType.IRON]: { id: BlockType.IRON, name: 'Iron Ore', hardness: 2000, toolRequired: 'pickaxe' },
  [BlockType.WOOD]: { id: BlockType.WOOD, name: 'Oak Log', hardness: 800, toolRequired: 'axe' },
  [BlockType.LEAVES]: { id: BlockType.LEAVES, name: 'Oak Leaves', hardness: 200 },
  [BlockType.PLANKS]: { id: BlockType.PLANKS, name: 'Oak Planks', hardness: 600, toolRequired: 'axe' },
  [BlockType.CRAFTING_TABLE]: { id: BlockType.CRAFTING_TABLE, name: 'Crafting Table', hardness: 800, toolRequired: 'axe' },
  [BlockType.BEDROCK]: { id: BlockType.BEDROCK, name: 'Bedrock', hardness: Infinity },
  [BlockType.CHEST]: { id: BlockType.CHEST, name: 'Chest', hardness: 800, toolRequired: 'axe' },
  [BlockType.STICK]: { id: BlockType.STICK, name: 'Stick', hardness: 0 },
  [BlockType.WOODEN_PICKAXE]: { id: BlockType.WOODEN_PICKAXE, name: 'Wooden Pickaxe', hardness: 0, tier: 1 },
  [BlockType.WOODEN_AXE]: { id: BlockType.WOODEN_AXE, name: 'Wooden Axe', hardness: 0, tier: 1 },
  [BlockType.STONE_PICKAXE]: { id: BlockType.STONE_PICKAXE, name: 'Stone Pickaxe', hardness: 0, tier: 2 },
  [BlockType.STONE_AXE]: { id: BlockType.STONE_AXE, name: 'Stone Axe', hardness: 0, tier: 2 },
};

export const BLOCK_COLORS: Record<BlockType, string> = {
  [BlockType.AIR]: 'transparent',
  [BlockType.GRASS]: '#4ade80',
  [BlockType.DIRT]: '#92400e',
  [BlockType.STONE]: '#71717a',
  [BlockType.COAL]: '#27272a',
  [BlockType.IRON]: '#d4d4d8',
  [BlockType.WOOD]: '#78350f',
  [BlockType.LEAVES]: '#166534',
  [BlockType.PLANKS]: '#b45309',
  [BlockType.CRAFTING_TABLE]: '#d97706',
  [BlockType.BEDROCK]: '#18181b',
  [BlockType.CHEST]: '#78350f',
  [BlockType.STICK]: '#d97706',
  [BlockType.WOODEN_PICKAXE]: '#92400e',
  [BlockType.WOODEN_AXE]: '#92400e',
  [BlockType.STONE_PICKAXE]: '#52525b',
  [BlockType.STONE_AXE]: '#52525b',
};

export const CRAFTING_RECIPES = [
  { 
    category: 'Logistics',
    input: [{ type: BlockType.WOOD, count: 1 }], 
    output: { type: BlockType.PLANKS, count: 4 },
    requiresTable: false 
  },
  { 
    category: 'Logistics',
    input: [{ type: BlockType.PLANKS, count: 2 }], 
    output: { type: BlockType.STICK, count: 4 },
    requiresTable: false 
  },
  { 
    category: 'Logistics',
    input: [{ type: BlockType.PLANKS, count: 4 }], 
    output: { type: BlockType.CRAFTING_TABLE, count: 1 },
    requiresTable: false 
  },
  { 
    category: 'Logistics',
    input: [{ type: BlockType.PLANKS, count: 8 }], 
    output: { type: BlockType.CHEST, count: 1 },
    requiresTable: true 
  },
  { 
    category: 'Tools',
    input: [{ type: BlockType.PLANKS, count: 3 }, { type: BlockType.STICK, count: 2 }], 
    output: { type: BlockType.WOODEN_PICKAXE, count: 1 },
    requiresTable: true 
  },
  { 
    category: 'Tools',
    input: [{ type: BlockType.PLANKS, count: 3 }, { type: BlockType.STICK, count: 2 }], 
    output: { type: BlockType.WOODEN_AXE, count: 1 },
    requiresTable: true 
  },
  { 
    category: 'Tools',
    input: [{ type: BlockType.STONE, count: 3 }, { type: BlockType.STICK, count: 2 }], 
    output: { type: BlockType.STONE_PICKAXE, count: 1 },
    requiresTable: true 
  },
  { 
    category: 'Tools',
    input: [{ type: BlockType.STONE, count: 3 }, { type: BlockType.STICK, count: 2 }], 
    output: { type: BlockType.STONE_AXE, count: 1 },
    requiresTable: true 
  },
];
