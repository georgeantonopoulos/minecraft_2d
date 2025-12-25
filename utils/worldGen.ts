
import { BlockType } from '../types';
import { SETTINGS } from '../constants';

export const generateWorld = (width: number, height: number): BlockType[][] => {
  const world: BlockType[][] = Array(height).fill(0).map(() => Array(width).fill(BlockType.AIR));

  const surfaceLevel = Math.floor(height / 2);
  
  // Basic terrain generation using sine waves
  for (let x = 0; x < width; x++) {
    const variation = Math.sin(x * 0.1) * 5 + Math.sin(x * 0.05) * 2;
    const currentSurface = surfaceLevel + Math.floor(variation);

    for (let y = 0; y < height; y++) {
      if (y > currentSurface + 3) {
        // Underground
        const rand = Math.random();
        if (rand < 0.02) world[y][x] = BlockType.IRON;
        else if (rand < 0.05) world[y][x] = BlockType.COAL;
        else world[y][x] = BlockType.STONE;
      } else if (y > currentSurface) {
        world[y][x] = BlockType.DIRT;
      } else if (y === currentSurface) {
        world[y][x] = BlockType.GRASS;
        
        // Occasional Trees - Skip a 10-block zone around the middle (spawn)
        const spawnX = Math.floor(width / 2);
        if (Math.abs(x - spawnX) > 5 && x > 2 && x < width - 2 && Math.random() < 0.1) {
            generateTree(world, x, y - 1);
        }
      }

      // Bedrock
      if (y === height - 1) {
        world[y][x] = BlockType.BEDROCK;
      }
    }
  }

  return world;
};

const generateTree = (world: BlockType[][], x: number, y: number) => {
    const height = 4 + Math.floor(Math.random() * 2);
    // Trunk
    for (let i = 0; i < height; i++) {
        if (y - i >= 0) world[y - i][x] = BlockType.WOOD;
    }
    // Leaves
    const leafY = y - height + 1;
    for (let lx = -2; lx <= 2; lx++) {
        for (let ly = -2; ly <= 0; ly++) {
            const finalX = x + lx;
            const finalY = leafY + ly;
            if (finalX >= 0 && finalX < SETTINGS.WORLD_WIDTH && finalY >= 0 && finalY < SETTINGS.WORLD_HEIGHT) {
                if (world[finalY][finalX] === BlockType.AIR) {
                    world[finalY][finalX] = BlockType.LEAVES;
                }
            }
        }
    }
}
