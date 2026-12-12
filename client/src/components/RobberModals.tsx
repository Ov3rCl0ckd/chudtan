import React, { useState } from 'react';
import {
  GameState,
  PLAYER_COLOR_HEX,
  PlayerState,
  RESOURCES,
  ResourceMap,
  ResourceType,
  emptyResources,
  totalResources,
} from '@catan/shared';
import { RESOURCE_META } from '../lib/uiHelpers';
import { ResourceIcon } from './ResourceIcon';

interface RobberModalsProps {
  state: GameState;
  me: PlayerState;
  onDiscard: (cards: ResourceMap) => void;
  onPickGold: (picks: ResourceMap) => void;
  onSteal: (targetId: string) => void;
  devCardModal: null | 'year_of_plenty' | 'monopoly';
  onCloseDevModal: () => void;
  onPlayYearOfPlenty: (r1: ResourceType, r2: ResourceType) => void;
  onPlayMonopoly: (res: ResourceType) => void;
}

export const RobberModals: React.FC<RobberModalsProps> = ({
  state,
  me,
  onDiscard,
  onPickGold,
  onSteal,
  devCardModal,
  onCloseDevModal,
  onPlayYearOfPlenty,
  onPlayMonopoly,
}) => {
  const [discardSel, setDiscardSel] = useState<ResourceMap>(emptyResources());
  const [goldSel, setGoldSel] = useState<ResourceMap>(emptyResources());
  const [yop1, setYop1] = useState<ResourceType>('wheat');
  const [yop2, setYop2] = useState<ResourceType>('ore');

  const needDiscard = state.phase === 'discard' ? state.pendingDiscards[me.id] || 0 : 0;
  const needGold = state.phase === 'gold_pick' ? state.pendingGoldPicks[me.id] || 0 : 0;
  const isMySteal =
    state.phase === 'robber_steal' &&
    state.players[state.currentPlayerIndex]?.id === me.id &&
    state.stealCandidates.length > 0;

  if (needDiscard > 0) {
    const selectedTotal = totalResources(discardSel);
    return (
      <div className="fixed bottom-[112px] left-3 z-40 w-[345px] max-w-[90vw]">
        <div className="pixel-panel bg-[#181c26]/96 backdrop-blur-md border-2 border-rose-500/80 p-4 shadow-2xl text-[#f5efe6]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-rose-400 uppercase tracking-wider">
              Robber — Discard Cards
            </h3>
            <span className="text-xs font-bold text-amber-200">
              {selectedTotal}/{needDiscard}
            </span>
          </div>
          <p className="text-xs text-stone-300 mt-1">
            7 rolled! Choose <b>{needDiscard}</b> cards to discard:
          </p>
          <div className="grid grid-cols-5 gap-1.5 my-3">
            {RESOURCES.map((r) => (
              <div
                key={r}
                className="p-1.5 bg-[#222836] border border-amber-700/40 text-center flex flex-col items-center"
              >
                <ResourceIcon type={r} className="w-6 h-6" />
                <div className="text-[10px] text-stone-400 mt-0.5">{me.resources[r]}</div>
                <div className="text-sm font-black text-amber-100">{discardSel[r]}</div>
                <div className="flex justify-center gap-1 mt-1">
                  <button
                    onClick={() =>
                      setDiscardSel((p) => ({ ...p, [r]: Math.max(0, p[r] - 1) }))
                    }
                    className="w-5 h-5 bg-[#131720] hover:bg-stone-700 border border-amber-700/40 text-xs font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    onClick={() =>
                      setDiscardSel((p) => ({
                        ...p,
                        [r]:
                          selectedTotal < needDiscard
                            ? Math.min(me.resources[r], p[r] + 1)
                            : p[r],
                      }))
                    }
                    className="w-5 h-5 bg-[#131720] hover:bg-stone-700 border border-amber-700/40 text-xs font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            disabled={selectedTotal !== needDiscard}
            onClick={() => {
              onDiscard(discardSel);
              setDiscardSel(emptyResources());
            }}
            className="pixel-btn w-full py-2.5 font-bold text-xs bg-rose-500 border-2 border-rose-200 disabled:bg-stone-800 disabled:border-stone-700 disabled:text-stone-500 text-white cursor-pointer"
          >
            CONFIRM DISCARD
          </button>
        </div>
      </div>
    );
  }

  if (needGold > 0) {
    const selectedTotal = totalResources(goldSel);
    return (
      <div className="fixed bottom-[112px] left-3 z-40 w-[345px] max-w-[90vw]">
        <div className="pixel-panel bg-[#181c26]/96 backdrop-blur-md border-2 border-amber-400 p-4 shadow-2xl text-[#f5efe6]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-amber-300 uppercase tracking-wider">
              Gold River Bonus!
            </h3>
            <span className="text-xs font-bold text-amber-200">
              {selectedTotal}/{needGold}
            </span>
          </div>
          <p className="text-xs text-stone-300 mt-1">
            Pick <b>{needGold}</b> free resource(s):
          </p>
          <div className="grid grid-cols-5 gap-1.5 my-3">
            {RESOURCES.map((r) => (
              <div
                key={r}
                className="p-1.5 bg-[#222836] border border-amber-700/40 text-center flex flex-col items-center"
              >
                <ResourceIcon type={r} className="w-6 h-6" />
                <div className="text-sm font-black text-amber-300 my-1">{goldSel[r]}</div>
                <div className="flex justify-center gap-1">
                  <button
                    onClick={() => setGoldSel((p) => ({ ...p, [r]: Math.max(0, p[r] - 1) }))}
                    className="w-5 h-5 bg-[#131720] hover:bg-stone-700 border border-amber-700/40 text-xs font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    onClick={() =>
                      setGoldSel((p) => ({
                        ...p,
                        [r]: selectedTotal < needGold ? p[r] + 1 : p[r],
                      }))
                    }
                    className="w-5 h-5 bg-[#131720] hover:bg-stone-700 border border-amber-700/40 text-xs font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            disabled={selectedTotal !== needGold}
            onClick={() => {
              onPickGold(goldSel);
              setGoldSel(emptyResources());
            }}
            className="pixel-btn w-full py-2.5 font-bold text-xs bg-amber-400 border-2 border-amber-200 disabled:bg-stone-800 disabled:border-stone-700 disabled:text-stone-500 text-[#1c140d] cursor-pointer"
          >
            CLAIM GOLD
          </button>
        </div>
      </div>
    );
  }

  if (isMySteal) {
    return (
      <div className="fixed bottom-[112px] left-3 z-40 w-[310px] max-w-[90vw]">
        <div className="pixel-panel bg-[#181c26]/96 backdrop-blur-md border-2 border-rose-500/80 p-4 shadow-2xl text-[#f5efe6]">
          <h3 className="text-sm font-black text-rose-400 uppercase tracking-wider">
            Choose Player to Rob
          </h3>
          <p className="text-xs text-stone-300 mt-1">Steal 1 random card from:</p>
          <div className="space-y-2 mt-3">
            {state.stealCandidates.map((pid) => {
              const p = state.players.find((pl) => pl.id === pid);
              if (!p) return null;
              return (
                <button
                  key={pid}
                  onClick={() => onSteal(pid)}
                  className="pixel-btn w-full flex items-center justify-between px-3.5 py-2.5 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-700/45 hover:border-rose-400 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 border border-white/60"
                      style={{ backgroundColor: PLAYER_COLOR_HEX[p.color].fill }}
                    />
                    <span className="font-bold text-sm text-amber-50">{p.name}</span>
                  </div>
                  <span className="text-xs font-bold text-amber-300">
                    {totalResources(p.resources)} cards
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (devCardModal === 'year_of_plenty') {
    return (
      <div className="fixed bottom-[112px] left-3 z-40 w-[345px] max-w-[90vw]">
        <div className="pixel-panel bg-[#181c26]/96 backdrop-blur-md border-2 border-emerald-500/80 p-4 shadow-2xl text-[#f5efe6]">
          <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wider">
            Year of Plenty
          </h3>
          <p className="text-xs text-stone-300 mt-1">Pick 2 free resources from the bank:</p>
          <div className="space-y-2.5 my-3">
            <div>
              <div className="text-[11px] font-bold text-stone-400 mb-1">1st Resource</div>
              <div className="grid grid-cols-5 gap-1.5">
                {RESOURCES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setYop1(r)}
                    className={`pixel-btn p-1.5 border-2 flex justify-center cursor-pointer ${
                      yop1 === r
                        ? 'border-emerald-400 bg-emerald-500/25'
                        : 'border-amber-700/40 bg-[#222836]'
                    }`}
                  >
                    <ResourceIcon type={r} className="w-6 h-6" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-stone-400 mb-1">2nd Resource</div>
              <div className="grid grid-cols-5 gap-1.5">
                {RESOURCES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setYop2(r)}
                    className={`pixel-btn p-1.5 border-2 flex justify-center cursor-pointer ${
                      yop2 === r
                        ? 'border-emerald-400 bg-emerald-500/25'
                        : 'border-amber-700/40 bg-[#222836]'
                    }`}
                  >
                    <ResourceIcon type={r} className="w-6 h-6" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onCloseDevModal}
              className="pixel-btn flex-1 py-2 bg-[#222836] border border-stone-600 text-stone-300 text-xs font-bold cursor-pointer"
            >
              CANCEL
            </button>
            <button
              onClick={() => {
                onPlayYearOfPlenty(yop1, yop2);
                onCloseDevModal();
              }}
              className="pixel-btn flex-1 py-2 bg-emerald-500 border-2 border-emerald-200 text-stone-950 text-xs font-bold cursor-pointer"
            >
              CLAIM BOTH
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (devCardModal === 'monopoly') {
    return (
      <div className="fixed bottom-[112px] left-3 z-40 w-[345px] max-w-[90vw]">
        <div className="pixel-panel bg-[#181c26]/96 backdrop-blur-md border-2 border-purple-500/80 p-4 shadow-2xl text-[#f5efe6]">
          <h3 className="text-sm font-black text-purple-300 uppercase tracking-wider">Monopoly</h3>
          <p className="text-xs text-stone-300 mt-1">
            Claim ALL cards of one resource from every opponent:
          </p>
          <div className="grid grid-cols-5 gap-1.5 my-3">
            {RESOURCES.map((r) => (
              <button
                key={r}
                onClick={() => {
                  onPlayMonopoly(r);
                  onCloseDevModal();
                }}
                className="pixel-btn p-2 border-2 border-amber-700/40 bg-[#222836] hover:border-purple-400 hover:bg-purple-500/25 flex flex-col items-center cursor-pointer"
              >
                <ResourceIcon type={r} className="w-6 h-6" />
                <span className="text-[9px] font-bold text-stone-200 mt-1">
                  {RESOURCE_META[r].label.slice(0, 5)}
                </span>
              </button>
            ))}
          </div>
          <button
            onClick={onCloseDevModal}
            className="pixel-btn w-full py-2 bg-[#222836] border border-stone-600 text-stone-300 text-xs font-bold cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      </div>
    );
  }

  return null;
};
