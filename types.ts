
export enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  COAL = 4,
  IRON = 5,
  WOOD = 6,
  LEAVES = 7,
  CRAFTING_TABLE = 8,
  PLANKS = 9,
  BEDROCK = 10,
  STICK = 11,
  WOODEN_PICKAXE = 12,
  WOODEN_AXE = 13,
  CHEST = 14,
  STONE_PICKAXE = 15,
  STONE_AXE = 16
}

export enum MobType {
  ZOMBIE = 'ZOMBIE',
  PIG = 'PIG'
}

export interface MobState {
  id: string;
  type: MobType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  health: number;
  isGrounded: boolean;
  facing: 'left' | 'right';
  lastHurt: number;
}

export interface BlockData {
  id: BlockType;
  name: string;
  hardness: number; // Time in ms to mine
  toolRequired?: 'pickaxe' | 'axe';
  tier?: number; // Tool tier: 0=Hand, 1=Wood, 2=Stone
}

export interface InventoryItem {
  type: BlockType;
  count: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  health: number;
  maxHealth: number;
  isGrounded: boolean;
  inventory: InventoryItem[];
  selectedSlot: number;
  facing: 'left' | 'right';
  lastHurt: number;
}

export interface GameSettings {
  worldWidth: number;
  worldHeight: number;
  blockSize: number;
  gravity: number;
  jumpStrength: number;
  moveSpeed: number;
}
