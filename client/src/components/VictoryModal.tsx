import React from 'react';
import { GameState, MatchRecord, PLAYER_COLOR_HEX, TEAMS } from '@catan/shared';
import { Trophy, RotateCcw, LogOut } from 'lucide-react';

interface VictoryModalProps {
  state: GameState;
  isHost: boolean;
  matchRecord: MatchRecord | null;
  onRematch: () => void;
  onLeave: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  state,
  isHost,
  matchRecord,
  onRematch,
  onLeave,
}) => {
  if (state.phase !== 'finished' || !state.winnerId) return null;

  const winner = state.players.find((p) => p.id === state.winnerId);
  const winningTeamMeta = state.winnerTeam
    ? TEAMS.find((t) => t.id === state.winnerTeam) || null
    : null;
  const winningTeamMembers = state.winnerTeam
    ? state.players.filter((p) => !p.forfeited && p.team === state.winnerTeam)
    : [];
  const sorted = [...state.players].sort(
    (a, b) => b.victoryPoints + b.secretVictoryPoints - (a.victoryPoints + a.secretVictoryPoints)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-amber-500/50 rounded-2xl p-6 shadow-2xl text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3">
          <Trophy className="w-9 h-9 text-amber-400" />
        </div>
        <h2 className="text-2xl font-extrabold text-white">
          {winningTeamMeta
            ? `${winningTeamMeta.name} Wins!`
            : `${winner?.name} Wins!`}
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          {winningTeamMeta
            ? `${winningTeamMembers.map((m) => m.name).join(' & ')} conquered the island together in ${state.turnNumber} turns`
            : `Conquered the island in ${state.turnNumber} turns`}
        </p>

        <div className="mt-5 space-y-2 text-left">
          {sorted.map((p, idx) => {
            const totalVp = p.victoryPoints + p.secretVictoryPoints;
            void matchRecord;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between px-4 py-2.5 rounded-xl border ${
                  idx === 0
                    ? 'bg-amber-500/15 border-amber-500/40'
                    : 'bg-slate-800/60 border-slate-700/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-slate-400 w-5">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`}
                  </span>
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: PLAYER_COLOR_HEX[p.color].fill }}
                  />
                  <span className="font-semibold text-white">{p.name}</span>
                  {p.hasLongestRoad && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                      Longest Road
                    </span>
                  )}
                  {p.hasLargestArmy && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                      Largest Army
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {idx === 0 && !p.isBot && (
                    <span className="text-xs font-bold text-emerald-400">
                      +1 Win
                    </span>
                  )}
                  <span className="font-extrabold text-amber-400">{totalVp} Points</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onLeave}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Exit to Lobby
          </button>
          {isHost && (
            <button
              onClick={onRematch}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
