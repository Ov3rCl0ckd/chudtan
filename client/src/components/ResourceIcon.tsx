import React from 'react';
import { PortType, ResourceType } from '@catan/shared';

interface ResourceIconProps {
  type: ResourceType | PortType;
  className?: string;
}

const RESOURCE_ICON_PNG: Partial<Record<ResourceType | PortType, string>> = {
  wood: '/assets/icons/wood.png?v=2',
  brick: '/assets/icons/brick.png?v=2',
  sheep: '/assets/icons/sheep.png?v=2',
  wheat: '/assets/icons/wheat.png?v=2',
  ore: '/assets/icons/ore.png?v=2',
};

/** Renders dedicated 16-bit transparent pixel-art item PNG icons (tree, bricks, sheep, wheat, ore) */
export const ResourceIcon: React.FC<ResourceIconProps> = ({ type, className = 'w-6 h-6' }) => {
  const src = RESOURCE_ICON_PNG[type];
  if (src) {
    return (
      <img
        src={src}
        alt={type}
        draggable={false}
        className={`${className} object-contain`}
        style={{ imageRendering: 'pixelated' }}
      />
    );
  }

  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <rect x="7" y="2" width="2" height="2" fill="#fbbf24" />
      <rect x="7" y="4" width="2" height="9" fill="#f59e0b" />
      <rect x="4" y="6" width="8" height="2" fill="#fbbf24" />
      <rect x="3" y="10" width="2" height="3" fill="#f59e0b" />
      <rect x="11" y="10" width="2" height="3" fill="#f59e0b" />
      <rect x="5" y="12" width="6" height="2" fill="#fbbf24" />
    </svg>
  );
};
