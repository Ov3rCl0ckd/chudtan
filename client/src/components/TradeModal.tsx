import React, { useEffect, useState } from 'react';
import {
  GameState,
  PlayerState,
  RESOURCES,
  ResourceMap,
  ResourceType,
  canBankTradeBundle,
  emptyResources,
  getTradeRate,
  totalResources,
} from '@catan/shared';
import { ArrowLeftRight, Landmark, RotateCcw, Users, X } from 'lucide-react';
import { RESOURCE_META } from '../lib/uiHelpers';
import { ResourceIcon } from './ResourceIcon';

interface TradeModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  me: PlayerState;
  isMyTurn: boolean;
  initialOffering?: ResourceMap | null;
  initialRequesting?: ResourceMap | null;
  quickAddSignal?: { resource: ResourceType; mode: 'give' | 'want'; seq: number } | null;
  counterToPlayerId?: string | null;
  counterToPlayerName?: string | null;
  onBankTradeBundle: (offering: ResourceMap, requesting: ResourceMap) => void;
  onCreateTrade: (
    offering: ResourceMap,
    requesting: ResourceMap,
    toPlayerId?: string | null,
    offeringAny?: number,
    requestingAny?: number
  ) => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  open,
  onClose,
  state,
  me,
  isMyTurn,
  initialOffering,
  initialRequesting,
  quickAddSignal,
  counterToPlayerId,
  counterToPlayerName,
  onBankTradeBundle,
  onCreateTrade,
}) => {
  const [offering, setOffering] = useState<ResourceMap>(emptyResources());
  const [requesting, setRequesting] = useState<ResourceMap>(emptyResources());
  const [offeringAny, setOfferingAny] = useState(0);
  const [requestingAny, setRequestingAny] = useState(0);
  const lastSeqRef = React.useRef<number>(0);

  useEffect(() => {
    if (open) {
      setOffering(initialOffering ? { ...initialOffering } : emptyResources());
      setRequesting(initialRequesting ? { ...initialRequesting } : emptyResources());
      setOfferingAny(0);
      setRequestingAny(0);
    }
  }, [open, initialOffering, initialRequesting]);

  // Clicking a resource card in your hand while Trade is open increments it (+1) without resetting!
  useEffect(() => {
    if (!open || !quickAddSignal || quickAddSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = quickAddSignal.seq;
    const { resource, mode } = quickAddSignal;
    if (mode === 'give') {
      setRequesting((prev) => (prev[resource] > 0 ? { ...prev, [resource]: 0 } : prev));
      setOffering((prev) => ({
        ...prev,
        [resource]: Math.min(me.resources[resource], prev[resource] + 1),
      }));
    } else {
      setOffering((prev) => (prev[resource] > 0 ? { ...prev, [resource]: 0 } : prev));
      setRequesting((prev) => ({ ...prev, [resource]: prev[resource] + 1 }));
    }
  }, [open, quickAddSignal, me.resources]);

  if (!open || !state.board) return null;

  const isCounter = Boolean(counterToPlayerId);
  const totalOff = totalResources(offering) + offeringAny;
  const totalReq = totalResources(requesting) + requestingAny;
  const hasAnyCard = offeringAny > 0 || requestingAny > 0;
  const hasSameResourceOverlap = RESOURCES.some((r) => offering[r] > 0 && requesting[r] > 0);
  const canBank =
    isMyTurn &&
    !isCounter &&
    !hasAnyCard &&
    canBankTradeBundle(state.board, me, offering, requesting);
  const canPropose =
    !hasSameResourceOverlap &&
    totalOff > 0 &&
    totalReq > 0 &&
    RESOURCES.every((r) => offering[r] <= me.resources[r]) &&
    totalOff <= totalResources(me.resources);
  const remainingAnyToGive = Math.max(0, totalResources(me.resources) - totalOff);

  const addGive = (r: ResourceType, amount = 1) => {
    // Official Catan rule: cannot offer and request the same resource; clear it from Want if present
    setRequesting((prev) => (prev[r] > 0 ? { ...prev, [r]: 0 } : prev));
    setOffering((prev) => ({
      ...prev,
      [r]: Math.min(me.resources[r], prev[r] + amount),
    }));
  };

  const removeGive = (r: ResourceType) => {
    setOffering((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }));
  };

  const addWant = (r: ResourceType) => {
    // Official Catan rule: cannot request a resource you are offering; clear it from Give if present
    setOffering((prev) => (prev[r] > 0 ? { ...prev, [r]: 0 } : prev));
    setRequesting((prev) => ({ ...prev, [r]: prev[r] + 1 }));
  };

  const removeWant = (r: ResourceType) => {
    setRequesting((prev) => ({ ...prev, [r]: Math.max(0, prev[r] - 1) }));
  };

  const renderTrayCards = (
    map: ResourceMap,
    anyCount: number,
    onRemove: (r: ResourceType) => void,
    onRemoveAny: () => void,
    emptyText: string
  ) => {
    const items: ResourceType[] = [];
    for (const r of RESOURCES) {
      for (let i = 0; i < map[r]; i++) items.push(r);
    }
    if (items.length === 0 && anyCount === 0) {
      return <span className="text-xs text-stone-500">{emptyText}</span>;
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((r, idx) => (
          <button
            key={`${r}_${idx}`}
            onClick={() => onRemove(r)}
            className="pixel-card w-11 h-12 bg-[#222836] border-2 border-amber-400/70 hover:border-rose-400 flex items-center justify-center cursor-pointer relative group"
            title={`Click to remove 1 ${RESOURCE_META[r].label}`}
          >
            <ResourceIcon type={r} className="w-7 h-7" />
            <span className="hidden group-hover:flex absolute inset-0 bg-rose-600/80 items-center justify-center text-xs font-black text-white">
              −
            </span>
          </button>
        ))}
        {Array.from({ length: anyCount }).map((_, idx) => (
          <button
            key={`any_${idx}`}
            onClick={onRemoveAny}
            className="pixel-card w-11 h-12 bg-amber-950/90 border-2 border-amber-300 hover:border-rose-400 flex flex-col items-center justify-center cursor-pointer relative group"
            title="Click to remove 1 Any (?) card"
          >
            <span className="text-lg font-black text-amber-300 leading-none">?</span>
            <span className="text-[9px] font-bold text-amber-200 uppercase">ANY</span>
            <span className="hidden group-hover:flex absolute inset-0 bg-rose-600/80 items-center justify-center text-xs font-black text-white">
              −
            </span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="fixed bottom-[112px] left-3 z-40 w-[390px] max-w-[92vw] pointer-events-auto">
      <div className="pixel-panel w-full bg-[#181c26]/96 backdrop-blur-md border-2 border-amber-500/75 overflow-hidden text-[#f5efe6] shadow-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b-2 border-amber-700/40 bg-[#131720]">
          <div className="flex items-center gap-1.5 font-bold text-amber-200 text-xs truncate">
            <ArrowLeftRight className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              {isCounter ? `COUNTER → ${counterToPlayerName}` : 'TRADE'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => {
                setOffering(emptyResources());
                setRequesting(emptyResources());
                setOfferingAny(0);
                setRequestingAny(0);
              }}
              className="p-1 px-2 text-[11px] font-bold text-stone-300 hover:text-amber-200 bg-[#222836] border border-amber-700/40 flex items-center gap-1 cursor-pointer"
              title="Clear trade"
            >
              <RotateCcw className="w-3 h-3" />
              Clear
            </button>
            <button
              onClick={onClose}
              className="p-1 text-stone-400 hover:text-white bg-[#222836] border border-amber-700/40 cursor-pointer"
              title="Close Trade Panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3.5 space-y-3 max-h-[66vh] overflow-y-auto">
          {/* WANT SECTION (Top — closer to Bank / Opponents) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Want ({totalReq})
              </span>
              <span className="text-[11px] text-stone-400">Click tray card to remove</span>
            </div>

            <div className="min-h-[48px] p-1.5 bg-[#10141c] border-2 border-amber-700/35 flex items-center">
              {renderTrayCards(
                requesting,
                requestingAny,
                removeWant,
                () => setRequestingAny((c) => Math.max(0, c - 1)),
                'Click resources to request...'
              )}
            </div>

            <div className="grid grid-cols-6 gap-1">
              {RESOURCES.map((r) => {
                const blockedByGive = offering[r] > 0;
                return (
                  <button
                    key={r}
                    disabled={blockedByGive}
                    onClick={() => addWant(r)}
                    className="pixel-btn p-1.5 bg-[#222836] border-2 border-emerald-600/45 hover:border-emerald-400 disabled:opacity-30 disabled:cursor-not-allowed flex flex-col items-center cursor-pointer"
                    title={
                      blockedByGive
                        ? `Cannot request ${RESOURCE_META[r].label} while offering it`
                        : `Request +1 ${RESOURCE_META[r].label}`
                    }
                  >
                    <ResourceIcon type={r} className="w-6 h-6" />
                    <span className="text-[10px] font-bold text-emerald-200 mt-0.5 truncate max-w-full">
                      {r === 'wood' ? 'Wood' : RESOURCE_META[r].label}
                    </span>
                  </button>
                );
              })}
              {/* ANY (?) Want Card */}
              <button
                onClick={() => setRequestingAny((c) => c + 1)}
                className="pixel-btn p-1.5 bg-emerald-950/75 border-2 border-emerald-400/70 hover:border-emerald-200 flex flex-col items-center justify-center cursor-pointer"
                title="Request ANY card (let other players offer what they have!)"
              >
                <span className="text-lg font-black text-emerald-300 leading-none">?</span>
                <span className="text-[10px] font-bold text-emerald-200 mt-0.5">+ANY</span>
              </button>
            </div>
          </div>

          {/* GIVE SECTION (Bottom — right above your hand cards!) */}
          <div className="space-y-1.5 pt-2 border-t border-amber-700/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                Give ({totalOff})
              </span>
            </div>

            <div className="min-h-[48px] p-1.5 bg-[#10141c] border-2 border-amber-700/35 flex items-center">
              {renderTrayCards(
                offering,
                offeringAny,
                removeGive,
                () => setOfferingAny((c) => Math.max(0, c - 1)),
                'Click your resources below...'
              )}
            </div>

            <div className="grid grid-cols-6 gap-1">
              {RESOURCES.map((r) => {
                const avail = Math.min(
                  me.resources[r] - offering[r],
                  remainingAnyToGive
                );
                const rate = getTradeRate(state.board!, me.id, r);
                return (
                  <div key={r} className="flex flex-col gap-1">
                    <button
                      disabled={avail <= 0}
                      onClick={() => addGive(r, 1)}
                      className="pixel-btn p-1.5 bg-[#222836] border-2 border-amber-700/45 hover:border-amber-400 disabled:opacity-35 flex flex-col items-center cursor-pointer"
                      title={`Add 1 ${RESOURCE_META[r].label} (${avail} left)`}
                    >
                      <ResourceIcon type={r} className="w-6 h-6" />
                      <span className="text-[11px] font-bold text-amber-100 mt-0.5">{avail}</span>
                    </button>
                    {isMyTurn && !isCounter && (
                      <button
                        disabled={avail < rate}
                        onClick={() => addGive(r, rate)}
                        className="py-0.5 text-[10px] font-bold bg-[#131720] hover:bg-amber-500/25 disabled:opacity-30 border border-amber-600/40 text-amber-300 cursor-pointer"
                        title={`Quick-add ${rate} for Bank (${rate}:1)`}
                      >
                        {rate}:1
                      </button>
                    )}
                  </div>
                );
              })}
              {/* ANY (?) Give Card */}
              <div className="flex flex-col gap-1">
                <button
                  disabled={remainingAnyToGive <= 0}
                  onClick={() => setOfferingAny((c) => c + 1)}
                  className="pixel-btn p-1.5 bg-amber-950/75 border-2 border-amber-400/70 hover:border-amber-200 disabled:opacity-35 flex flex-col items-center justify-center cursor-pointer h-[52px]"
                  title="Offer ANY card from your hand (open player trade)"
                >
                  <span className="text-lg font-black text-amber-300 leading-none">?</span>
                  <span className="text-[10px] font-bold text-amber-200 mt-0.5">ANY</span>
                </button>
              </div>
            </div>
          </div>

          {/* Dual Colonist.io Submit Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-amber-700/30">
            {isMyTurn && !isCounter ? (
              <button
                disabled={!canBank}
                onClick={() => {
                  onBankTradeBundle(offering, requesting);
                  onClose();
                }}
                className="pixel-btn py-2.5 px-2 bg-amber-400 border-2 border-amber-200 disabled:bg-[#222836] disabled:border-stone-700 disabled:text-stone-500 text-[#1c140d] font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Landmark className="w-3.5 h-3.5" />
                {canBank ? 'BANK ✓' : 'BANK'}
              </button>
            ) : (
              <button
                onClick={onClose}
                className="pixel-btn py-2.5 px-2 bg-[#222836] border-2 border-stone-600 text-stone-300 font-bold text-[11px] cursor-pointer"
              >
                CANCEL
              </button>
            )}

            <button
              disabled={!canPropose}
              onClick={() => {
                onCreateTrade(
                  offering,
                  requesting,
                  counterToPlayerId || null,
                  offeringAny,
                  requestingAny
                );
                onClose();
              }}
              className="pixel-btn py-2.5 px-2 bg-emerald-500 border-2 border-emerald-200 disabled:bg-[#222836] disabled:border-stone-700 disabled:text-stone-500 text-stone-950 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              {isCounter ? 'COUNTER' : 'TRADE'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
