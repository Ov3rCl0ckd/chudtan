import React from 'react';
import { CityStyle, HouseStyle, PLAYER_COLOR_HEX, PlayerColor } from '@catan/shared';

interface PieceProps {
  color: PlayerColor;
  style?: HouseStyle | CityStyle;
}

/**
 * 16-bit pixel art Settlement (House) styles centered at (0, 0) for BoardSVG & Lobby previews.
 */
export const HousePieceSVG: React.FC<{ color: PlayerColor; style?: HouseStyle }> = ({
  color,
  style = 'classic',
}) => {
  const fill = PLAYER_COLOR_HEX[color].fill;
  const stroke = PLAYER_COLOR_HEX[color].stroke;

  if (style === 'cabin') {
    // Cozy Log Cabin with tall chimney & wood-beam stripes
    return (
      <g shapeRendering="crispEdges">
        <rect x="-15" y="-5" width="30" height="18" fill="#0c0a09" />
        <rect x="-12" y="-11" width="24" height="6" fill="#0c0a09" />
        <rect x="-7" y="-15" width="14" height="4" fill="#0c0a09" />
        {/* Stone Chimney + Smoke Puff */}
        <rect x="7" y="-17" width="6" height="10" fill="#78716c" />
        <rect x="8" y="-21" width="4" height="3" fill="#e7e5e4" opacity={0.8} />
        {/* Log Cabin Walls */}
        <rect x="-12" y="-3" width="24" height="13" fill={fill} />
        {/* Horizontal log grooves */}
        <rect x="-12" y="1" width="24" height="2" fill={stroke} opacity={0.55} />
        <rect x="-12" y="6" width="24" height="2" fill={stroke} opacity={0.55} />
        {/* Overhanging Timber Roof */}
        <rect x="-14" y="-6" width="28" height="4" fill="#92400e" />
        <rect x="-10" y="-10" width="20" height="4" fill="#b45309" />
        <rect x="-5" y="-13" width="10" height="3" fill="#d97706" />
        {/* Door & Glowing Window */}
        <rect x="-2" y="3" width="5" height="7" fill="#451a03" />
        <rect x="-9" y="0" width="4" height="4" fill="#fef08a" />
      </g>
    );
  }

  if (style === 'pagoda') {
    // Curved Tiered Pagoda with upturned eaves & golden spire
    return (
      <g shapeRendering="crispEdges">
        <rect x="-14" y="-2" width="28" height="15" fill="#0c0a09" />
        <rect x="-16" y="-6" width="32" height="5" fill="#0c0a09" />
        <rect x="-12" y="-12" width="24" height="6" fill="#0c0a09" />
        <rect x="-5" y="-18" width="10" height="6" fill="#0c0a09" />
        {/* Golden Spire */}
        <rect x="-1" y="-20" width="2" height="5" fill="#facc15" />
        {/* Lower Wall */}
        <rect x="-10" y="0" width="20" height="10" fill={fill} />
        {/* Lower Swept Roof */}
        <rect x="-15" y="-4" width="30" height="4" fill={fill} />
        <rect x="-15" y="-6" width="4" height="2" fill="#facc15" />
        <rect x="11" y="-6" width="4" height="2" fill="#facc15" />
        {/* Upper Tier & Roof */}
        <rect x="-7" y="-9" width="14" height="5" fill="#fef3c7" opacity={0.9} />
        <rect x="-11" y="-12" width="22" height="3" fill={fill} />
        <rect x="-5" y="-15" width="10" height="3" fill={fill} />
        {/* Doorway */}
        <rect x="-3" y="3" width="6" height="7" fill="#292524" />
        <rect x="-8" y="3" width="3" height="4" fill="#fef08a" />
        <rect x="5" y="3" width="3" height="4" fill="#fef08a" />
      </g>
    );
  }

  if (style === 'igloo') {
    // Arched Pixel Dome / Igloo with frost blocks
    return (
      <g shapeRendering="crispEdges">
        <rect x="-15" y="-2" width="30" height="15" fill="#0c0a09" />
        <rect x="-13" y="-8" width="26" height="7" fill="#0c0a09" />
        <rect x="-9" y="-13" width="18" height="6" fill="#0c0a09" />
        <rect x="-5" y="-15" width="10" height="3" fill="#0c0a09" />
        {/* Dome Body */}
        <rect x="-12" y="0" width="24" height="10" fill={fill} />
        <rect x="-10" y="-6" width="20" height="7" fill={fill} />
        <rect x="-7" y="-11" width="14" height="6" fill={fill} />
        <rect x="-3" y="-13" width="6" height="3" fill="#ffffff" opacity={0.35} />
        {/* Ice/Stone Block Lines */}
        <rect x="-10" y="-1" width="20" height="2" fill="#ffffff" opacity={0.25} />
        <rect x="-7" y="-6" width="14" height="2" fill="#ffffff" opacity={0.25} />
        {/* Tunnel Entrance */}
        <rect x="-5" y="2" width="10" height="8" fill="#0c0a09" />
        <rect x="-3" y="4" width="6" height="6" fill="#fef08a" />
      </g>
    );
  }

  if (style === 'tent') {
    // Peaked Viking / Nomad Tent with crossed ridge poles
    return (
      <g shapeRendering="crispEdges">
        {/* Crossed top poles */}
        <rect x="-5" y="-18" width="3" height="6" fill="#a16207" />
        <rect x="2" y="-18" width="3" height="6" fill="#a16207" />
        {/* Silhouette */}
        <rect x="-15" y="1" width="30" height="12" fill="#0c0a09" />
        <rect x="-12" y="-5" width="24" height="7" fill="#0c0a09" />
        <rect x="-8" y="-10" width="16" height="6" fill="#0c0a09" />
        <rect x="-4" y="-15" width="8" height="6" fill="#0c0a09" />
        {/* Tent Canvas */}
        <rect x="-12" y="2" width="24" height="8" fill={fill} />
        <rect x="-9" y="-3" width="18" height="6" fill={fill} />
        <rect x="-5" y="-8" width="10" height="6" fill={fill} />
        <rect x="-2" y="-13" width="4" height="6" fill={fill} />
        {/* Decorative Stripe */}
        <rect x="-10" y="0" width="20" height="2" fill="#facc15" />
        {/* Open Tent Flap */}
        <rect x="-4" y="3" width="8" height="7" fill="#1c1917" />
        <rect x="-2" y="5" width="4" height="5" fill="#fbbf24" />
      </g>
    );
  }

  // Default: 'classic' Cottage
  return (
    <g shapeRendering="crispEdges">
      <rect x="-14" y="-4" width="28" height="17" fill="#0c0a09" />
      <rect x="-10" y="-10" width="20" height="6" fill="#0c0a09" />
      <rect x="-6" y="-15" width="12" height="5" fill="#0c0a09" />
      {/* Chimney */}
      <rect x="6" y="-15" width="5" height="8" fill="#57534e" />
      {/* House Body */}
      <rect x="-11" y="-2" width="22" height="12" fill={fill} />
      {/* Stepped Roof */}
      <rect x="-12" y="-5" width="24" height="4" fill="#ffffff" opacity={0.25} />
      <rect x="-8" y="-9" width="16" height="5" fill={fill} />
      <rect x="-4" y="-13" width="8" height="4" fill={fill} />
      {/* Pixel Door & Window */}
      <rect x="-2" y="3" width="5" height="7" fill="#451a03" />
      <rect x="-8" y="1" width="4" height="4" fill="#fef08a" />
    </g>
  );
};

/**
 * 16-bit pixel art City styles centered at (0, 0) for BoardSVG & Lobby previews.
 */
export const CityPieceSVG: React.FC<{ color: PlayerColor; style?: CityStyle }> = ({
  color,
  style = 'castle',
}) => {
  const fill = PLAYER_COLOR_HEX[color].fill;
  const stroke = PLAYER_COLOR_HEX[color].stroke;

  if (style === 'skyscraper') {
    // Modern Twin-Tower Pixel Skyscraper with antenna & glowing office windows
    return (
      <g shapeRendering="crispEdges">
        {/* Silhouette */}
        <rect x="-18" y="-14" width="17" height="28" fill="#0c0a09" />
        <rect x="-2" y="-23" width="19" height="37" fill="#0c0a09" />
        {/* Antenna */}
        <rect x="6" y="-28" width="3" height="6" fill="#e2e8f0" />
        <rect x="6" y="-29" width="3" height="2" fill="#ef4444" />
        {/* Left Tower */}
        <rect x="-15" y="-11" width="12" height="22" fill={fill} />
        <rect x="-15" y="-11" width="12" height="3" fill="#ffffff" opacity={0.25} />
        {/* Right Tall Tower */}
        <rect x="1" y="-20" width="13" height="31" fill={fill} />
        <rect x="1" y="-20" width="13" height="3" fill="#ffffff" opacity={0.3} />
        {/* Glowing Pixel Window Grid */}
        <rect x="-13" y="-6" width="3" height="3" fill="#fef08a" />
        <rect x="-8" y="-6" width="3" height="3" fill="#bae6fd" />
        <rect x="-13" y="-1" width="3" height="3" fill="#bae6fd" />
        <rect x="-8" y="-1" width="3" height="3" fill="#fef08a" />
        <rect x="-13" y="4" width="3" height="3" fill="#fef08a" />
        <rect x="-8" y="4" width="3" height="3" fill="#fef08a" />
        <rect x="3" y="-15" width="3" height="3" fill="#fef08a" />
        <rect x="9" y="-15" width="3" height="3" fill="#bae6fd" />
        <rect x="3" y="-10" width="3" height="3" fill="#bae6fd" />
        <rect x="9" y="-10" width="3" height="3" fill="#fef08a" />
        <rect x="3" y="-5" width="3" height="3" fill="#fef08a" />
        <rect x="9" y="-5" width="3" height="3" fill="#fef08a" />
        <rect x="3" y="0" width="3" height="3" fill="#bae6fd" />
        <rect x="9" y="0" width="3" height="3" fill="#fef08a" />
        {/* Entrance */}
        <rect x="5" y="5" width="5" height="6" fill="#1e293b" />
      </g>
    );
  }

  if (style === 'cathedral') {
    // Twin-Spire Cathedral with rose window & gold crosses
    return (
      <g shapeRendering="crispEdges">
        {/* Silhouette */}
        <rect x="-18" y="-8" width="36" height="22" fill="#0c0a09" />
        <rect x="-16" y="-22" width="11" height="16" fill="#0c0a09" />
        <rect x="5" y="-22" width="11" height="16" fill="#0c0a09" />
        {/* Main Nave */}
        <rect x="-15" y="-5" width="30" height="16" fill={fill} />
        {/* Left & Right Spires */}
        <rect x="-13" y="-18" width="6" height="16" fill={fill} />
        <rect x="-11" y="-23" width="2" height="6" fill="#facc15" />
        <rect x="7" y="-18" width="6" height="16" fill={fill} />
        <rect x="9" y="-23" width="2" height="6" fill="#facc15" />
        {/* Stained Glass Rose Window */}
        <rect x="-4" y="-4" width="8" height="8" fill="#1e1b4b" />
        <rect x="-2" y="-2" width="4" height="4" fill="#f472b6" />
        <rect x="-1" y="-1" width="2" height="2" fill="#fef08a" />
        {/* Arched Door */}
        <rect x="-3" y="5" width="6" height="6" fill="#292524" />
      </g>
    );
  }

  if (style === 'citadel') {
    // Shogun Keep: Multi-tiered fortress with golden roof fins
    return (
      <g shapeRendering="crispEdges">
        {/* Stone Base */}
        <rect x="-19" y="2" width="38" height="12" fill="#0c0a09" />
        <rect x="-16" y="4" width="32" height="8" fill="#57534e" />
        {/* Mid Tier */}
        <rect x="-17" y="-8" width="34" height="11" fill="#0c0a09" />
        <rect x="-14" y="-5" width="28" height="8" fill={fill} />
        <rect x="-18" y="-8" width="36" height="3" fill={stroke} />
        {/* Top Tier */}
        <rect x="-12" y="-18" width="24" height="11" fill="#0c0a09" />
        <rect x="-9" y="-15" width="18" height="8" fill="#f8fafc" />
        <rect x="-13" y="-18" width="26" height="4" fill={fill} />
        <rect x="-7" y="-22" width="14" height="4" fill={fill} />
        {/* Golden Shachihoko Roof Finials */}
        <rect x="-8" y="-25" width="3" height="3" fill="#facc15" />
        <rect x="5" y="-25" width="3" height="3" fill="#facc15" />
        {/* Windows & Gate */}
        <rect x="-5" y="-13" width="3" height="4" fill="#0c0a09" />
        <rect x="2" y="-13" width="3" height="4" fill="#0c0a09" />
        <rect x="-3" y="5" width="6" height="7" fill="#1c1917" />
      </g>
    );
  }

  if (style === 'pyramid') {
    // Stepped Ziggurat / Golden-Capped Temple
    return (
      <g shapeRendering="crispEdges">
        {/* Silhouette */}
        <rect x="-19" y="2" width="38" height="12" fill="#0c0a09" />
        <rect x="-15" y="-5" width="30" height="8" fill="#0c0a09" />
        <rect x="-11" y="-12" width="22" height="8" fill="#0c0a09" />
        <rect x="-7" y="-19" width="14" height="8" fill="#0c0a09" />
        {/* Stepped Tiers */}
        <rect x="-16" y="4" width="32" height="8" fill={fill} />
        <rect x="-12" y="-3" width="24" height="7" fill={fill} />
        <rect x="-8" y="-10" width="16" height="7" fill={fill} />
        {/* Golden Capstone */}
        <rect x="-5" y="-17" width="10" height="7" fill="#facc15" />
        <rect x="-3" y="-16" width="6" height="2" fill="#fef08a" />
        {/* Central Grand Staircase */}
        <rect x="-3" y="-9" width="6" height="21" fill={stroke} />
        <rect x="-2" y="-7" width="4" height="2" fill="#fef08a" />
        <rect x="-2" y="-2" width="4" height="2" fill="#fef08a" />
        <rect x="-2" y="3" width="4" height="2" fill="#fef08a" />
        <rect x="-2" y="8" width="4" height="4" fill="#1c1917" />
      </g>
    );
  }

  // Default: 'castle'
  return (
    <g shapeRendering="crispEdges">
      <rect x="-18" y="-6" width="36" height="20" fill="#0c0a09" />
      <rect x="-4" y="-20" width="22" height="16" fill="#0c0a09" />
      {/* Main Keep */}
      <rect x="-15" y="-3" width="30" height="14" fill={fill} />
      {/* Tall Tower */}
      <rect x="-1" y="-17" width="16" height="28" fill={fill} />
      {/* Battlements */}
      <rect x="-16" y="-8" width="5" height="5" fill={fill} />
      <rect x="-8" y="-8" width="5" height="5" fill={fill} />
      <rect x="-2" y="-21" width="5" height="5" fill={fill} />
      <rect x="5" y="-21" width="5" height="5" fill={fill} />
      <rect x="12" y="-21" width="5" height="5" fill={fill} />
      {/* Glowing Pixel Windows & Gate */}
      <rect x="-11" y="1" width="5" height="6" fill="#fef08a" />
      <rect x="4" y="-12" width="5" height="6" fill="#fef08a" />
      <rect x="4" y="2" width="6" height="9" fill="#292524" />
    </g>
  );
};

export type { PieceProps };
