
import React from 'react';
import { BlockType } from '../types';
import { BLOCK_COLORS, BLOCKS } from '../constants';

interface InventorySlotProps {
  type: BlockType | null;
  count: number;
  isSelected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  showLabel?: boolean;
}

const InventorySlot: React.FC<InventorySlotProps> = ({ 
  type, 
  count, 
  isSelected, 
  size = 'md', 
  onClick,
  showLabel = false 
}) => {
  const renderItem = () => {
    if (!type || type === BlockType.AIR) return null;

    if (type === BlockType.STICK) {
      return <div className="w-1 h-3/4 bg-amber-800 rotate-45 rounded-full shadow-sm" />;
    }
    
    if (type === BlockType.WOODEN_PICKAXE || type === BlockType.STONE_PICKAXE) {
      const toolColor = type === BlockType.WOODEN_PICKAXE ? 'bg-amber-700' : 'bg-gray-400';
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute w-1 h-[70%] bg-amber-900 rounded-sm rotate-0" />
          <div className={`absolute top-[20%] w-[70%] h-1.5 ${toolColor} rounded-full`} style={{ borderRadius: '40% 40% 10% 10%' }} />
        </div>
      );
    }
    
    if (type === BlockType.WOODEN_AXE || type === BlockType.STONE_AXE) {
      const toolColor = type === BlockType.WOODEN_AXE ? 'bg-amber-700' : 'bg-gray-400';
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute w-1 h-[70%] bg-amber-900 rounded-sm" />
          <div className={`absolute top-[15%] left-1/2 w-1/2 h-1/2 ${toolColor} rounded-tr-lg rounded-br-sm`} />
        </div>
      );
    }

    if (type === BlockType.CHEST) {
      return (
        <div className="w-3/4 h-3/4 bg-amber-900 border-2 border-amber-950 flex flex-col items-center pt-1">
          <div className="w-full h-1 bg-amber-950 opacity-50" />
          <div className="w-1.5 h-1.5 bg-gray-300 mt-1 border border-black" />
        </div>
      );
    }

    return (
      <div 
        className="w-[70%] h-[70%]" 
        style={{ 
          backgroundColor: BLOCK_COLORS[type], 
          boxShadow: 'inset 2px 2px 0 rgba(255,255,255,0.2), 2px 2px 0 rgba(0,0,0,0.2)' 
        }}
      />
    );
  };

  const isTool = [
    BlockType.WOODEN_PICKAXE, 
    BlockType.STONE_PICKAXE, 
    BlockType.WOODEN_AXE, 
    BlockType.STONE_AXE
  ].includes(type as any);

  const dimensionClasses = {
    sm: 'w-10 h-10',
    md: 'w-12 h-12',
    lg: 'w-16 h-16'
  };

  return (
    <div
      onClick={onClick}
      title={type ? BLOCKS[type].name : ''}
      className={`
        ${dimensionClasses[size]} flex items-center justify-center border-4 
        ${isSelected ? 'border-white bg-[#8B8B8B]' : 'border-[#373737] bg-[#8B8B8B]'} 
        relative cursor-pointer hover:bg-[#A0A0A0] transition-all active:brightness-90
        shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.4),inset_2px_2px_0_rgba(255,255,255,0.4)]
      `}
    >
      {renderItem()}
      {type !== null && type !== BlockType.AIR && !isTool && (
        <span className="absolute bottom-0.5 right-1 text-[8px] text-white font-bold pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
          {count}
        </span>
      )}
      {showLabel && type && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black/80 text-white text-[7px] px-1 py-0.5 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50 transition-opacity">
          {BLOCKS[type].name}
        </div>
      )}
    </div>
  );
};

export default InventorySlot;
