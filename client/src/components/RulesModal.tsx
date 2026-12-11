import React, { useState } from 'react';
import { BookOpen, Hammer, Sparkles, Trophy, X } from 'lucide-react';
import { ResourceIcon } from './ResourceIcon';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  vpToWin?: number;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose, vpToWin = 10 }) => {
  const [tab, setTab] = useState<'win' | 'build' | 'cards'>('win');

  if (!open) return null;

  return (
    <div className="fixed top-16 right-3 bottom-4 z-40 w-[390px] max-w-[92vw] pointer-events-auto flex flex-col">
      <div className="pixel-panel w-full h-full flex flex-col bg-[#1e1611]/96 backdrop-blur-md border-2 border-amber-500/70 overflow-hidden text-[#f5efe6] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#17110d] border-b-2 border-amber-700/40 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-amber-500/20 border-2 border-amber-400/50">
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xs font-black text-amber-50 tracking-wide">
                SETTLER&apos;S RULEBOOK
              </h2>
              <p className="text-[11px] text-stone-400">
                How to Play &amp; Win ({vpToWin} VP)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white bg-[#2a2018] border border-amber-700/40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b-2 border-amber-700/35 bg-[#17110d] shrink-0">
          <button
            onClick={() => setTab('win')}
            className={`flex-1 py-2.5 text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 border-b-2 cursor-pointer ${
              tab === 'win'
                ? 'border-amber-400 text-amber-300 bg-[#2a2018]'
                : 'border-transparent text-stone-400 hover:text-amber-100'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Win
          </button>
          <button
            onClick={() => setTab('build')}
            className={`flex-1 py-2.5 text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 border-b-2 cursor-pointer ${
              tab === 'build'
                ? 'border-amber-400 text-amber-300 bg-[#2a2018]'
                : 'border-transparent text-stone-400 hover:text-amber-100'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            Build
          </button>
          <button
            onClick={() => setTab('cards')}
            className={`flex-1 py-2.5 text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1 border-b-2 cursor-pointer ${
              tab === 'cards'
                ? 'border-amber-400 text-amber-300 bg-[#2a2018]'
                : 'border-transparent text-stone-400 hover:text-amber-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {tab === 'win' && (
            <>
              <div className="p-4 bg-amber-500/15 border-2 border-amber-400/50">
                <div className="text-xs font-black uppercase tracking-wider text-amber-300 mb-1">
                  Victory Objective
                </div>
                <p className="text-amber-50 leading-relaxed">
                  Be the first settler to reach{' '}
                  <b className="text-amber-300">{vpToWin} Victory Points (VP)</b> on{' '}
                  <b>your own turn</b> to win the game!
                </p>
              </div>

              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200 mb-2.5">
                  Ways to Earn Victory Points
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 bg-[#2a2018] border border-amber-700/35 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-amber-50">Settlement</div>
                      <div className="text-xs text-stone-400">Max 5 on board</div>
                    </div>
                    <span className="px-2.5 py-1 bg-[#17110d] border border-amber-500/40 text-amber-300 font-black text-xs">
                      +1 VP
                    </span>
                  </div>
                  <div className="p-3 bg-[#2a2018] border border-amber-700/35 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-amber-50">City</div>
                      <div className="text-xs text-stone-400">Upgrades a Settlement (max 4)</div>
                    </div>
                    <span className="px-2.5 py-1 bg-[#17110d] border border-amber-500/40 text-amber-300 font-black text-xs">
                      +2 VP
                    </span>
                  </div>
                  <div className="p-3 bg-[#2a2018] border border-amber-700/35 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-sky-300">Longest Road</div>
                      <div className="text-xs text-stone-400">5+ continuous roads (beat to steal)</div>
                    </div>
                    <span className="px-2.5 py-1 bg-[#17110d] border border-sky-400/40 text-sky-300 font-black text-xs">
                      +2 VP
                    </span>
                  </div>
                  <div className="p-3 bg-[#2a2018] border border-amber-700/35 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-rose-300">Largest Army</div>
                      <div className="text-xs text-stone-400">3+ Knights played (beat to steal)</div>
                    </div>
                    <span className="px-2.5 py-1 bg-[#17110d] border border-rose-400/40 text-rose-300 font-black text-xs">
                      +2 VP
                    </span>
                  </div>
                  <div className="p-3 bg-[#2a2018] border border-amber-700/35 flex justify-between items-center sm:col-span-2">
                    <div>
                      <div className="font-bold text-amber-300">Victory Point Dev Card</div>
                      <div className="text-xs text-stone-400">
                        Kept secret from opponents until you reach the VP goal!
                      </div>
                    </div>
                    <span className="px-2.5 py-1 bg-[#17110d] border border-amber-500/40 text-amber-300 font-black text-xs">
                      +1 VP
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200">
                  Turn Flow &amp; Setup
                </h3>
                <ul className="space-y-1.5 text-xs text-stone-300 leading-relaxed list-disc pl-5">
                  <li>
                    <b>Snake Draft Setup:</b> Players place 1st Settlement + Road (1→N), then 2nd
                    Settlement + Road in reverse (N→1). Your 2nd settlement grants starting
                    resources from adjacent tiles.
                  </li>
                  <li>
                    <b>Distance Rule:</b> Settlements must always be at least 2 road edges away
                    from any other settlement or city.
                  </li>
                  <li>
                    <b>Roll &amp; Collect:</b> Roll 2d6 every turn. Matching tiles produce{' '}
                    <b>1 resource per Settlement</b> and <b>2 per City</b>. Gold Rivers let you
                    pick any resource!
                  </li>
                </ul>
              </div>
            </>
          )}

          {tab === 'build' && (
            <>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200 mb-2.5">
                  Building Costs
                </h3>
                <div className="space-y-2">
                  {[
                    {
                      name: 'Road',
                      note: 'Connects to your roads/buildings; cannot cross opponent houses',
                      cost: ['wood', 'brick'] as const,
                    },
                    {
                      name: 'Settlement (+1 VP)',
                      note: 'Must touch your road and obey the Distance Rule',
                      cost: ['wood', 'brick', 'sheep', 'wheat'] as const,
                    },
                    {
                      name: 'City (+2 VP)',
                      note: 'Upgrades one of your settlements; produces 2x resources',
                      cost: ['wheat', 'wheat', 'ore', 'ore', 'ore'] as const,
                    },
                    {
                      name: 'Development Card',
                      note: 'Knight, +1 VP, Road Building, Year of Plenty, or Monopoly',
                      cost: ['sheep', 'wheat', 'ore'] as const,
                    },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="p-3 bg-[#2a2018] border border-amber-700/35 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-amber-50">{item.name}</div>
                        <div className="text-xs text-stone-400">{item.note}</div>
                      </div>
                      <div className="flex items-center gap-1 bg-[#17110d] px-2.5 py-1.5 border border-amber-700/35">
                        {item.cost.map((r, i) => (
                          <ResourceIcon key={`${r}_${i}`} type={r} className="w-5 h-5" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200">
                  Trading &amp; Harbor Ports
                </h3>
                <ul className="space-y-1.5 text-xs text-stone-300 leading-relaxed list-disc pl-5">
                  <li>
                    <b>Bank Trade (4:1):</b> Trade any 4 identical resources for 1 resource of your
                    choice during your turn.
                  </li>
                  <li>
                    <b>Harbor Ports (3:1 &amp; 2:1):</b> Build a settlement on a coastal port to
                    unlock <b>3:1</b> (any resource) or <b>2:1</b> (specific resource) bank rates!
                  </li>
                  <li>
                    <b>Player Trades:</b> Offer cards to the table — players can click <b>✓</b>,{' '}
                    <b>✗</b>, or <b>Counter</b>. Click any green accepting player to finalize the
                    deal. Same-resource trades (e.g. Brick for Brick) are not allowed.
                  </li>
                </ul>
              </div>
            </>
          )}

          {tab === 'cards' && (
            <>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200 mb-2.5">
                  Development Cards (Max 1 played per turn • not on turn bought)
                </h3>
                <div className="space-y-2">
                  {[
                    {
                      name: 'Knight',
                      png: '/assets/dev/knight.png',
                      desc: 'Move the Robber & steal 1 random card from an adjacent opponent. Counts toward Largest Army (3+ = +2 VP). Playable before or after rolling!',
                    },
                    {
                      name: 'Road Building',
                      png: '/assets/dev/road_building.png',
                      desc: 'Immediately place 2 free roads anywhere legally connected.',
                    },
                    {
                      name: 'Year of Plenty',
                      png: '/assets/dev/year_of_plenty.png',
                      desc: 'Take any 2 free resources of your choice from the Bank.',
                    },
                    {
                      name: 'Monopoly',
                      png: '/assets/dev/monopoly.png',
                      desc: 'Name 1 resource — every other player must give you ALL of that resource.',
                    },
                    {
                      name: 'Victory Point (+1 VP)',
                      png: '/assets/dev/victory_point.png',
                      desc: 'Automatically worth +1 hidden VP. Does not need to be played.',
                    },
                  ].map((c) => (
                    <div
                      key={c.name}
                      className="p-3 bg-[#2a2018] border border-amber-700/35 flex items-center gap-3"
                    >
                      <img
                        src={c.png}
                        alt={c.name}
                        className="w-9 h-9 object-contain shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div>
                        <div className="font-bold text-amber-100 text-sm">{c.name}</div>
                        <div className="text-xs text-stone-300">{c.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-rose-300">
                  Rolling a 7 &amp; The Robber
                </div>
                <p className="text-xs text-stone-200 leading-relaxed">
                  Anyone holding more cards than the Discard Limit (default 7 for 2–4P, 9 for
                  5–8P) discards half rounded down. The roller then moves the Robber to block a new
                  hex and steals 1 random card from an adjacent opponent.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
