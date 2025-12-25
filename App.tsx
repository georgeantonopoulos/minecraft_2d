
import React, { useState, useEffect, useRef } from 'react';
import { BlockType, MobType, MobState, PlayerState } from './types';
import { SETTINGS, BLOCKS, BLOCK_COLORS, CRAFTING_RECIPES } from './constants';
import { generateWorld } from './utils/worldGen';
import InventorySlot from './components/InventorySlot';

type InteractionMode = 'mine' | 'place' | 'attack';
type CraftingTab = 'Logistics' | 'Tools' | 'Blocks';

const App: React.FC = () => {
  const initialWorld = useRef(generateWorld(SETTINGS.WORLD_WIDTH, SETTINGS.WORLD_HEIGHT));
  
  const getSafeSpawn = () => {
    const spawnX = Math.floor(SETTINGS.WORLD_WIDTH / 2);
    for (let y = 0; y < SETTINGS.WORLD_HEIGHT; y++) {
      if (initialWorld.current[y][spawnX] !== BlockType.AIR) {
        return { 
          x: (spawnX * SETTINGS.BLOCK_SIZE), 
          y: (y - 3) * SETTINGS.BLOCK_SIZE 
        };
      }
    }
    return { x: 50 * SETTINGS.BLOCK_SIZE, y: 20 * SETTINGS.BLOCK_SIZE };
  };

  const spawn = getSafeSpawn();

  const worldRef = useRef<BlockType[][]>(initialWorld.current);
  const playerRef = useRef<PlayerState>({
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    health: 20,
    maxHealth: 20,
    isGrounded: false,
    inventory: Array(36).fill(null).map(() => ({ type: BlockType.AIR, count: 0 })),
    selectedSlot: 0,
    facing: 'right',
    lastHurt: 0,
  });
  const mobsRef = useRef<MobState[]>([]);
  const cameraRef = useRef({ x: playerRef.current.x - window.innerWidth / 2, y: playerRef.current.y - window.innerHeight / 2 });
  const keysRef = useRef<Record<string, boolean>>({});
  const touchStateRef = useRef<{ left: boolean; right: boolean; jump: boolean }>({ left: false, right: false, jump: false });
  const miningRef = useRef<{ x: number, y: number, startTime: number } | null>(null);
  const timeRef = useRef(0); // 0-10000 cycle. 0-5000 is Day, 5000-10000 is Night.
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  const lastNearTableRef = useRef(false);
  const lastMiningProgressRef = useRef(0);

  // UI state
  const [inventory, setInventory] = useState(playerRef.current.inventory);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [showInventory, setShowInventory] = useState(false);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('mine');
  const [miningProgressUI, setMiningProgressUI] = useState(0);
  const [isNearCraftingTable, setIsNearCraftingTable] = useState(false);
  const [craftingTab, setCraftingTab] = useState<CraftingTab>('Logistics');
  const [playerHealth, setPlayerHealth] = useState(20);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === 'e') setShowInventory(prev => !prev);
      if (e.key >= '1' && e.key <= '9') {
        const slot = parseInt(e.key) - 1;
        setSelectedSlot(slot);
        playerRef.current.selectedSlot = slot;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current[e.key.toLowerCase()] = false;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const checkBlockCollision = (px: number, py: number, w: number, h: number) => {
    const l = Math.floor(px / SETTINGS.BLOCK_SIZE);
    const r = Math.floor((px + w) / SETTINGS.BLOCK_SIZE);
    const t = Math.floor(py / SETTINGS.BLOCK_SIZE);
    const b = Math.floor((py + h) / SETTINGS.BLOCK_SIZE);
    for (let row = t; row <= b; row++) {
      for (let col = l; col <= r; col++) {
        if (row >= 0 && row < SETTINGS.WORLD_HEIGHT && col >= 0 && col < SETTINGS.WORLD_WIDTH) {
          if (worldRef.current[row][col] !== BlockType.AIR) return true;
        }
      }
    }
    return false;
  };

  const spawnMob = (isNight: boolean) => {
    if (mobsRef.current.length >= SETTINGS.MAX_MOBS) return;
    
    // Logic: Zombies spawn only at night. Pigs spawn anytime (mostly day).
    const typeChance = Math.random();
    let mobType: MobType | null = null;
    
    if (isNight) {
      if (typeChance < 0.7) mobType = MobType.ZOMBIE;
      else mobType = MobType.PIG;
    } else {
      if (typeChance < 0.1) mobType = MobType.PIG;
    }

    if (!mobType) return;

    const spawnDist = 600;
    const spawnX = playerRef.current.x + (Math.random() > 0.5 ? 1 : -1) * (spawnDist + Math.random() * 200);
    const mobX = Math.max(0, Math.min(spawnX, (SETTINGS.WORLD_WIDTH - 1) * SETTINGS.BLOCK_SIZE));
    const mobY = 0; 
    
    mobsRef.current.push({
      id: Math.random().toString(36).substr(2, 9),
      type: mobType,
      x: mobX,
      y: mobY,
      vx: 0,
      vy: 0,
      health: mobType === MobType.ZOMBIE ? 20 : 10,
      isGrounded: false,
      facing: 'right',
      lastHurt: 0,
    });
  };

  useEffect(() => {
    const update = () => {
      const world = worldRef.current;
      const player = playerRef.current;
      timeRef.current = (timeRef.current + 1) % 10000;
      const isNight = timeRef.current >= 5000;

      // Player Death Check
      if (player.health <= 0) {
        player.health = 20;
        const res = getSafeSpawn();
        player.x = res.x;
        player.y = res.y;
        player.vx = 0;
        player.vy = 0;
        setPlayerHealth(20);
      }

      // Player Movement
      const movingLeft = keysRef.current['a'] || keysRef.current['arrowleft'] || touchStateRef.current.left;
      const movingRight = keysRef.current['d'] || keysRef.current['arrowright'] || touchStateRef.current.right;
      const jumping = keysRef.current['w'] || keysRef.current[' '] || keysRef.current['arrowup'] || touchStateRef.current.jump;

      if (movingLeft) { player.vx = -SETTINGS.MOVE_SPEED; player.facing = 'left'; }
      else if (movingRight) { player.vx = SETTINGS.MOVE_SPEED; player.facing = 'right'; }
      else { player.vx *= SETTINGS.FRICTION; if (Math.abs(player.vx) < 0.1) player.vx = 0; }

      player.vy += SETTINGS.GRAVITY;
      if (player.vy > SETTINGS.MAX_FALL_SPEED) player.vy = SETTINGS.MAX_FALL_SPEED;
      if (jumping && player.isGrounded) { player.vy = SETTINGS.JUMP_STRENGTH; player.isGrounded = false; }

      const pW = SETTINGS.BLOCK_SIZE * 0.7;
      const pH = SETTINGS.BLOCK_SIZE * 1.8;

      if (checkBlockCollision(player.x + player.vx, player.y, pW, pH)) player.vx = 0; else player.x += player.vx;
      if (checkBlockCollision(player.x, player.y + player.vy, pW, pH)) { 
        if (player.vy > 0) player.isGrounded = true; 
        player.vy = 0; 
      } else { 
        player.y += player.vy; 
        player.isGrounded = false; 
      }

      player.x = Math.max(0, Math.min(player.x, (SETTINGS.WORLD_WIDTH - 1) * SETTINGS.BLOCK_SIZE));

      // Mob Spawning
      if (Math.random() < SETTINGS.MOB_SPAWN_CHANCE) spawnMob(isNight);

      // Mob Logic
      mobsRef.current = mobsRef.current.filter(m => {
        m.vy += SETTINGS.GRAVITY;
        if (m.vy > SETTINGS.MAX_FALL_SPEED) m.vy = SETTINGS.MAX_FALL_SPEED;

        const dx = player.x - m.x;
        const dy = player.y - m.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (m.type === MobType.ZOMBIE) {
          // Despawn/burn in day if exposed to sun (simplified: just despawn if distant)
          if (!isNight && dist > 800) return false;
          
          if (dist < 500) {
            m.vx = dx > 0 ? 1.5 : -1.5;
            m.facing = dx > 0 ? 'right' : 'left';
            // Jump over obstacles
            if (m.isGrounded && checkBlockCollision(m.x + m.vx * 10, m.y, SETTINGS.BLOCK_SIZE * 0.7, SETTINGS.BLOCK_SIZE * 1.7)) {
              m.vy = SETTINGS.JUMP_STRENGTH * 0.8;
            }
          } else {
            m.vx *= SETTINGS.FRICTION;
          }
          // Zombie Attack
          if (dist < 40 && Math.abs(dy) < 50 && Date.now() - player.lastHurt > 1000) {
            player.health -= 2;
            player.lastHurt = Date.now();
            setPlayerHealth(player.health);
            player.vx = dx > 0 ? -8 : 8; // Knockback
            player.vy = -3;
          }
        } else {
          // Pig logic: Wander
          if (Math.random() < 0.01) m.vx = (Math.random() - 0.5) * 2;
          m.facing = m.vx > 0 ? 'right' : 'left';
          if (m.isGrounded && checkBlockCollision(m.x + m.vx * 10, m.y, SETTINGS.BLOCK_SIZE * 0.7, SETTINGS.BLOCK_SIZE * 1.7)) {
            m.vy = SETTINGS.JUMP_STRENGTH * 0.8;
          }
        }

        const mW = m.type === MobType.PIG ? SETTINGS.BLOCK_SIZE * 1.1 : SETTINGS.BLOCK_SIZE * 0.7;
        const mH = m.type === MobType.PIG ? SETTINGS.BLOCK_SIZE * 0.8 : SETTINGS.BLOCK_SIZE * 1.7;

        if (checkBlockCollision(m.x + m.vx, m.y, mW, mH)) m.vx = 0; else m.x += m.vx;
        if (checkBlockCollision(m.x, m.y + m.vy, mW, mH)) {
          if (m.vy > 0) m.isGrounded = true;
          m.vy = 0;
        } else {
          m.y += m.vy;
          m.isGrounded = false;
        }

        return m.health > 0 && m.y < SETTINGS.WORLD_HEIGHT * SETTINGS.BLOCK_SIZE;
      });

      // Crafting Table Check
      const px = Math.floor((player.x + SETTINGS.BLOCK_SIZE * 0.4) / SETTINGS.BLOCK_SIZE);
      const py = Math.floor((player.y + SETTINGS.BLOCK_SIZE * 0.9) / SETTINGS.BLOCK_SIZE);
      let nearTable = false;
      for (let dy2 = -2; dy2 <= 2; dy2++) {
        for (let dx2 = -2; dx2 <= 2; dx2++) {
          const cy = py + dy2; const cx = px + dx2;
          if (cy >= 0 && cy < SETTINGS.WORLD_HEIGHT && cx >= 0 && cx < SETTINGS.WORLD_WIDTH) {
            if (world[cy][cx] === BlockType.CRAFTING_TABLE) { nearTable = true; break; }
          }
        }
        if (nearTable) break;
      }
      if (nearTable !== lastNearTableRef.current) {
        lastNearTableRef.current = nearTable;
        setIsNearCraftingTable(nearTable);
      }

      // Camera Follow
      const targetCamX = player.x - window.innerWidth / 2;
      const targetCamY = player.y - window.innerHeight / 2;
      cameraRef.current.x += (targetCamX - cameraRef.current.x) * 0.1;
      cameraRef.current.y += (targetCamY - cameraRef.current.y) * 0.1;

      // Update Mining
      if (miningRef.current) {
        const m = miningRef.current;
        const targetType = world[m.y][m.x];
        if (targetType === BlockType.AIR || targetType === BlockType.BEDROCK) {
          miningRef.current = null;
          updateMiningUI(0);
        } else {
          const blockData = BLOCKS[targetType];
          let hardness = blockData.hardness;
          const selectedItem = player.inventory[player.selectedSlot];
          
          if (blockData.toolRequired === 'pickaxe') {
            if (selectedItem.type === BlockType.STONE_PICKAXE) hardness /= 12;
            else if (selectedItem.type === BlockType.WOODEN_PICKAXE) hardness /= 6;
          } else if (blockData.toolRequired === 'axe') {
            if (selectedItem.type === BlockType.STONE_AXE) hardness /= 12;
            else if (selectedItem.type === BlockType.WOODEN_AXE) hardness /= 6;
          }

          const elapsed = Date.now() - m.startTime;
          const progress = Math.min(1, elapsed / hardness);
          if (progress >= 1) {
            world[m.y][m.x] = BlockType.AIR;
            addInventoryLogic(targetType);
            miningRef.current = null;
            updateMiningUI(0);
          } else {
            updateMiningUI(progress);
          }
        }
      }

      draw();
      requestRef.current = requestAnimationFrame(update);
    };

    const updateMiningUI = (progress: number) => {
      if (Math.abs(progress - lastMiningProgressRef.current) > 0.01 || progress === 0) {
        lastMiningProgressRef.current = progress;
        setMiningProgressUI(progress);
      }
    };

    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }

      const isNight = timeRef.current >= 5000;
      // Sky Gradient
      if (!isNight) {
        ctx.fillStyle = '#38bdf8';
      } else {
        ctx.fillStyle = '#0f172a';
      }
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const scrollX = cameraRef.current.x;
      const scrollY = cameraRef.current.y;
      const startCol = Math.max(0, Math.floor(scrollX / SETTINGS.BLOCK_SIZE));
      const endCol = Math.min(SETTINGS.WORLD_WIDTH - 1, Math.ceil((scrollX + canvas.width) / SETTINGS.BLOCK_SIZE));
      const startRow = Math.max(0, Math.floor(scrollY / SETTINGS.BLOCK_SIZE));
      const endRow = Math.min(SETTINGS.WORLD_HEIGHT - 1, Math.ceil((scrollY + canvas.height) / SETTINGS.BLOCK_SIZE));

      ctx.save();
      ctx.translate(-scrollX, -scrollY);

      // Render Blocks
      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const type = worldRef.current[y][x];
          if (type === BlockType.AIR) continue;
          const bx = x * SETTINGS.BLOCK_SIZE;
          const by = y * SETTINGS.BLOCK_SIZE;
          const size = SETTINGS.BLOCK_SIZE;

          ctx.fillStyle = BLOCK_COLORS[type];
          ctx.fillRect(bx, by, size, size);
          
          // Block details
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255,255,255,0.1)';
          ctx.strokeRect(bx, by, size, size);

          if (type === BlockType.GRASS) {
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(bx, by, size, size * 0.25);
          } else if (type === BlockType.CRAFTING_TABLE) {
             ctx.strokeStyle = '#451a03';
             ctx.lineWidth = 2;
             ctx.strokeRect(bx + 4, by + 4, size - 8, size - 8);
             ctx.fillStyle = '#92400e';
             ctx.fillRect(bx + 6, by + 6, size - 12, size - 12);
          }

          if (miningRef.current?.x === x && miningRef.current?.y === y) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(bx, by, size, size);
            // Crack effect
            ctx.strokeStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(bx + 2, by + 2); ctx.lineTo(bx + size - 2, by + size - 2);
            ctx.stroke();
          }
        }
      }

      // Render Mobs
      mobsRef.current.forEach(m => {
        ctx.save();
        ctx.translate(m.x, m.y);
        if (m.facing === 'left') {
          ctx.scale(-1, 1);
          ctx.translate(-(m.type === MobType.PIG ? SETTINGS.BLOCK_SIZE * 1.2 : SETTINGS.BLOCK_SIZE * 0.7), 0);
        }

        if (m.type === MobType.ZOMBIE) {
          // Body
          ctx.fillStyle = '#065f46'; // Green skin
          ctx.fillRect(0, 0, SETTINGS.BLOCK_SIZE * 0.7, SETTINGS.BLOCK_SIZE * 1.7);
          // Shirt
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(0, SETTINGS.BLOCK_SIZE * 0.5, SETTINGS.BLOCK_SIZE * 0.7, SETTINGS.BLOCK_SIZE * 0.6);
          // Pants
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(0, SETTINGS.BLOCK_SIZE * 1.1, SETTINGS.BLOCK_SIZE * 0.7, SETTINGS.BLOCK_SIZE * 0.6);
          // Arms (raised)
          ctx.fillStyle = '#065f46';
          ctx.fillRect(SETTINGS.BLOCK_SIZE * 0.6, SETTINGS.BLOCK_SIZE * 0.5, SETTINGS.BLOCK_SIZE * 0.4, SETTINGS.BLOCK_SIZE * 0.2);
        } else {
          // Pig
          ctx.fillStyle = '#fb923c'; // More orange-pink
          ctx.fillRect(0, SETTINGS.BLOCK_SIZE * 0.4, SETTINGS.BLOCK_SIZE * 1.2, SETTINGS.BLOCK_SIZE * 0.8);
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(0, 0, SETTINGS.BLOCK_SIZE * 0.6, SETTINGS.BLOCK_SIZE * 0.6); // Head
          ctx.fillStyle = '#000';
          ctx.fillRect(SETTINGS.BLOCK_SIZE * 0.4, SETTINGS.BLOCK_SIZE * 0.2, 4, 4); // Eye
        }
        
        if (Date.now() - m.lastHurt < 200) {
          ctx.fillStyle = 'rgba(255,0,0,0.5)';
          ctx.fillRect(-2, -2, SETTINGS.BLOCK_SIZE * 1.5, SETTINGS.BLOCK_SIZE * 2);
        }

        ctx.restore();
      });

      // Render Player (Detailed Steve)
      const p = playerRef.current;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.facing === 'left') {
        ctx.scale(-1, 1);
        ctx.translate(-SETTINGS.BLOCK_SIZE * 0.8, 0);
      }

      const pSize = SETTINGS.BLOCK_SIZE;
      // Head
      ctx.fillStyle = '#fca5a5'; // Skin
      ctx.fillRect(pSize * 0.1, 0, pSize * 0.6, pSize * 0.6);
      // Eyes
      ctx.fillStyle = '#fff'; ctx.fillRect(pSize * 0.45, pSize * 0.2, 5, 5);
      ctx.fillStyle = '#000'; ctx.fillRect(pSize * 0.55, pSize * 0.2, 2, 2);
      // Torso
      ctx.fillStyle = '#0ea5e9'; // Blue shirt
      ctx.fillRect(pSize * 0.1, pSize * 0.6, pSize * 0.6, pSize * 0.7);
      // Arms
      const armSwing = miningRef.current ? Math.sin(Date.now() * 0.02) * 0.5 : 0;
      ctx.save();
      ctx.translate(pSize * 0.4, pSize * 0.7);
      ctx.rotate(armSwing);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(0, 0, pSize * 0.2, pSize * 0.6);
      ctx.restore();
      // Legs
      ctx.fillStyle = '#1e3a8a'; // Dark blue pants
      ctx.fillRect(pSize * 0.1, pSize * 1.3, pSize * 0.6, pSize * 0.5);
      
      if (Date.now() - p.lastHurt < 500) {
        ctx.fillStyle = 'rgba(255,0,0,0.4)';
        ctx.fillRect(0, 0, pSize * 0.8, pSize * 1.8);
      }

      ctx.restore();
      ctx.restore();
    };

    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current);
  }, []);

  const addInventoryLogic = (type: BlockType) => {
    const inv = [...playerRef.current.inventory];
    const existing = inv.findIndex(i => i.type === type && i.count < 64);
    if (existing !== -1) {
      inv[existing] = { ...inv[existing], count: inv[existing].count + 1 };
    } else {
      const emptyHotbar = inv.slice(0, 9).findIndex(i => i.type === BlockType.AIR);
      if (emptyHotbar !== -1) {
        inv[emptyHotbar] = { type, count: 1 };
      } else {
        const emptyMain = inv.slice(9).findIndex(i => i.type === BlockType.AIR);
        if (emptyMain !== -1) inv[emptyMain + 9] = { type, count: 1 };
      }
    }
    playerRef.current.inventory = inv;
    setInventory(inv);
  };

  const handleInteraction = (clientX: number, clientY: number, modeOverride?: InteractionMode) => {
    const worldX = clientX + cameraRef.current.x;
    const worldY = clientY + cameraRef.current.y;
    const bx = Math.floor(worldX / SETTINGS.BLOCK_SIZE);
    const by = Math.floor(worldY / SETTINGS.BLOCK_SIZE);

    // Combat Check
    let hitMob = false;
    mobsRef.current.forEach(m => {
      const mx = m.x; const my = m.y;
      const mw = m.type === MobType.PIG ? SETTINGS.BLOCK_SIZE * 1.2 : SETTINGS.BLOCK_SIZE * 0.7;
      const mh = m.type === MobType.PIG ? SETTINGS.BLOCK_SIZE * 0.8 : SETTINGS.BLOCK_SIZE * 1.7;
      if (worldX > mx - 10 && worldX < mx + mw + 10 && worldY > my - 10 && worldY < my + mh + 10) {
        const dist = Math.sqrt(Math.pow(m.x - playerRef.current.x, 2) + Math.pow(m.y - playerRef.current.y, 2));
        if (dist < 150) {
          m.health -= 5;
          m.lastHurt = Date.now();
          m.vx = (m.x - playerRef.current.x) > 0 ? 6 : -6;
          m.vy = -4;
          hitMob = true;
        }
      }
    });
    if (hitMob) return;

    if (bx < 0 || bx >= SETTINGS.WORLD_WIDTH || by < 0 || by >= SETTINGS.WORLD_HEIGHT) return;

    const dx = (bx + 0.5) * SETTINGS.BLOCK_SIZE - (playerRef.current.x + SETTINGS.BLOCK_SIZE * 0.4);
    const dy = (by + 0.5) * SETTINGS.BLOCK_SIZE - (playerRef.current.y + SETTINGS.BLOCK_SIZE * 0.9);
    if (Math.sqrt(dx * dx + dy * dy) > SETTINGS.BLOCK_SIZE * 5) return;

    const mode = modeOverride || interactionMode;
    const selected = playerRef.current.inventory[playerRef.current.selectedSlot];

    if (mode === 'mine') {
      if (worldRef.current[by][bx] !== BlockType.AIR && worldRef.current[by][bx] !== BlockType.BEDROCK) {
        miningRef.current = { x: bx, y: by, startTime: Date.now() };
      }
    } else if (mode === 'place') {
      const unplaceable = [BlockType.STICK, BlockType.WOODEN_PICKAXE, BlockType.WOODEN_AXE, BlockType.STONE_PICKAXE, BlockType.STONE_AXE];
      if (worldRef.current[by][bx] === BlockType.AIR && selected.count > 0 && !unplaceable.includes(selected.type)) {
        // Simple collision check with player
        const pw = SETTINGS.BLOCK_SIZE * 0.7; const ph = SETTINGS.BLOCK_SIZE * 1.8;
        const bX = bx * SETTINGS.BLOCK_SIZE; const bY = by * SETTINGS.BLOCK_SIZE;
        const bS = SETTINGS.BLOCK_SIZE;
        if (!(bX < playerRef.current.x + pw && bX + bS > playerRef.current.x && bY < playerRef.current.y + ph && bY + bS > playerRef.current.y)) {
          worldRef.current[by][bx] = selected.type;
          const newInv = [...playerRef.current.inventory];
          newInv[playerRef.current.selectedSlot].count--;
          if (newInv[playerRef.current.selectedSlot].count <= 0) newInv[playerRef.current.selectedSlot].type = BlockType.AIR;
          playerRef.current.inventory = newInv;
          setInventory(newInv);
        }
      }
    }
  };

  const handleCraft = (recipe: any) => {
    if (recipe.requiresTable && !isNearCraftingTable) return;
    const hasItems = recipe.input.every((req: any) => playerRef.current.inventory.reduce((sum, i) => i.type === req.type ? sum + i.count : sum, 0) >= req.count);
    if (!hasItems) return;

    const inv = [...playerRef.current.inventory];
    const out = recipe.output;
    const existingIdx = inv.findIndex(i => i.type === out.type && i.count + out.count <= 64);
    const emptyIdx = inv.findIndex(i => i.type === BlockType.AIR);
    if (existingIdx === -1 && emptyIdx === -1) return;

    recipe.input.forEach((req: any) => {
      let rem = req.count;
      for (let i = 0; i < inv.length && rem > 0; i++) {
        if (inv[i].type === req.type) {
          const take = Math.min(inv[i].count, rem);
          inv[i].count -= take;
          if (inv[i].count <= 0) inv[i].type = BlockType.AIR;
          rem -= take;
        }
      }
    });

    const fIdx = inv.findIndex(i => i.type === out.type && i.count + out.count <= 64);
    if (fIdx !== -1) inv[fIdx].count += out.count;
    else {
      const eIdx = inv.findIndex(i => i.type === BlockType.AIR);
      if (eIdx !== -1) inv[eIdx] = { type: out.type, count: out.count };
    }
    playerRef.current.inventory = inv;
    setInventory(inv);
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none touch-none bg-black">
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full"
        onMouseDown={(e) => handleInteraction(e.clientX, e.clientY, e.button === 0 ? 'mine' : 'place')}
        onTouchStart={(e) => { if (e.touches.length === 1) handleInteraction(e.touches[0].clientX, e.touches[0].clientY); }}
        onMouseUp={() => { miningRef.current = null; setMiningProgressUI(0); }}
        onTouchEnd={() => { miningRef.current = null; setMiningProgressUI(0); }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Mobile Controls (Visible) */}
      <div className="fixed bottom-8 left-8 z-50 flex gap-4 md:hidden pointer-events-none">
        <div className="w-16 h-16 bg-[#c6c6c6] border-4 border-[#373737] flex items-center justify-center pointer-events-auto active:scale-90 transition-transform shadow-xl"
          onTouchStart={() => touchStateRef.current.left = true} onTouchEnd={() => touchStateRef.current.left = false}>
          <i className="fa-solid fa-chevron-left text-[#373737] text-2xl"></i>
        </div>
        <div className="w-16 h-16 bg-[#c6c6c6] border-4 border-[#373737] flex items-center justify-center pointer-events-auto active:scale-90 transition-transform shadow-xl"
          onTouchStart={() => touchStateRef.current.right = true} onTouchEnd={() => touchStateRef.current.right = false}>
          <i className="fa-solid fa-chevron-right text-[#373737] text-2xl"></i>
        </div>
      </div>

      <div className="fixed bottom-8 right-8 z-50 flex flex-col gap-4 items-end md:hidden pointer-events-none">
        <div className={`w-16 h-16 bg-[#c6c6c6] border-4 border-[#373737] flex items-center justify-center pointer-events-auto active:scale-90 transition-all shadow-xl ${interactionMode === 'mine' ? 'text-orange-600' : 'text-green-600'}`}
          onClick={() => setInteractionMode(p => p === 'mine' ? 'place' : 'mine')}>
          <i className={`fa-solid ${interactionMode === 'mine' ? 'fa-hammer' : 'fa-cube'} text-2xl`}></i>
        </div>
        <div className="w-20 h-20 bg-[#c6c6c6] border-4 border-[#373737] flex items-center justify-center pointer-events-auto active:scale-90 transition-transform shadow-2xl"
          onTouchStart={(e) => { e.preventDefault(); touchStateRef.current.jump = true; }} onTouchEnd={() => touchStateRef.current.jump = false}>
          <i className="fa-solid fa-arrow-up text-[#373737] text-3xl"></i>
        </div>
      </div>

      {/* HUD */}
      <div className="fixed top-4 left-4 z-40 flex gap-2">
        {Array.from({ length: 10 }).map((_, i) => (
          <i key={i} className={`fa-solid fa-heart ${i < playerHealth / 2 ? 'text-red-500' : 'text-gray-900'} drop-shadow-md text-lg`}></i>
        ))}
      </div>

      <div className="fixed top-4 right-4 z-50">
         <div onClick={() => setShowInventory(true)} className="w-14 h-14 bg-[#c6c6c6] border-4 border-[#373737] flex items-center justify-center cursor-pointer shadow-xl hover:brightness-110 active:scale-95 transition-all">
            <i className="fa-solid fa-briefcase text-[#373737] text-xl"></i>
         </div>
      </div>

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex bg-[#373737]/60 p-1 rounded-lg border-2 border-white/30 backdrop-blur-sm">
        {inventory.slice(0, 9).map((slot, i) => (
          <InventorySlot key={i} type={slot.type} count={slot.count} isSelected={selectedSlot === i} onClick={() => { setSelectedSlot(i); playerRef.current.selectedSlot = i; }} />
        ))}
      </div>

      {/* Mining Bar */}
      {miningProgressUI > 0 && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 w-48 h-4 bg-black/50 border-2 border-white/40 p-0.5 rounded-full overflow-hidden z-50">
            <div className="h-full bg-yellow-400 transition-all duration-75" style={{ width: `${miningProgressUI * 100}%` }} />
        </div>
      )}

      {/* Inventory Modal */}
      {showInventory && (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 backdrop-blur-md" onClick={() => setShowInventory(false)}>
            <div className="bg-[#c6c6c6] p-6 border-4 border-[#373737] w-full max-w-4xl relative shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col md:flex-row gap-6 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                <button onClick={() => setShowInventory(false)} className="absolute -top-12 -right-0 text-white hover:text-red-500 transition-colors"><i className="fa-solid fa-circle-xmark text-4xl"></i></button>
                
                <div className="flex-1">
                  <h2 className="text-[#373737] text-xs mb-4 flex justify-between">STORAGE <span className="opacity-50">3x9</span></h2>
                  <div className="grid grid-cols-9 gap-1 mb-6">
                    {inventory.slice(9, 36).map((slot, i) => <InventorySlot key={i + 9} size="sm" type={slot.type} count={slot.count} />)}
                  </div>
                  <h2 className="text-[#373737] text-xs mb-2">HOTBAR</h2>
                  <div className="grid grid-cols-9 gap-1">
                    {inventory.slice(0, 9).map((slot, i) => <InventorySlot key={i} size="sm" type={slot.type} count={slot.count} isSelected={selectedSlot === i} />)}
                  </div>
                </div>

                <div className="w-full md:w-80 flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-[#373737] text-xs">CRAFTING</h2>
                    {isNearCraftingTable && <span className="bg-green-600 text-white text-[8px] px-2 py-0.5 rounded-full animate-pulse border-2 border-green-800">STATION ACTIVE</span>}
                  </div>
                  <div className="flex gap-1 mb-2">
                    {['Logistics', 'Tools', 'Blocks'].map(t => (
                      <button key={t} onClick={() => setCraftingTab(t as any)} className={`px-2 py-2 text-[8px] border-2 font-bold flex-1 transition-all ${craftingTab === t ? 'bg-[#373737] text-white border-black' : 'bg-[#8B8B8B] text-[#373737] border-transparent hover:bg-[#a0a0a0]'}`}>{t}</button>
                    ))}
                  </div>
                  <div className="bg-[#8B8B8B] border-4 border-[#373737] p-2 overflow-y-auto max-h-[350px] flex flex-col gap-2 no-scrollbar shadow-inner">
                    {CRAFTING_RECIPES.filter(r => r.category === craftingTab).map((recipe, idx) => {
                      const canCraft = recipe.input.every((req: any) => playerRef.current.inventory.reduce((sum, i) => i.type === req.type ? sum + i.count : sum, 0) >= req.count) && (!recipe.requiresTable || isNearCraftingTable);
                      return (
                        <div key={idx} className={`p-3 bg-[#c6c6c6] border-2 border-[#373737] flex items-center justify-between transition-all ${!canCraft ? 'opacity-40 grayscale' : 'hover:border-white'}`}>
                          <div className="flex items-center gap-2">
                            <div className="flex -space-x-1">
                              {recipe.input.map((inp, ii) => <div key={ii} className="w-4 h-4 border border-black shadow-sm" style={{ backgroundColor: BLOCK_COLORS[inp.type] }} />)}
                            </div>
                            <i className="fa-solid fa-arrow-right text-[10px] text-[#373737]"></i>
                            <InventorySlot size="sm" type={recipe.output.type} count={recipe.output.count} />
                          </div>
                          <button onClick={() => handleCraft(recipe)} disabled={!canCraft} className={`px-3 py-1 text-[8px] font-bold border-2 ${canCraft ? 'bg-green-600 border-green-800 text-white hover:brightness-110 active:scale-95' : 'bg-gray-500 border-gray-700 text-gray-300'}`}>CRAFT</button>
                        </div>
                      );
                    })}
                    {CRAFTING_RECIPES.filter(r => r.category === craftingTab).length === 0 && (
                      <div className="text-center text-[#373737] text-[10px] py-10 opacity-50">Empty category</div>
                    )}
                  </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;
