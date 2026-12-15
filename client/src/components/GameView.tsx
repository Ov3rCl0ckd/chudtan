import React, { useEffect, useRef, useState } from 'react';
import {
  BUILD_COSTS,
  DevCardType,
  DrawStroke,
  GameState,
  MAP_DEFINITIONS,
  MatchRecord,
  PLAYER_COLOR_HEX,
  RESOURCES,
  ResourceMap,
  ResourceType,
  TEAMS,
  boardHasSea,
  emptyResources,
  getTeamVpTarget,
  getTeammates,
  hasResources,
  hasTeamResources,
  totalResources,
} from '@catan/shared';
import {
  Anchor,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  Dices,
  Eye,
  Flag,
  Handshake,
  Home,
  LogOut,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Route,
  ScrollText,
  Send,
  SkipForward,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BoardSVG, BuildMode } from './BoardSVG';
import { ResourceIcon } from './ResourceIcon';
import { RobberModals } from './RobberModals';
import { TradeModal } from './TradeModal';
import { VictoryModal } from './VictoryModal';
import { RESOURCE_META } from '../lib/uiHelpers';
import { getMapTheme } from '../lib/mapThemes';
import { sound } from '../lib/sound';

interface GameViewProps {
  state: GameState;
  myPlayerId: string;
  matchRecord: MatchRecord | null;
  onPlaceSetupSettlement: (vertexId: string) => void;
  onPlaceSetupRoad: (edgeId: string) => void;
  onRollDice: () => void;
  onDiscard: (cards: ResourceMap) => void;
  onPickGold: (picks: ResourceMap) => void;
  onMoveRobber: (hexId: string) => void;
  onSteal: (targetId: string) => void;
  onBuildRoad: (edgeId: string) => void;
  onBuildBoat: (edgeId: string) => void;
  onBuildSettlement: (vertexId: string) => void;
  onBuildCity: (vertexId: string) => void;
  onBuyDevCard: () => void;
  onPlayDevCard: (
    cardType: Exclude<DevCardType, 'victory_point'>,
    payload?: { resource?: ResourceType; r1?: ResourceType; r2?: ResourceType }
  ) => void;
  onBankTrade: (give: ResourceType, receive: ResourceType) => void;
  onBankTradeBundle: (offering: ResourceMap, requesting: ResourceMap) => void;
  onCreateTrade: (
    offering: ResourceMap,
    requesting: ResourceMap,
    toPlayerId?: string | null,
    offeringAny?: number,
    requestingAny?: number
  ) => void;
  onAcceptTrade: (tradeId: string) => void;
  onConfirmTrade: (tradeId: string, partnerId: string) => void;
  onDeclineTrade: (tradeId: string) => void;
  onCancelTrade: (tradeId: string) => void;
  onEndTurn: () => void;
  onForfeit: (recipientId: string | null) => void;
  onShareTeamResources: (toPlayerId: string, cards: Partial<ResourceMap>) => void;
  onConvertWildcard: (resource: ResourceType) => void;
  drawStrokes?: DrawStroke[];
  onDrawStroke?: (stroke: { id: string; color: string; points: Array<{ x: number; y: number }> }) => void;
  onClearDrawings?: () => void;
  onSendChat: (text: string) => void;
  onRematch: () => void;
  onLeave: () => void;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
}

const DEV_CARD_META: Record<
  DevCardType,
  { label: string; shortLabel: string; desc: string; header: string; face: string; ring: string; countBg: string; png: string }
> = {
  knight: {
    label: 'Knight',
    shortLabel: 'Knight',
    desc: 'Move the Robber to any hex & steal 1 random card from an adjacent opponent. Counts toward Largest Army (3+ Knights = +2 VP). Playable before or after rolling!',
    header: 'bg-rose-700',
    face: 'bg-[#fce8eb]',
    ring: 'border-rose-700',
    countBg: 'bg-rose-800 text-rose-50',
    png: '/assets/dev/knight.png',
  },
  victory_point: {
    label: 'Victory Point',
    shortLabel: '+1 VP',
    desc: 'Worth +1 hidden Victory Point immediately. Kept secret from opponents until you reach the VP goal on your turn!',
    header: 'bg-amber-600',
    face: 'bg-[#fef6dc]',
    ring: 'border-amber-600',
    countBg: 'bg-amber-800 text-amber-50',
    png: '/assets/dev/victory_point.png',
  },
  road_building: {
    label: 'Road Building',
    shortLabel: 'Roads',
    desc: 'Immediately build 2 free roads on any legal spots on the board. Great for claiming Longest Road!',
    header: 'bg-sky-700',
    face: 'bg-[#e6f3fb]',
    ring: 'border-sky-700',
    countBg: 'bg-sky-800 text-sky-50',
    png: '/assets/dev/road_building.png',
  },
  year_of_plenty: {
    label: 'Year of Plenty',
    shortLabel: 'Plenty',
    desc: 'Take any 2 free resource cards of your choice directly from the Bank and use them this turn.',
    header: 'bg-emerald-700',
    face: 'bg-[#e6f4ea]',
    ring: 'border-emerald-700',
    countBg: 'bg-emerald-800 text-emerald-50',
    png: '/assets/dev/year_of_plenty.png',
  },
  monopoly: {
    label: 'Monopoly',
    shortLabel: 'Monop',
    desc: 'Choose 1 resource type — every other player must hand over ALL cards of that resource to you!',
    header: 'bg-purple-700',
    face: 'bg-[#f1e6fb]',
    ring: 'border-purple-700',
    countBg: 'bg-purple-800 text-purple-50',
    png: '/assets/dev/monopoly.png',
  },
};

const CARD_THEMES: Record<ResourceType, { header: string; face: string; ring: string; countBg: string }> = {
  wood:  { header: 'bg-emerald-700', face: 'bg-[#e6f4ea]', ring: 'border-emerald-700', countBg: 'bg-emerald-800 text-emerald-50' },
  brick: { header: 'bg-orange-700',  face: 'bg-[#fdece4]', ring: 'border-orange-700',  countBg: 'bg-orange-800 text-orange-50' },
  sheep: { header: 'bg-lime-600',    face: 'bg-[#eff8e2]', ring: 'border-lime-700',    countBg: 'bg-lime-800 text-lime-50' },
  wheat: { header: 'bg-amber-600',   face: 'bg-[#fef6dc]', ring: 'border-amber-700',   countBg: 'bg-amber-800 text-amber-50' },
  ore:   { header: 'bg-slate-600',   face: 'bg-[#eceff2]', ring: 'border-slate-600',   countBg: 'bg-slate-800 text-slate-50' },
};

/** Crisp 16-bit Pixel Art Die Face */
const DieFace: React.FC<{ value: number }> = ({ value }) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[7, 7]],
    2: [[3, 3], [11, 11]],
    3: [[3, 3], [7, 7], [11, 11]],
    4: [[3, 3], [11, 3], [3, 11], [11, 11]],
    5: [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]],
    6: [[3, 3], [11, 3], [3, 7], [11, 7], [3, 11], [11, 11]],
  };
  return (
    <svg viewBox="0 0 16 16" className="w-10 h-10" shapeRendering="crispEdges">
      <rect x="0" y="0" width="16" height="16" fill="#1c140e" />
      <rect x="1" y="1" width="14" height="14" fill="#fcf5e3" />
      <rect x="1" y="1" width="14" height="2" fill="#ffffff" />
      <rect x="1" y="13" width="14" height="2" fill="#d6c5a3" />
      {(pips[value] || []).map(([x, y], idx) => (
        <rect key={idx} x={x} y={y} width="2" height="2" fill="#1c1917" />
      ))}
    </svg>
  );
};

export const GameView: React.FC<GameViewProps> = ({
  state,
  myPlayerId,
  matchRecord,
  onPlaceSetupSettlement,
  onPlaceSetupRoad,
  onRollDice,
  onDiscard,
  onPickGold,
  onMoveRobber,
  onSteal,
  onBuildRoad,
  onBuildBoat,
  onBuildSettlement,
  onBuildCity,
  onBuyDevCard,
  onPlayDevCard,
  onBankTradeBundle,
  onCreateTrade,
  onAcceptTrade,
  onConfirmTrade,
  onDeclineTrade,
  onCancelTrade,
  onEndTurn,
  onForfeit,
  onShareTeamResources,
  onConvertWildcard,
  drawStrokes = [],
  onDrawStroke,
  onClearDrawings,
  onSendChat,
  onRematch,
  onLeave,
  onOpenLeaderboard,
  onOpenRules,
}) => {
  const [buildMode, setBuildMode] = useState<BuildMode>('none');
  const [tradeOpen, setTradeOpen] = useState(false);
  const [counterDraft, setCounterDraft] = useState<{
    offering: ResourceMap;
    requesting: ResourceMap;
    toPlayerId: string;
    toPlayerName: string;
  } | null>(null);
  const [devModal, setDevModal] = useState<null | 'year_of_plenty' | 'monopoly'>(null);
  const [wildcardPickerOpen, setWildcardPickerOpen] = useState(false);
  const [hoveredDevType, setHoveredDevType] = useState<DevCardType | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [forfeitModalOpen, setForfeitModalOpen] = useState(false);
  const [forfeitRecipientId, setForfeitRecipientId] = useState<string>('split');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTargetId, setShareTargetId] = useState<string>('');
  const [shareCards, setShareCards] = useState<ResourceMap>(emptyResources());
  const [optimisticBuilding, setOptimisticBuilding] = useState<{
    vertexId: string;
    type: 'settlement' | 'city';
    playerId: string;
  } | null>(null);
  const [optimisticRoad, setOptimisticRoad] = useState<{
    edgeId: string;
    playerId: string;
    roadType?: 'road' | 'boat';
  } | null>(null);
  const [quickAddSignal, setQuickAddSignal] = useState<{
    resource: ResourceType;
    mode: 'give' | 'want';
    seq: number;
  } | null>(null);
  const [penMode, setPenMode] = useState(false);
  const [robbedAlert, setRobbedAlert] = useState<{ id: string; message: string; thiefName: string } | null>(null);
  const lastRobberyIdRef = useRef<string | null>(state.lastRobbery?.id || null);
  const [showDiceStats, setShowDiceStats] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [feedTab, setFeedTab] = useState<'chat' | 'log'>('chat');
  const [chatInput, setChatInput] = useState('');
  const logEndRef = useRef<HTMLDivElement>(null);

  // --- Animation States (Dice Tumble, Resource Deltas, Steal/Trade Banners) ---
  const [diceRolling, setDiceRolling] = useState(false);
  const [displayDice, setDisplayDice] = useState<[number, number] | null>(state.dice);
  const prevRollsRef = useRef(state.totalRolls || 0);

  const [resourceDeltas, setResourceDeltas] = useState<
    Partial<Record<ResourceType, { amount: number; key: number }>>
  >({});
  const prevResRef = useRef<ResourceMap | null>(null);

  const [eventBanner, setEventBanner] = useState<{
    id: string;
    text: string;
    kind: 'steal' | 'trade' | 'robber7' | 'award';
  } | null>(null);
  const lastSeenLogIdRef = useRef<string | null>(
    state.logs.length > 0 ? state.logs[state.logs.length - 1].id : null
  );
  const prevLongestRoadRef = useRef<string | null>(
    state.players.find((p) => p.hasLongestRoad)?.id || null
  );
  const prevLargestArmyRef = useRef<string | null>(
    state.players.find((p) => p.hasLargestArmy)?.id || null
  );
  const prevTradeIdsRef = useRef<Set<string>>(new Set(state.activeTrades.map((t) => t.id)));
  const lastTickSecRef = useRef<number | null>(null);

  const mePlayer = state.players.find((p) => p.id === myPlayerId);
  const isForfeited = Boolean(mePlayer?.forfeited);
  // Forfeited players are locked out of playing and become spectators for the rest of the match
  const isSpectator = !mePlayer || isForfeited;
  const me = mePlayer || state.players[0];
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = !isSpectator && currentPlayer?.id === myPlayerId;
  const isHost = !isSpectator && state.hostId === myPlayerId;

  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    lastTickSecRef.current = null;
    if (!state.turnDeadline) {
      setTimerSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((state.turnDeadline! - Date.now()) / 1000));
      setTimerSecondsLeft(diff);
      // Play escalating 10s tension ramp on non-roll phases (roll phase has its own 5s chime)
      if (
        isMyTurn &&
        state.phase !== 'roll' &&
        diff > 0 &&
        diff <= 10 &&
        lastTickSecRef.current !== diff
      ) {
        lastTickSecRef.current = diff;
        sound.playTimerTick(diff);
      }
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [state.turnDeadline, state.phase, isMyTurn]);

  // 4. Longest Road & Largest Army Claim/Steal Animated Banner + Fanfare SFX
  useEffect(() => {
    const lrHolder = state.players.find((p) => p.hasLongestRoad) || null;
    if (lrHolder && lrHolder.id !== prevLongestRoadRef.current) {
      const stolen = prevLongestRoadRef.current !== null;
      const id = `lr_${Date.now()}`;
      sound.playAward();
      setEventBanner({
        id,
        text: `🛣️ ${lrHolder.name} ${stolen ? 'stole' : 'claimed'} Longest Road (+2 VP)!`,
        kind: 'award',
      });
      setTimeout(() => setEventBanner((b) => (b?.id === id ? null : b)), 5050);
    }
    prevLongestRoadRef.current = lrHolder?.id || null;

    const laHolder = state.players.find((p) => p.hasLargestArmy) || null;
    if (laHolder && laHolder.id !== prevLargestArmyRef.current) {
      const stolen = prevLargestArmyRef.current !== null;
      const id = `la_${Date.now()}`;
      sound.playAward();
      setEventBanner({
        id,
        text: `⚔️ ${laHolder.name} ${stolen ? 'stole' : 'claimed'} Largest Army (+2 VP)!`,
        kind: 'award',
      });
      setTimeout(() => setEventBanner((b) => (b?.id === id ? null : b)), 5050);
    }
    prevLargestArmyRef.current = laHolder?.id || null;
  }, [state.players]);

  // 5. Incoming Trade Offer Ping SFX
  useEffect(() => {
    const prev = prevTradeIdsRef.current;
    for (const tr of state.activeTrades) {
      if (!prev.has(tr.id) && tr.fromPlayerId !== myPlayerId) {
        sound.playTradeOffer();
        break;
      }
    }
    prevTradeIdsRef.current = new Set(state.activeTrades.map((t) => t.id));
  }, [state.activeTrades, myPlayerId]);

  // 6. Dramatic "YOU GOT ROBBED!" alert + screen shake + red vignette when you are the victim
  useEffect(() => {
    const rob = state.lastRobbery;
    if (!rob || rob.id === lastRobberyIdRef.current) return;
    lastRobberyIdRef.current = rob.id;
    if (!isSpectator && rob.victimId === myPlayerId) {
      sound.playRobber();
      setRobbedAlert({ id: rob.id, message: rob.message, thiefName: rob.thiefName });
      const t = setTimeout(() => {
        setRobbedAlert((cur) => (cur?.id === rob.id ? null : cur));
      }, 5000);
      return () => clearTimeout(t);
    }
  }, [state.lastRobbery, myPlayerId, isSpectator]);

  // 7. Keyboard Shortcuts: Space = Roll Dice / End Turn, M = Mute/Unmute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyM') {
        setMuted(sound.toggleMute());
      } else if (e.code === 'Space' && isMyTurn && !tradeOpen && !devModal && !wildcardPickerOpen) {
        if (state.phase === 'roll') {
          e.preventDefault();
          onRollDice();
        } else if (state.phase === 'main') {
          e.preventDefault();
          onEndTurn();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, state.phase, tradeOpen, devModal, wildcardPickerOpen, onRollDice, onEndTurn]);

  useEffect(() => {
    setBuildMode('none');
  }, [state.phase, state.currentPlayerIndex]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.logs.length, feedTab]);

  // 1. Tumbling Dice Animation + Sound whenever a new roll happens
  useEffect(() => {
    const rolls = state.totalRolls || 0;
    if (rolls > prevRollsRef.current && state.dice) {
      prevRollsRef.current = rolls;
      setDiceRolling(true);
      sound.playDiceRoll();
      const finalDice = state.dice;
      let ticks = 0;
      const interval = setInterval(() => {
        ticks += 1;
        setDisplayDice([
          Math.floor(Math.random() * 6) + 1,
          Math.floor(Math.random() * 6) + 1,
        ]);
        if (ticks >= 7) {
          clearInterval(interval);
          setDisplayDice(finalDice);
          setDiceRolling(false);
        }
      }, 65);
      return () => clearInterval(interval);
    } else {
      setDisplayDice(state.dice);
      prevRollsRef.current = rolls;
    }
  }, [state.totalRolls, state.dice]);

  // 2. Resource Card Gain / Loss Popups (+N / -N)
  useEffect(() => {
    if (isSpectator) return;
    const prev = prevResRef.current;
    if (prev) {
      const updates: Partial<Record<ResourceType, { amount: number; key: number }>> = {};
      const now = Date.now();
      let anyChange = false;
      for (const r of RESOURCES) {
        const diff = me.resources[r] - prev[r];
        if (diff !== 0) {
          updates[r] = { amount: diff, key: now + Math.random() };
          anyChange = true;
        }
      }
      if (anyChange) {
        if (Object.values(updates).some((u) => u && u.amount > 0)) {
          sound.playResourceGain();
        }
        setResourceDeltas((cur) => ({ ...cur, ...updates }));
        setTimeout(() => {
          setResourceDeltas((cur) => {
            const next = { ...cur };
            for (const r of Object.keys(updates) as ResourceType[]) {
              if (next[r]?.key === updates[r]?.key) delete next[r];
            }
            return next;
          });
        }, 2250);
      }
    }
    prevResRef.current = { ...me.resources };
  }, [
    isSpectator,
    me.resources.wood,
    me.resources.brick,
    me.resources.sheep,
    me.resources.wheat,
    me.resources.ore,
  ]);

  // 3. Steal & Trade Completion Animated Banners
  useEffect(() => {
    if (state.logs.length === 0) return;
    const lastId = lastSeenLogIdRef.current;
    const startIdx = lastId ? state.logs.findIndex((l) => l.id === lastId) + 1 : state.logs.length;
    const newLogs = startIdx > 0 ? state.logs.slice(startIdx) : [];
    lastSeenLogIdRef.current = state.logs[state.logs.length - 1].id;

    for (const entry of newLogs) {
      const lower = entry.message.toLowerCase();
      if (
        entry.kind === 'robber' &&
        !lower.includes('moved the robber') &&
        !lower.includes('discarded')
      ) {
        sound.playRobber();
        setEventBanner({ id: entry.id, text: entry.message, kind: 'steal' });
        setTimeout(() => setEventBanner((b) => (b?.id === entry.id ? null : b)), 5050);
      } else if (
        entry.kind === 'trade' &&
        (entry.message.includes('completed a trade') || entry.message.includes('with the Bank'))
      ) {
        sound.playTrade();
        setEventBanner({ id: entry.id, text: `⇄ ${entry.message}`, kind: 'trade' });
        setTimeout(() => setEventBanner((b) => (b?.id === entry.id ? null : b)), 5050);
      } else if (entry.kind === 'dice' && entry.message.includes('rolled a 7')) {
        sound.playRobber();
        setEventBanner({ id: entry.id, text: `🦹 7 ROLLED! ROBBER ACTIVATED!`, kind: 'robber7' });
        setTimeout(() => setEventBanner((b) => (b?.id === entry.id ? null : b)), 5050);
      } else if (entry.kind === 'build') {
        if (lower.includes('city')) {
          sound.playBuildCity();
        } else if (lower.includes('road')) {
          sound.playBuildRoad();
        } else {
          sound.playBuildSettlement();
        }
      } else if (entry.kind === 'dev') {
        sound.playDevCard();
      } else if (entry.kind === 'victory') {
        sound.playVictory();
      }
    }
  }, [state.logs]);

  // 4. Turn-start & Roll-now sound cues
  const prevIsMyTurnRef = useRef(isMyTurn);
  const lastRollCueTurnRef = useRef<number>(-1);
  useEffect(() => {
    if (isMyTurn && state.phase === 'roll' && lastRollCueTurnRef.current !== state.turnNumber) {
      lastRollCueTurnRef.current = state.turnNumber;
      sound.playYourRoll();
    } else if (isMyTurn && !prevIsMyTurnRef.current && state.phase !== 'finished' && state.phase !== 'roll') {
      sound.playYourTurn();
    }
    prevIsMyTurnRef.current = isMyTurn;
  }, [isMyTurn, state.phase, state.turnNumber]);

  // Clear optimistic placements the instant authoritative board state arrives from server
  useEffect(() => {
    setOptimisticBuilding(null);
    setOptimisticRoad(null);
  }, [state.board, state.phase, state.turnNumber]);

  const handleVertexClick = (vertexId: string) => {
    if (isSpectator) return;
    if (state.phase === 'setup_forward' || state.phase === 'setup_reverse') {
      setOptimisticBuilding({ vertexId, type: 'settlement', playerId: myPlayerId });
      onPlaceSetupSettlement(vertexId);
    } else if (buildMode === 'settlement') {
      setOptimisticBuilding({ vertexId, type: 'settlement', playerId: myPlayerId });
      onBuildSettlement(vertexId);
      setBuildMode('none');
    } else if (buildMode === 'city') {
      setOptimisticBuilding({ vertexId, type: 'city', playerId: myPlayerId });
      onBuildCity(vertexId);
      setBuildMode('none');
    }
  };

  const handleEdgeClick = (edgeId: string) => {
    if (isSpectator) return;
    if (state.phase === 'setup_forward' || state.phase === 'setup_reverse') {
      setOptimisticRoad({ edgeId, playerId: myPlayerId, roadType: 'road' });
      onPlaceSetupRoad(edgeId);
    } else if (state.phase === 'road_building' || buildMode === 'road') {
      setOptimisticRoad({ edgeId, playerId: myPlayerId, roadType: 'road' });
      onBuildRoad(edgeId);
      if (state.phase !== 'road_building') setBuildMode('none');
    } else if (buildMode === 'boat') {
      setOptimisticRoad({ edgeId, playerId: myPlayerId, roadType: 'boat' });
      onBuildBoat(edgeId);
      setBuildMode('none');
    }
  };

  const getPhasePrompt = (): string => {
    if (state.phase === 'setup_forward' || state.phase === 'setup_reverse') {
      const round = state.phase === 'setup_forward' ? '1st' : '2nd';
      const piece = state.setupStep === 'settlement' ? 'settlement' : 'road';
      return isMyTurn
        ? `Your Turn — Place your ${round} ${piece}`
        : `${currentPlayer?.name} is placing their ${round} ${piece}...`;
    }
    if (state.phase === 'roll') {
      return isMyTurn ? 'Your Turn — Roll the Dice!' : `Waiting for ${currentPlayer?.name} to roll...`;
    }
    if (state.phase === 'discard') return '7 rolled! Players are discarding cards...';
    if (state.phase === 'gold_pick') return 'Gold River! Picking bonus resources...';
    if (state.phase === 'robber_move') {
      return isMyTurn ? 'Click any hex tile to move the Robber' : `${currentPlayer?.name} is moving the Robber...`;
    }
    if (state.phase === 'robber_steal') {
      return isMyTurn ? 'Choose a player to steal from' : `${currentPlayer?.name} is robbing a player...`;
    }
    if (state.phase === 'road_building') {
      return isMyTurn
        ? `Road Building: Place ${state.roadBuildingRemaining} free road(s)`
        : `${currentPlayer?.name} is placing free roads...`;
    }
    if (state.phase === 'main') {
      if (buildMode !== 'none') return `Click a glowing spot to build your ${buildMode}`;
      return isMyTurn ? 'Your Turn — Build, Trade, or End Turn' : `${currentPlayer?.name}'s turn`;
    }
    return 'Game Finished';
  };

  const unplayedDevCards = me.devCards.filter((c) => !c.played);
  const hasSea = boardHasSea(state.board);
  const myTeammates = getTeammates(state, me);
  const canAffordRoad = me.roadsLeft > 0 && hasTeamResources(state, me, BUILD_COSTS.road);
  const canAffordBoat =
    hasSea && (me.boatsLeft ?? 15) > 0 && hasTeamResources(state, me, BUILD_COSTS.boat);
  const canAffordSettlement =
    me.settlementsLeft > 0 && hasTeamResources(state, me, BUILD_COSTS.settlement);
  const canAffordCity = me.citiesLeft > 0 && hasTeamResources(state, me, BUILD_COSTS.city);
  const canAffordDev =
    state.devCardDeckCount > 0 && hasTeamResources(state, me, BUILD_COSTS.dev_card);

  const chatMessages = state.logs.filter((l) => l.kind === 'chat');
  const gameLogs = state.logs.filter((l) => l.kind !== 'chat');
  const mapTheme = getMapTheme(state.settings.mapId);

  return (
    <div
      className="h-full flex text-[#f5efe6] overflow-hidden"
      style={{ backgroundColor: mapTheme.shellBg }}
    >
      {/* Main Full-Bleed Board Stage */}
      <div className="flex-1 relative min-w-0 flex flex-col">
        {/* Floating Top HUD */}
        <div className="pointer-events-none absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-3">
          {/* Left: Room & Map Pill */}
          <div
            className="pixel-panel-sm pointer-events-auto ml-32 hidden xl:flex items-center gap-2 px-3 py-1.5 border-2 text-xs whitespace-nowrap shrink-0"
            style={{ backgroundColor: mapTheme.panelBg, borderColor: mapTheme.borderColor }}
          >
            <span className="text-base leading-none">{mapTheme.flag}</span>
            <span className="font-black" style={{ color: mapTheme.accentHex }}>
              {MAP_DEFINITIONS[state.settings.mapId]?.name}
            </span>
            <span className="text-stone-500">•</span>
            <span className="font-mono text-amber-100/90 font-bold">#{state.roomCode}</span>
            <span className="text-stone-500">•</span>
            <span className="text-stone-300 font-semibold">Turn {state.turnNumber}</span>
            {state.spectatorCount > 0 && (
              <>
                <span className="text-stone-500">•</span>
                <span className="inline-flex items-center gap-1 text-amber-200 font-bold">
                  <Eye className="w-3.5 h-3.5" style={{ color: mapTheme.accentHex }} />
                  {state.spectatorCount}
                </span>
              </>
            )}
            {isSpectator && (
              <span
                className="ml-1 px-2 py-0.5 rounded-full text-xs font-black border"
                style={{
                  borderColor: isForfeited ? '#fb7185' : mapTheme.borderColor,
                  color: isForfeited ? '#fda4af' : mapTheme.accentHex,
                  backgroundColor: 'rgba(0,0,0,0.35)',
                }}
              >
                {isForfeited ? '🏳️ FORFEITED' : 'SPECTATING'}
              </span>
            )}
          </div>

          {/* Center: Big Readable Single-Line Turn Banner */}
          <div
            className="pixel-panel pointer-events-auto mx-auto flex items-center gap-2 px-4 py-1.5 text-xs md:text-sm font-bold border-2 transition-all whitespace-nowrap shrink-0"
            style={
              isMyTurn
                ? {
                    background: mapTheme.turnBannerBg,
                    borderColor: '#fef3c7',
                    color: mapTheme.turnBannerText,
                  }
                : {
                    backgroundColor: mapTheme.panelBg,
                    borderColor: mapTheme.borderColor,
                    color: '#f5efe6',
                  }
            }
          >
            <span
              className="w-3.5 h-3.5 rounded-full ring-2 ring-white/90 shrink-0"
              style={{ backgroundColor: PLAYER_COLOR_HEX[currentPlayer.color].fill }}
            />
            <span>{getPhasePrompt()}</span>
            {timerSecondsLeft !== null && (
              <span
                className={`ml-1 px-2 py-0.5 border font-bold text-xs tabular-nums ${
                  timerSecondsLeft <= 10
                    ? 'bg-rose-600 border-rose-200 text-white animate-pulse'
                    : timerSecondsLeft <= 15
                    ? 'bg-amber-600 border-amber-200 text-white'
                    : 'bg-black/40 border-white/25 text-amber-100'
                }`}
                title="Turn auto-skips when timer reaches 0"
              >
                ⏱ {Math.floor(timerSecondsLeft / 60)}:{String(timerSecondsLeft % 60).padStart(2, '0')}
              </span>
            )}
          </div>

          {/* Right: Quick Controls */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => setMuted(sound.toggleMute())}
              className="p-2 px-2.5 rounded-xl backdrop-blur-md border shadow-xl cursor-pointer hover:brightness-125"
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: mapTheme.borderColor,
                color: muted ? '#a8a29e' : mapTheme.accentHex,
              }}
              title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenRules}
              className="p-2 px-2.5 rounded-xl backdrop-blur-md border text-xs font-extrabold flex items-center gap-1.5 shadow-xl cursor-pointer hover:brightness-125"
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: mapTheme.borderColor,
                color: mapTheme.accentHex,
              }}
              title="Settler's Rulebook"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden xl:inline">Rules</span>
            </button>
            <button
              onClick={onOpenLeaderboard}
              className="px-3.5 py-2 rounded-xl backdrop-blur-md border text-xs font-extrabold flex items-center gap-1.5 shadow-xl cursor-pointer hover:brightness-125"
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: mapTheme.borderColor,
                color: mapTheme.accentHex,
              }}
              title="Leaderboard"
            >
              <Trophy className="w-4 h-4" />
              <span className="hidden xl:inline">Ranks</span>
            </button>
            {!isSpectator && !me.forfeited && state.phase !== 'finished' && (
              <button
                onClick={() => {
                  setForfeitRecipientId('split');
                  setForfeitModalOpen(true);
                }}
                className="p-2 px-2.5 rounded-xl hover:bg-rose-950/90 backdrop-blur-md border text-rose-300 hover:text-rose-100 text-xs font-extrabold flex items-center gap-1.5 shadow-xl cursor-pointer"
                style={{ backgroundColor: mapTheme.panelBg, borderColor: mapTheme.borderColor }}
                title="Forfeit & Give Away All Your Resources"
              >
                <Flag className="w-4 h-4" />
                <span className="hidden xl:inline">Forfeit</span>
              </button>
            )}
            <button
              onClick={() => {
                if (state.phase === 'finished' || isSpectator) {
                  onLeave();
                } else {
                  setConfirmLeaveOpen(true);
                }
              }}
              className="p-2 px-3 rounded-xl hover:bg-rose-950/90 backdrop-blur-md border text-stone-300 hover:text-rose-200 text-xs font-bold shadow-xl cursor-pointer"
              style={{ backgroundColor: mapTheme.panelBg, borderColor: mapTheme.borderColor }}
              title="Leave Match"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              className="p-2 px-3 rounded-xl backdrop-blur-md border shadow-xl cursor-pointer hover:brightness-125"
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: mapTheme.borderColor,
                color: mapTheme.accentHex,
              }}
              title={sidebarOpen ? 'Hide Sidebar' : 'Show Players & Chat'}
            >
              {sidebarOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Full-Height Interactive Hex Board */}
        <div className={`flex-1 relative min-h-0 ${robbedAlert ? 'anim-screen-shake' : ''}`}>
          <BoardSVG
            state={state}
            myPlayerId={myPlayerId}
            buildMode={buildMode}
            optimisticBuilding={optimisticBuilding}
            optimisticRoad={optimisticRoad}
            drawStrokes={drawStrokes}
            penMode={penMode}
            penColor={PLAYER_COLOR_HEX[me.color]?.fill || '#fde047'}
            onTogglePen={() => setPenMode((p) => !p)}
            onDrawStroke={onDrawStroke}
            onClearDrawings={onClearDrawings}
            onVertexClick={handleVertexClick}
            onEdgeClick={handleEdgeClick}
            onHexClick={onMoveRobber}
          />

          {/* Dramatic Crimson Vignette + Huge Alert when YOU get robbed! */}
          {robbedAlert && (
            <>
              <div
                key={`vig_${robbedAlert.id}`}
                className="anim-robbed-vignette pointer-events-none fixed inset-0 z-40"
                style={{
                  boxShadow: 'inset 0 0 110px 32px rgba(220, 38, 38, 0.85)',
                }}
              />
              <div
                key={`robbox_${robbedAlert.id}`}
                className="anim-banner-pop pixel-panel pointer-events-none fixed top-28 left-1/2 z-50 px-7 py-4 bg-rose-700 border-4 border-rose-200 text-white text-center shadow-2xl max-w-[90vw]"
              >
                <div className="text-lg md:text-xl font-black tracking-wider uppercase text-amber-200">
                  🚨 YOU GOT ROBBED! 🚨
                </div>
                <div className="text-sm md:text-base font-bold mt-1 text-white">
                  {robbedAlert.message}
                </div>
              </div>
            </>
          )}

          {/* Animated Event Banner (Steal / Trade / 7-Robber / Longest Road & Largest Army) */}
          {eventBanner && (
            <div
              key={eventBanner.id}
              className={`anim-banner-pop pixel-panel pointer-events-none absolute top-[68px] left-1/2 z-40 px-5 py-2.5 border-2 text-xs md:text-sm font-black whitespace-nowrap shadow-2xl ${
                eventBanner.kind === 'award'
                  ? 'bg-amber-400/95 border-amber-100 text-[#1c140d]'
                  : eventBanner.kind === 'trade'
                  ? 'bg-emerald-600/95 border-emerald-200 text-white'
                  : 'bg-rose-600/95 border-rose-200 text-white'
              }`}
            >
              {eventBanner.text}
            </div>
          )}

          {/* Clickable Floating Dice Widget + Roll Distribution Popover (positioned cleanly below top bar!) */}
          <div className="absolute top-[64px] right-4 z-30 flex flex-col items-end gap-2">
            <button
              onClick={() => setShowDiceStats((s) => !s)}
              className={`pixel-panel flex items-center gap-2.5 border-2 px-3 py-2 cursor-pointer transition-transform hover:brightness-110 ${
                diceRolling ? 'ring-2 ring-amber-300' : ''
              }`}
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: showDiceStats ? mapTheme.accentHex : mapTheme.borderColor,
              }}
              title="Click to view dice roll history & distribution"
            >
              {displayDice ? (
                <>
                  <div className={diceRolling ? 'anim-dice-tumble' : ''}>
                    <DieFace value={displayDice[0]} />
                  </div>
                  <div className={diceRolling ? 'anim-dice-tumble' : ''}>
                    <DieFace value={displayDice[1]} />
                  </div>
                  <div className="pl-2 pr-1 text-center border-l border-white/15">
                    <div className="text-[9px] uppercase text-stone-400 font-bold tracking-wider flex items-center gap-1">
                      Roll <BarChart3 className="w-3 h-3" style={{ color: mapTheme.accentHex }} />
                    </div>
                    <div
                      className={`text-2xl font-black leading-none ${
                        displayDice[0] + displayDice[1] === 7 ? 'text-rose-400' : 'text-amber-300'
                      }`}
                    >
                      {diceRolling ? '?' : displayDice[0] + displayDice[1]}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 py-1 px-1">
                  <Dices className="w-5 h-5" style={{ color: mapTheme.accentHex }} />
                  <div className="text-left">
                    <div className="text-[10px] uppercase text-stone-400 font-bold leading-none">
                      Dice Stats
                    </div>
                    <div className="text-xs font-extrabold text-amber-100 mt-0.5">
                      {state.totalRolls || 0} rolls
                    </div>
                  </div>
                  <BarChart3 className="w-4 h-4 text-stone-400" />
                </div>
              )}
            </button>

            {/* Dice Roll Histogram Popover */}
            {showDiceStats && (() => {
              const rolls = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
              const hist = state.diceHistory || {};
              const total = state.totalRolls || 0;
              const maxCount = Math.max(1, ...rolls.map((n) => hist[n] || 0));
              const lastSum = state.dice ? state.dice[0] + state.dice[1] : null;

              return (
                <div
                  className="pixel-panel w-80 border-2 p-4"
                  style={{
                    backgroundColor: mapTheme.panelBg,
                    borderColor: mapTheme.borderColor,
                  }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" style={{ color: mapTheme.accentHex }} />
                      <span className="text-xs font-black uppercase tracking-wider text-amber-100">
                        Dice Stats
                      </span>
                      {state.settings.balancedDice && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                          BALANCED
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-400">
                        {total} {total === 1 ? 'roll' : 'rolls'}
                      </span>
                      <button
                        onClick={() => setShowDiceStats(false)}
                        className="text-stone-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bar Chart 2..12 */}
                  <div className="grid grid-cols-11 gap-1 items-end h-28 pt-5 px-1">
                    {rolls.map((n) => {
                      const count = hist[n] || 0;
                      const heightPct = count > 0 ? Math.max(12, Math.round((count / maxCount) * 100)) : 4;
                      const isHot = n === 6 || n === 8;
                      const isSeven = n === 7;
                      const isLast = lastSum === n;
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;

                      return (
                        <div
                          key={n}
                          className="flex flex-col items-center h-full justify-end group"
                          title={`Number ${n}: rolled ${count} time(s) (${pct}%)`}
                        >
                          <span
                            className={`text-[10px] font-black mb-1 ${
                              count > 0 ? 'text-amber-100' : 'text-stone-600'
                            }`}
                          >
                            {count}
                          </span>
                          <div className="w-full flex-1 flex items-end">
                            <div
                              className={`w-full rounded-t-md transition-all duration-300 ${
                                isLast ? 'ring-2 ring-white' : ''
                              }`}
                              style={{
                                height: `${heightPct}%`,
                                backgroundColor:
                                  count === 0
                                    ? 'rgba(255,255,255,0.08)'
                                    : isSeven
                                    ? '#f43f5e'
                                    : isHot
                                    ? '#ef4444'
                                    : mapTheme.accentHex,
                              }}
                            />
                          </div>
                          <span
                            className={`mt-1.5 text-[11px] font-black ${
                              isSeven
                                ? 'text-rose-400'
                                : isHot
                                ? 'text-red-400'
                                : isLast
                                ? 'text-white'
                                : 'text-stone-400'
                            }`}
                          >
                            {n}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Active Colonist.io Trade Offer Cards — anchored bottom-right above Pen button */}
          {state.activeTrades.length > 0 && (
            <div className="absolute bottom-16 right-3 z-30 space-y-2.5 w-80 max-w-[90vw]">
              {state.activeTrades.map((tr) => {
                const proposer = state.players.find((p) => p.id === tr.fromPlayerId);
                if (!proposer) return null;
                const isMine = tr.fromPlayerId === myPlayerId;
                const accepted = (tr.acceptedBy || []).includes(myPlayerId);
                const declined = (tr.declinedBy || []).includes(myPlayerId);
                const isTarget = !tr.toPlayerId || tr.toPlayerId === myPlayerId;
                const hasAnyCard = Boolean((tr.offeringAny || 0) > 0 || (tr.requestingAny || 0) > 0);
                const canAccept =
                  !isSpectator && !isMine && isTarget && !hasAnyCard && hasResources(me, tr.requesting);

                const responders = state.players.filter(
                  (p) => p.id !== tr.fromPlayerId && (!tr.toPlayerId || p.id === tr.toPlayerId)
                );

                return (
                  <div
                    key={tr.id}
                    className="pixel-panel border-2 p-3 text-xs space-y-2.5"
                    style={{
                      backgroundColor: mapTheme.panelBg,
                      borderColor: mapTheme.accentHex,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-amber-50 flex items-center gap-1.5 truncate">
                        <span
                          className="w-3 h-3 shrink-0 border border-white/60"
                          style={{ backgroundColor: PLAYER_COLOR_HEX[proposer.color].fill }}
                        />
                        {proposer.name}
                        {tr.toPlayerId ? ' (Counter)' : ''}
                      </span>
                      {isMine && (
                        <button
                          onClick={() => onCancelTrade(tr.id)}
                          className="text-rose-400 hover:text-rose-300 font-bold text-[11px] cursor-pointer"
                        >
                          [X] Cancel
                        </button>
                      )}
                    </div>

                    {/* Gives <-> Wants */}
                    <div className="flex items-center gap-1.5 flex-wrap bg-[#10141c]/80 p-2 border border-white/10">
                      <span className="text-[10px] text-rose-300 font-bold uppercase">Gives</span>
                      {RESOURCES.filter((r) => tr.offering[r] > 0).map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-500/20 border border-rose-400/40 text-amber-50 font-bold"
                        >
                          {tr.offering[r]}
                          <ResourceIcon type={r} className="w-4 h-4" />
                        </span>
                      ))}
                      {(tr.offeringAny || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/25 border border-amber-300 text-amber-200 font-bold">
                          {tr.offeringAny} ?
                        </span>
                      )}
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400 mx-0.5" />
                      <span className="text-[10px] text-emerald-300 font-bold uppercase">Wants</span>
                      {RESOURCES.filter((r) => tr.requesting[r] > 0).map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/40 text-amber-50 font-bold"
                        >
                          {tr.requesting[r]}
                          <ResourceIcon type={r} className="w-4 h-4" />
                        </span>
                      ))}
                      {(tr.requestingAny || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/25 border border-emerald-300 text-emerald-200 font-bold">
                          {tr.requestingAny} ?
                        </span>
                      )}
                    </div>

                    {/* Colonist.io Player Response Row (Proposer clicks a green ✓ player to complete!) */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {responders.map((p) => {
                        const pAcc = (tr.acceptedBy || []).includes(p.id);
                        const pDec = (tr.declinedBy || []).includes(p.id);
                        if (isMine && pAcc) {
                          return (
                            <button
                              key={p.id}
                              onClick={() => onConfirmTrade(tr.id, p.id)}
                              className="pixel-btn px-2 py-1 bg-emerald-500 border border-emerald-200 text-stone-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                              title={`Click to confirm trade with ${p.name}!`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              {p.name}
                            </button>
                          );
                        }
                        return (
                          <span
                            key={p.id}
                            className={`px-2 py-0.5 border text-[10px] font-bold flex items-center gap-1 ${
                              pAcc
                                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                : pDec
                                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 line-through opacity-70'
                                : 'bg-black/30 border-white/15 text-stone-400'
                            }`}
                          >
                            <span
                              className="w-2 h-2"
                              style={{ backgroundColor: PLAYER_COLOR_HEX[p.color].fill }}
                            />
                            {p.name} {pAcc ? '✓' : pDec ? '✗' : '…'}
                          </span>
                        );
                      })}
                    </div>

                    {/* Responder Actions: ✓ Accept | ✗ Decline | ⇄ Counter */}
                    {!isSpectator && !isMine && isTarget && (
                      <div className="flex gap-1.5 pt-1">
                        {!hasAnyCard && (
                          <button
                            disabled={!canAccept || accepted}
                            onClick={() => onAcceptTrade(tr.id)}
                            className={`pixel-btn flex-1 py-1.5 font-bold text-[11px] flex items-center justify-center gap-1 border cursor-pointer ${
                              accepted
                                ? 'bg-emerald-700 border-emerald-400 text-white'
                                : 'bg-emerald-500 border-emerald-200 disabled:bg-stone-800 disabled:border-stone-700 disabled:text-stone-500 text-stone-950'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            {accepted ? 'Ready ✓' : tr.toPlayerId ? 'Accept' : '✓'}
                          </button>
                        )}
                        <button
                          disabled={declined}
                          onClick={() => onDeclineTrade(tr.id)}
                          className="pixel-btn px-3 py-1.5 bg-rose-600/80 border border-rose-300 disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
                          title="Decline"
                        >
                          <X className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                        <button
                          onClick={() => {
                            setCounterDraft({
                              offering: { ...tr.requesting },
                              requesting: { ...tr.offering },
                              toPlayerId: tr.fromPlayerId,
                              toPlayerName: proposer.name,
                            });
                            setTradeOpen(true);
                          }}
                          className={`pixel-btn px-2.5 py-1.5 bg-amber-500/25 border border-amber-400 text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer ${
                            hasAnyCard ? 'flex-1 bg-amber-400 border-amber-200 text-[#1c140d]' : ''
                          }`}
                          title={hasAnyCard ? 'Pick specific card(s) to counter this Any (?) offer' : 'Counter-offer'}
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          {hasAnyCard ? 'Pick Cards' : 'Counter'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom-Left Horizontal HUD Dock: Resource Hand + Dev Cards + Actions (no overflow clipping so popups never scroll!) */}
          {!isSpectator && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[calc(100%-24px)]">
            <div
              className="pixel-panel pointer-events-auto flex flex-nowrap items-center gap-2 border-2 p-2 overflow-visible"
              style={{
                backgroundColor: mapTheme.panelBg,
                borderColor: mapTheme.borderColor,
              }}
            >
              {/* Resource Hand + Dev Cards in a single horizontal strip */}
              <div className="flex items-center gap-1.5 shrink-0">
                {RESOURCES.map((r) => {
                  const count = me.resources[r];
                  const theme = CARD_THEMES[r];
                  const delta = resourceDeltas[r];
                  return (
                    <button
                      type="button"
                      key={r}
                      onClick={() => {
                        if (state.phase !== 'main') return;
                        const mode: 'give' | 'want' = count > 0 ? 'give' : 'want';
                        if (!tradeOpen) {
                          setCounterDraft(null);
                          setTradeOpen(true);
                        }
                        setQuickAddSignal((prev) => ({
                          resource: r,
                          mode,
                          seq: (prev?.seq || 0) + 1,
                        }));
                      }}
                      className={`pixel-card relative w-[56px] h-[76px] ${theme.face} border-2 ${theme.ring} flex flex-col items-center transition-transform hover:-translate-y-1.5 ${
                        state.phase === 'main' ? 'cursor-pointer' : 'cursor-default'
                      } ${count === 0 ? 'opacity-55 grayscale-[45%]' : ''} ${
                        delta
                          ? delta.amount > 0
                            ? 'anim-card-hop ring-4 ring-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.9)] z-30'
                            : 'anim-card-shake ring-4 ring-rose-500 shadow-[0_0_22px_rgba(244,63,94,0.9)] z-30'
                          : ''
                      }`}
                      title={
                        state.phase === 'main'
                          ? `${RESOURCE_META[r].label}: ${count} — Click to open Trade`
                          : `${RESOURCE_META[r].label}: ${count}`
                      }
                    >
                      {delta && (
                        <span
                          key={delta.key}
                          className={`anim-float-up pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-0.5 text-base font-black border-2 z-50 whitespace-nowrap shadow-2xl ${
                            delta.amount > 0
                              ? 'bg-emerald-400 border-white text-stone-950'
                              : 'bg-rose-600 border-rose-100 text-white'
                          }`}
                        >
                          {delta.amount > 0 ? `+${delta.amount} ${RESOURCE_META[r].label}` : delta.amount}
                        </span>
                      )}
                      <div
                        className={`w-full py-0.5 text-center text-[10px] font-bold uppercase tracking-tight text-white leading-none ${theme.header}`}
                      >
                        {RESOURCE_META[r].label}
                      </div>
                      <div className="flex-1 w-full flex items-center justify-center p-0.5">
                        <ResourceIcon type={r} className="w-8 h-8" />
                      </div>
                      <div
                        className={`w-full py-0.5 text-center text-sm font-bold leading-none ${theme.countBg}`}
                      >
                        {count}
                      </div>
                    </button>
                  );
                })}

                {/* ANY (?) Wildcard Resource Card — picker opens cleanly as fixed overlay above dock (no scrollbar!) */}
                <button
                  type="button"
                  disabled={(me.wildcards || 0) <= 0}
                  onClick={() => setWildcardPickerOpen((o) => !o)}
                  className={`pixel-card relative w-[54px] h-[76px] bg-[#fef3c7] border-2 border-amber-500 flex flex-col items-center transition-transform ${
                    (me.wildcards || 0) > 0
                      ? 'hover:-translate-y-1.5 ring-2 ring-amber-300/80 cursor-pointer'
                      : 'opacity-45 grayscale-[50%] cursor-default'
                  }`}
                  title={
                    (me.wildcards || 0) > 0
                      ? 'ANY Wildcard — Click to convert into Lumber, Brick, Wool, Grain, or Ore!'
                      : 'ANY Wildcard (0 left)'
                  }
                >
                  <div className="w-full py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-white bg-amber-600 leading-none">
                    Any
                  </div>
                  <div className="flex-1 w-full flex items-center justify-center">
                    <span className="text-2xl font-bold text-amber-700 leading-none">?</span>
                  </div>
                  <div className="w-full py-0.5 text-center text-sm font-bold leading-none bg-amber-700 text-amber-50">
                    {me.wildcards || 0}
                  </div>
                </button>

                {/* Owned Dev Cards inline in the horizontal row (hovering sets hoveredDevType for crisp fixed detail card!) */}
                {unplayedDevCards.length === 0 ? (
                  <div
                    className="pixel-card relative w-[54px] h-[76px] bg-[#222836]/70 border-2 border-stone-600/60 flex flex-col items-center opacity-55"
                    title="No Development Cards yet — buy one for 1 Wool, 1 Grain, 1 Ore"
                  >
                    <div className="w-full py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-stone-300 bg-stone-700 leading-none">
                      Dev
                    </div>
                    <div className="flex-1 w-full flex items-center justify-center">
                      <ScrollText className="w-5 h-5 text-stone-400" />
                    </div>
                    <div className="w-full py-0.5 text-center text-sm font-bold leading-none bg-stone-800 text-stone-400">
                      0
                    </div>
                  </div>
                ) : (
                  (
                    ['knight', 'road_building', 'year_of_plenty', 'monopoly', 'victory_point'] as DevCardType[]
                  )
                    .filter((type) => unplayedDevCards.some((c) => c.type === type))
                    .map((type) => {
                      const cardsOfType = unplayedDevCards.filter((c) => c.type === type);
                      const meta = DEV_CARD_META[type];
                      const playable =
                        type !== 'victory_point' &&
                        isMyTurn &&
                        !state.playedDevCardThisTurn &&
                        cardsOfType.some((c) => c.boughtTurn < state.turnNumber) &&
                        (state.phase === 'main' ||
                          (state.phase === 'roll' && type === 'knight'));

                      return (
                        <button
                          key={type}
                          type="button"
                          onMouseEnter={() => setHoveredDevType(type)}
                          onMouseLeave={() => setHoveredDevType((cur) => (cur === type ? null : cur))}
                          onClick={() => {
                            if (!playable) return;
                            setHoveredDevType(null);
                            if (type === 'year_of_plenty' || type === 'monopoly') {
                              setDevModal(type);
                            } else if (type === 'knight' || type === 'road_building') {
                              onPlayDevCard(type);
                            }
                          }}
                          className={`pixel-card relative w-[54px] h-[76px] ${meta.face} border-2 ${meta.ring} flex flex-col items-center transition-transform ${
                            playable
                              ? 'hover:-translate-y-1.5 ring-2 ring-amber-300 cursor-pointer'
                              : 'cursor-help opacity-90 hover:-translate-y-1'
                          }`}
                        >
                          <div
                            className={`w-full py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-white truncate px-0.5 leading-none ${meta.header}`}
                          >
                            {meta.shortLabel}
                          </div>
                          <div className="flex-1 w-full flex items-center justify-center p-0.5">
                            <img
                              src={meta.png}
                              alt={meta.label}
                              draggable={false}
                              className="w-8 h-8 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>
                          <div
                            className={`w-full py-0.5 text-center text-sm font-bold leading-none ${meta.countBg}`}
                          >
                            {playable ? `▶${cardsOfType.length}` : cardsOfType.length}
                          </div>
                        </button>
                      );
                    })
                )}
              </div>

              {/* Action Controls inline to the right of the cards */}
              {isMyTurn && (state.phase === 'roll' || state.phase === 'main') && (
                <div className="flex items-center gap-1.5 pl-2 border-l-2 border-white/15 shrink-0">
                  {state.phase === 'roll' && (
                    <>
                      <button
                        onClick={onRollDice}
                        className="pixel-btn px-5 py-4 bg-amber-400 border-2 border-amber-200 text-[#1c140d] font-bold text-sm tracking-wide flex items-center gap-2 cursor-pointer"
                      >
                        <Dices className="w-5 h-5" />
                        ROLL DICE
                      </button>
                      {!state.playedDevCardThisTurn &&
                        me.devCards.some(
                          (c) => c.type === 'knight' && !c.played && c.boughtTurn < state.turnNumber
                        ) && (
                          <button
                            onClick={() => onPlayDevCard('knight')}
                            className="pixel-btn px-3 py-4 bg-rose-600/30 hover:bg-rose-600/45 border-2 border-rose-400/60 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Swords className="w-4 h-4" />
                            Knight
                          </button>
                        )}
                    </>
                  )}

                  {state.phase === 'main' && (
                    <>
                      <button
                        disabled={!canAffordRoad}
                        onClick={() => setBuildMode((m) => (m === 'road' ? 'none' : 'road'))}
                        className={`pixel-btn px-2.5 py-2 border-2 text-xs font-bold flex flex-col items-center cursor-pointer ${
                          buildMode === 'road'
                            ? 'bg-amber-400 text-[#1c140d] border-amber-200'
                            : 'bg-[#222836] hover:bg-[#2c3446] border-amber-500/35 text-amber-50 disabled:opacity-35'
                        }`}
                        title="Road: 1 Lumber + 1 Brick"
                      >
                        <div className="flex items-center gap-1">
                          <Route className="w-3.5 h-3.5" />
                          <span>Road ({me.roadsLeft})</span>
                        </div>
                        <div className="flex gap-0.5 mt-1">
                          <ResourceIcon type="wood" className="w-3.5 h-3.5" />
                          <ResourceIcon type="brick" className="w-3.5 h-3.5" />
                        </div>
                      </button>

                      {hasSea && (
                        <button
                          disabled={!canAffordBoat}
                          onClick={() => setBuildMode((m) => (m === 'boat' ? 'none' : 'boat'))}
                          className={`pixel-btn px-2.5 py-2 border-2 text-xs font-bold flex flex-col items-center cursor-pointer ${
                            buildMode === 'boat'
                              ? 'bg-sky-400 text-[#0b1726] border-sky-200'
                              : 'bg-[#222836] hover:bg-[#2c3446] border-sky-400/50 text-sky-100 disabled:opacity-35'
                          }`}
                          title="Boat (Seafarers): 1 Lumber + 1 Wool — Sail across sea channels to other islands!"
                        >
                          <div className="flex items-center gap-1">
                            <Anchor className="w-3.5 h-3.5" />
                            <span>Boat ({me.boatsLeft ?? 15})</span>
                          </div>
                          <div className="flex gap-0.5 mt-1">
                            <ResourceIcon type="wood" className="w-3.5 h-3.5" />
                            <ResourceIcon type="sheep" className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      )}

                      <button
                        disabled={!canAffordSettlement}
                        onClick={() =>
                          setBuildMode((m) => (m === 'settlement' ? 'none' : 'settlement'))
                        }
                        className={`pixel-btn px-2.5 py-2 border-2 text-xs font-bold flex flex-col items-center cursor-pointer ${
                          buildMode === 'settlement'
                            ? 'bg-amber-400 text-[#1c140d] border-amber-200'
                            : 'bg-[#222836] hover:bg-[#2c3446] border-amber-500/35 text-amber-50 disabled:opacity-35'
                        }`}
                        title="Settlement: 1 Lumber, 1 Brick, 1 Wool, 1 Grain"
                      >
                        <div className="flex items-center gap-1">
                          <Home className="w-3.5 h-3.5" />
                          <span>Settle ({me.settlementsLeft})</span>
                        </div>
                        <div className="flex gap-0.5 mt-1">
                          <ResourceIcon type="wood" className="w-3 h-3" />
                          <ResourceIcon type="brick" className="w-3 h-3" />
                          <ResourceIcon type="sheep" className="w-3 h-3" />
                          <ResourceIcon type="wheat" className="w-3 h-3" />
                        </div>
                      </button>

                      <button
                        disabled={!canAffordCity}
                        onClick={() => setBuildMode((m) => (m === 'city' ? 'none' : 'city'))}
                        className={`pixel-btn px-2.5 py-2 border-2 text-xs font-bold flex flex-col items-center cursor-pointer ${
                          buildMode === 'city'
                            ? 'bg-amber-400 text-[#1c140d] border-amber-200'
                            : 'bg-[#222836] hover:bg-[#2c3446] border-amber-500/35 text-amber-50 disabled:opacity-35'
                        }`}
                        title="City: 2 Grain + 3 Ore"
                      >
                        <div className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          <span>City ({me.citiesLeft})</span>
                        </div>
                        <div className="flex items-center gap-0.5 mt-1 text-[10px] text-amber-200">
                          <ResourceIcon type="wheat" className="w-3 h-3" />2
                          <ResourceIcon type="ore" className="w-3 h-3" />3
                        </div>
                      </button>

                      <button
                        disabled={!canAffordDev}
                        onClick={onBuyDevCard}
                        className="pixel-btn px-2.5 py-2 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-500/35 text-amber-50 disabled:opacity-35 text-xs font-bold flex flex-col items-center cursor-pointer"
                        title="Dev Card: 1 Wool, 1 Grain, 1 Ore"
                      >
                        <div className="flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>Dev ({state.devCardDeckCount})</span>
                        </div>
                        <div className="flex gap-0.5 mt-1">
                          <ResourceIcon type="sheep" className="w-3 h-3" />
                          <ResourceIcon type="wheat" className="w-3 h-3" />
                          <ResourceIcon type="ore" className="w-3 h-3" />
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setCounterDraft(null);
                          setTradeOpen(true);
                        }}
                        className="pixel-btn px-3 py-3.5 bg-amber-600/30 hover:bg-amber-600/45 border-2 border-amber-400/60 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                        <span>Trade</span>
                      </button>

                      {state.settings.teamsEnabled && myTeammates.length > 0 && (
                        <button
                          onClick={() => {
                            setShareTargetId(myTeammates[0].id);
                            setShareCards(emptyResources());
                            setShareModalOpen(true);
                          }}
                          className="pixel-btn px-3 py-3.5 bg-sky-600/30 hover:bg-sky-600/45 border-2 border-sky-400/60 text-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          title="Freely give resources to your teammate!"
                        >
                          <Handshake className="w-4 h-4" />
                          <span>Share</span>
                        </button>
                      )}

                      <button
                        onClick={onEndTurn}
                        className="pixel-btn px-3.5 py-3.5 bg-emerald-500 border-2 border-emerald-200 text-stone-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4" />
                        End
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Collapsible Themed Right Sidebar: Players + Tabbed Chat & Game Log */}
      {sidebarOpen && (
        <aside
          className="w-80 xl:w-96 border-l-2 flex flex-col shrink-0 z-20 shadow-2xl"
          style={{
            backgroundColor: mapTheme.sidebarBg,
            borderColor: mapTheme.borderColor,
          }}
        >
          {/* Players List */}
          <div className="p-3.5 border-b border-amber-700/30 max-h-[50%] overflow-y-auto space-y-2">
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-xs font-black uppercase tracking-wider text-amber-200/80">
                Players ({state.players.length})
              </span>
              <span className="text-xs font-black text-amber-400">
                {state.settings.teamsEnabled
                  ? `Team Goal: ${getTeamVpTarget(state, me.team || 'A')} VP`
                  : `First to ${state.settings.vpToWin} VP`}
              </span>
            </div>
            {state.settings.teamsEnabled && (() => {
              const activeTeams = TEAMS.filter((t) =>
                state.players.some((p) => !p.forfeited && p.team === t.id)
              );
              return (
                <div className="grid grid-cols-2 gap-1.5 pb-1">
                  {activeTeams.map((tm) => {
                    const members = state.players.filter((p) => !p.forfeited && p.team === tm.id);
                    const teamVp = members.reduce(
                      (sum, m) =>
                        sum + m.victoryPoints + (m.id === myPlayerId || m.team === me.team ? m.secretVictoryPoints : 0),
                      0
                    );
                    const goal = getTeamVpTarget(state, tm.id);
                    return (
                      <div
                        key={tm.id}
                        className="px-2.5 py-1.5 border text-xs font-extrabold flex items-center justify-between"
                        style={{
                          backgroundColor: tm.bg,
                          borderColor: tm.border,
                          color: tm.color,
                        }}
                      >
                        <span className="truncate">{tm.name}</span>
                        <span className="text-white font-black">
                          {teamVp}/{goal} VP
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {state.players.map((p, idx) => {
              const isTurn = idx === state.currentPlayerIndex;
              const isMe = p.id === myPlayerId;
              const cardCount = totalResources(p.resources);
              const devCount = p.devCards.filter((c) => !c.played).length;
              const shownVp = isMe ? p.victoryPoints + p.secretVictoryPoints : p.victoryPoints;
              const pHex = PLAYER_COLOR_HEX[p.color].fill;

              return (
                <div
                  key={p.id}
                  className={`relative overflow-hidden p-3 pl-4 rounded-xl border transition-all ${
                    isTurn
                      ? 'bg-[#262e40] border-amber-400 shadow-lg shadow-amber-500/15'
                      : 'bg-[#1d222f] border-amber-700/25'
                  }`}
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-2"
                    style={{ backgroundColor: pHex }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-extrabold text-sm text-amber-50 truncate">
                        {p.name}
                        {isMe && <span className="text-amber-400 ml-1.5">(You)</span>}
                      </span>
                      {state.settings.teamsEnabled && p.team && (() => {
                        const tm = TEAMS.find((t) => t.id === p.team);
                        if (!tm) return null;
                        return (
                          <span
                            className="text-[10px] px-1.5 py-0.5 font-extrabold border shrink-0"
                            style={{
                              backgroundColor: tm.bg,
                              borderColor: tm.border,
                              color: tm.color,
                            }}
                          >
                            {tm.name.replace('Team ', '')}
                          </span>
                        );
                      })()}
                      {p.isBot && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                          BOT
                        </span>
                      )}
                      {p.forfeited && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-600/30 border border-rose-400/50 text-rose-200 font-bold">
                          🏳️ FORFEIT
                        </span>
                      )}
                      {!p.isBot && !p.connected && !p.forfeited && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-rose-300 font-bold">
                          OFFLINE
                        </span>
                      )}
                    </div>
                    <div
                      className="px-2.5 py-0.5 rounded-lg bg-[#10141c] border border-amber-500/40 text-sm font-black text-amber-400 shrink-0"
                      title={
                        isMe && p.secretVictoryPoints > 0
                          ? `${p.victoryPoints} public VP + ${p.secretVictoryPoints} secret VP Dev Card(s) = ${shownVp} total VP`
                          : `${shownVp} Victory Points`
                      }
                    >
                      {isMe && p.secretVictoryPoints > 0
                        ? `${p.victoryPoints} (${shownVp}) VP`
                        : `${shownVp} VP`}
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 mt-1.5 text-xs text-stone-400 font-semibold">
                    <span>
                      Cards: <b className="text-amber-100">{cardCount}</b>
                    </span>
                    <span>
                      Dev: <b className="text-amber-100">{devCount}</b>
                    </span>
                    <span className={p.hasLongestRoad ? 'text-amber-300 font-black' : ''}>
                      Road: {p.longestRoadLength}
                    </span>
                    <span className={p.hasLargestArmy ? 'text-rose-300 font-black' : ''}>
                      Army: {p.knightsPlayed}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tabbed Chat & Activity Log */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex border-b border-amber-700/30 bg-[#121620]">
              <button
                onClick={() => setFeedTab('chat')}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  feedTab === 'chat'
                    ? 'border-amber-400 text-amber-300 bg-[#1d222f]'
                    : 'border-transparent text-stone-400 hover:text-amber-100'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat ({chatMessages.length})
              </button>
              <button
                onClick={() => setFeedTab('log')}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  feedTab === 'log'
                    ? 'border-amber-400 text-amber-300 bg-[#1d222f]'
                    : 'border-transparent text-stone-400 hover:text-amber-100'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                Game Log
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2 text-sm">
              {feedTab === 'chat' ? (
                chatMessages.length === 0 ? (
                  <div className="text-center py-8 text-stone-500 text-xs">
                    No messages yet — say hi to the table!
                  </div>
                ) : (
                  chatMessages.map((entry) => (
                    <div
                      key={entry.id}
                      className="bg-[#281e17] px-3 py-2 rounded-xl border border-amber-700/25 text-amber-50 leading-snug"
                    >
                      {entry.playerName && (
                        <span
                          className="font-extrabold mr-1.5"
                          style={{
                            color: entry.playerColor
                              ? PLAYER_COLOR_HEX[entry.playerColor].bg
                              : '#fbbf24',
                          }}
                        >
                          {entry.playerName}:
                        </span>
                      )}
                      <span>{entry.message}</span>
                    </div>
                  ))
                )
              ) : (
                gameLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`text-xs leading-relaxed ${
                      entry.kind === 'victory'
                        ? 'text-amber-300 font-bold bg-amber-500/15 p-2.5 rounded-xl border border-amber-500/35'
                        : entry.kind === 'robber'
                        ? 'text-rose-300 font-semibold'
                        : entry.kind === 'trade'
                        ? 'text-emerald-300 font-semibold'
                        : 'text-stone-300/85'
                    }`}
                  >
                    {entry.message}
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                onSendChat(chatInput);
                setChatInput('');
                setFeedTab('chat');
              }}
              className="p-3 border-t border-amber-700/30 bg-[#121620] flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#1f2533] border border-amber-700/30 focus:border-amber-400 focus:outline-none text-sm text-amber-50 placeholder:text-stone-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1c140d] font-bold cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Modals */}
      <TradeModal
        open={tradeOpen}
        onClose={() => {
          setTradeOpen(false);
          setCounterDraft(null);
        }}
        state={state}
        me={me}
        isMyTurn={isMyTurn}
        initialOffering={counterDraft?.offering || null}
        initialRequesting={counterDraft?.requesting || null}
        quickAddSignal={quickAddSignal}
        counterToPlayerId={counterDraft?.toPlayerId || null}
        counterToPlayerName={counterDraft?.toPlayerName || null}
        onBankTradeBundle={onBankTradeBundle}
        onCreateTrade={onCreateTrade}
      />

      <RobberModals
        state={state}
        me={me}
        onDiscard={onDiscard}
        onPickGold={onPickGold}
        onSteal={onSteal}
        devCardModal={devModal}
        onCloseDevModal={() => setDevModal(null)}
        onPlayYearOfPlenty={(r1, r2) => onPlayDevCard('year_of_plenty', { r1, r2 })}
        onPlayMonopoly={(resource) => onPlayDevCard('monopoly', { resource })}
      />

      {/* Fixed ANY (?) Wildcard Picker — renders cleanly above dock with ZERO scrollbar! */}
      {wildcardPickerOpen && !isSpectator && (me.wildcards || 0) > 0 && (
        <div
          className="pixel-panel fixed bottom-[108px] left-3 z-50 p-3 border-2 w-[280px] shadow-2xl"
          style={{
            backgroundColor: mapTheme.panelBg,
            borderColor: '#fbbf24',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-amber-200 uppercase">
              Use ANY (?) Card → Pick Resource
            </span>
            <button
              onClick={() => setWildcardPickerOpen(false)}
              className="text-stone-400 hover:text-white text-xs font-bold cursor-pointer px-1"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {RESOURCES.map((r) => (
              <button
                key={r}
                onClick={() => {
                  onConvertWildcard(r);
                  setWildcardPickerOpen(false);
                }}
                className="pixel-btn p-1.5 bg-[#222836] hover:bg-amber-500/30 border-2 border-amber-500/60 flex flex-col items-center cursor-pointer"
                title={`Convert 1 Any card into 1 ${RESOURCE_META[r].label}`}
              >
                <ResourceIcon type={r} className="w-7 h-7" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Fixed Dev Card Hover Detail Card — always visible cleanly above dock! */}
      {hoveredDevType && !isSpectator && (() => {
        const meta = DEV_CARD_META[hoveredDevType];
        const cardsOfType = unplayedDevCards.filter((c) => c.type === hoveredDevType);
        const playable =
          hoveredDevType !== 'victory_point' &&
          isMyTurn &&
          !state.playedDevCardThisTurn &&
          cardsOfType.some((c) => c.boughtTurn < state.turnNumber) &&
          (state.phase === 'main' || (state.phase === 'roll' && hoveredDevType === 'knight'));
        return (
          <div
            className="pixel-panel pointer-events-none fixed bottom-[108px] left-3 z-50 w-[300px] p-3.5 border-2 shadow-2xl"
            style={{
              backgroundColor: mapTheme.panelBg,
              borderColor: mapTheme.accentHex,
            }}
          >
            <div className="flex items-center gap-2.5 mb-2">
              <img
                src={meta.png}
                alt={meta.label}
                className="w-8 h-8 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
              <div>
                <div className="text-sm font-black text-amber-200 uppercase tracking-wide">
                  {meta.label} (×{cardsOfType.length})
                </div>
                <div className="text-xs font-bold">
                  {hoveredDevType === 'victory_point' ? (
                    <span className="text-amber-300">⭐ Automatic +1 Secret VP</span>
                  ) : playable ? (
                    <span className="text-emerald-300">▶ Click card to play now!</span>
                  ) : (
                    <span className="text-stone-400">⏳ Playable on your next turn</span>
                  )}
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{meta.desc}</p>
          </div>
        );
      })()}

      {/* Share Resources with Teammate Modal (Teams Mode) */}
      {shareModalOpen && !isSpectator && state.settings.teamsEnabled && myTeammates.length > 0 && (() => {
        const selectedAmt = totalResources(shareCards);
        return (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="pixel-panel w-full max-w-md bg-[#181c26] border-2 border-sky-400 p-5 text-[#f5efe6] space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-sky-500/20 border-2 border-sky-400/70">
                    <Handshake className="w-5 h-5 text-sky-300" />
                  </div>
                  <div>
                    <h3 className="font-black text-base text-sky-100">Share with Teammate</h3>
                    <p className="text-xs text-stone-400">
                      Gift resources freely — teammates also auto-pool when building!
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShareModalOpen(false)}
                  className="text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {myTeammates.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {myTeammates.map((mate) => (
                    <button
                      key={mate.id}
                      type="button"
                      onClick={() => setShareTargetId(mate.id)}
                      className={`px-3 py-1.5 border-2 text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                        shareTargetId === mate.id
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-[#10141c] border-white/15 text-stone-300'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 border border-white/70"
                        style={{ backgroundColor: PLAYER_COLOR_HEX[mate.color].fill }}
                      />
                      {mate.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-5 gap-2">
                {RESOURCES.map((r) => {
                  const avail = me.resources[r];
                  const picked = shareCards[r];
                  return (
                    <div
                      key={r}
                      className="bg-[#10141c] border-2 border-white/15 p-2 flex flex-col items-center gap-1.5"
                    >
                      <ResourceIcon type={r} className="w-7 h-7" />
                      <div className="text-[10px] text-stone-400 font-bold">Have {avail}</div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={picked <= 0}
                          onClick={() =>
                            setShareCards((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }))
                          }
                          className="w-6 h-6 bg-[#222836] disabled:opacity-30 text-white font-black text-xs cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-4 text-center text-xs font-black text-sky-300">
                          {picked}
                        </span>
                        <button
                          type="button"
                          disabled={picked >= avail}
                          onClick={() =>
                            setShareCards((prev) => ({
                              ...prev,
                              [r]: Math.min(avail, prev[r] + 1),
                            }))
                          }
                          className="w-6 h-6 bg-[#222836] disabled:opacity-30 text-white font-black text-xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => setShareModalOpen(false)}
                  className="pixel-btn py-2.5 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-500/50 text-amber-100 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={selectedAmt <= 0 || !shareTargetId}
                  onClick={() => {
                    onShareTeamResources(shareTargetId, shareCards);
                    setShareModalOpen(false);
                  }}
                  className="pixel-btn py-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 border-2 border-sky-200 text-stone-950 font-black text-xs cursor-pointer"
                >
                  🤝 Send {selectedAmt} Card{selectedAmt === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Forfeit & Donate All Resources Modal */}
      {forfeitModalOpen && !isSpectator && !me.forfeited && (() => {
        const activeOpponents = state.players.filter((p) => p.id !== myPlayerId && !p.forfeited);
        const totalHand = totalResources(me.resources) + (me.wildcards || 0);
        return (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="pixel-panel w-full max-w-md bg-[#181c26] border-2 border-rose-500 p-5 text-[#f5efe6] space-y-4 shadow-2xl">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-500/20 border-2 border-rose-400/70">
                  <Flag className="w-5 h-5 text-rose-300" />
                </div>
                <div>
                  <h3 className="font-black text-base text-rose-100">Forfeit Match?</h3>
                  <p className="text-xs text-stone-400">
                    Give away all {totalHand} of your resource card(s) and surrender.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                  Who gets all your resources?
                </div>
                <button
                  type="button"
                  onClick={() => setForfeitRecipientId('split')}
                  className={`w-full text-left px-3 py-2.5 border-2 text-xs font-bold flex items-center justify-between cursor-pointer ${
                    forfeitRecipientId === 'split'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-[#10141c] border-white/15 text-stone-300 hover:border-amber-500/50'
                  }`}
                >
                  <span>⚖️ Split Evenly Among All Remaining Players</span>
                  {forfeitRecipientId === 'split' && <Check className="w-4 h-4 text-amber-300" />}
                </button>
                <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto">
                  {activeOpponents.map((opp) => {
                    const selected = forfeitRecipientId === opp.id;
                    return (
                      <button
                        key={opp.id}
                        type="button"
                        onClick={() => setForfeitRecipientId(opp.id)}
                        className={`w-full text-left px-3 py-2 border-2 text-xs font-bold flex items-center justify-between cursor-pointer ${
                          selected
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                            : 'bg-[#10141c] border-white/15 text-stone-200 hover:border-amber-500/50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 border border-white/70 shrink-0"
                            style={{ backgroundColor: PLAYER_COLOR_HEX[opp.color].fill }}
                          />
                          Give all cards to {opp.name}
                        </span>
                        {selected && <Check className="w-4 h-4 text-emerald-300" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => setForfeitModalOpen(false)}
                  className="pixel-btn py-2.5 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-500/50 text-amber-100 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setForfeitModalOpen(false);
                    onForfeit(forfeitRecipientId === 'split' ? null : forfeitRecipientId);
                  }}
                  className="pixel-btn py-2.5 bg-rose-600 hover:bg-rose-500 border-2 border-rose-300 text-white font-black text-xs cursor-pointer"
                >
                  🏳️ Confirm Forfeit
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Are You Sure? Leave Match Confirmation */}
      {confirmLeaveOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="pixel-panel w-full max-w-sm bg-[#181c26] border-2 border-amber-500/80 p-5 text-[#f5efe6] space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-rose-500/20 border-2 border-rose-400/60">
                <LogOut className="w-5 h-5 text-rose-300" />
              </div>
              <div>
                <h3 className="font-black text-base text-amber-50">Leave Match?</h3>
                <p className="text-xs text-stone-400">Are you sure you want to exit?</p>
              </div>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed bg-[#10141c] p-3 border border-amber-700/35">
              Your seat &amp; cards stay reserved in room{' '}
              <span className="font-mono font-bold text-amber-300">#{state.roomCode}</span> — you
              can reconnect anytime from the home screen!
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => setConfirmLeaveOpen(false)}
                className="pixel-btn py-2.5 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-500/50 text-amber-100 font-bold text-xs cursor-pointer"
              >
                Stay in Game
              </button>
              <button
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  onLeave();
                }}
                className="pixel-btn py-2.5 bg-rose-600 hover:bg-rose-500 border-2 border-rose-300 text-white font-bold text-xs cursor-pointer"
              >
                Yes, Leave
              </button>
            </div>
          </div>
        </div>
      )}

      <VictoryModal
        state={state}
        isHost={isHost}
        matchRecord={matchRecord}
        onRematch={onRematch}
        onLeave={onLeave}
      />
    </div>
  );
};
