import React, { useEffect, useState } from 'react';
import {
  LeaderboardEntry,
  MAP_DEFINITIONS,
  MatchRecord,
  PLAYER_COLOR_HEX,
} from '@catan/shared';
import { Trophy, X, Award, History, Swords, Route, Shield } from 'lucide-react';
import { apiUrl } from '../lib/socket';

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  defaultGroupId?: string;
  currentGroupName?: string;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  onClose,
  defaultGroupId = 'global',
  currentGroupName,
}) => {
  const [tab, setTab] = useState<'rankings' | 'matches'>('rankings');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const activeGroupId = defaultGroupId || 'global';
  const isServerScoped = activeGroupId !== 'global';
  const titleLabel = isServerScoped
    ? `${currentGroupName || 'Server'} Leaderboard`
    : 'Private Table Leaderboard';

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(apiUrl(`/api/leaderboard?groupId=${encodeURIComponent(activeGroupId)}`))
      .then((r) => r.json())
      .then((data) => {
        setEntries(data.leaderboard || []);
        setMatches(data.recentMatches || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, activeGroupId]);

  if (!open) return null;

  return (
    <div className="fixed top-16 right-3 bottom-4 z-40 w-[440px] max-w-[92vw] pointer-events-auto flex flex-col">
      <div className="pixel-panel w-full h-full flex flex-col bg-[#1e1611]/96 backdrop-blur-md border-2 border-amber-500/70 overflow-hidden text-[#f5efe6] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#17110d] border-b-2 border-amber-700/40 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-amber-500/20 border-2 border-amber-400/50">
              <Trophy className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xs font-black text-amber-50 tracking-wide uppercase">
                {titleLabel}
              </h2>
              <p className="text-[11px] text-stone-400 flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" />
                {isServerScoped
                  ? 'Scoped to this Discord server only'
                  : 'ELO Ratings & Match History'}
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
            onClick={() => setTab('rankings')}
            className={`flex-1 py-2.5 text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === 'rankings'
                ? 'border-amber-400 text-amber-300 bg-[#2a2018]'
                : 'border-transparent text-stone-400 hover:text-amber-100'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Top Settlers
          </button>
          <button
            onClick={() => setTab('matches')}
            className={`flex-1 py-2.5 text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === 'matches'
                ? 'border-amber-400 text-amber-300 bg-[#2a2018]'
                : 'border-transparent text-stone-400 hover:text-amber-100'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Matches
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="text-center py-12 text-slate-400">Loading leaderboard...</div>
          ) : tab === 'rankings' ? (
            entries.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium text-slate-300">No completed matches yet!</p>
                <p className="text-sm mt-1">Finish a game with friends or bots to claim #1.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                      <th className="py-2.5 px-3">Rank</th>
                      <th className="py-2.5 px-3">Player</th>
                      <th className="py-2.5 px-3 text-right">ELO</th>
                      <th className="py-2.5 px-3 text-right">Wins</th>
                      <th className="py-2.5 px-3 text-right">Games</th>
                      <th className="py-2.5 px-3 text-right">Win %</th>
                      <th className="py-2.5 px-3 text-right" title="Longest Road / Largest Army">
                        Awards
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {entries.map((entry, idx) => {
                      const winRate =
                        entry.gamesPlayed > 0
                          ? Math.round((entry.wins / entry.gamesPlayed) * 100)
                          : 0;
                      return (
                        <tr key={entry.playerId} className="hover:bg-slate-800/40">
                          <td className="py-3 px-3 font-bold text-slate-300">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              {entry.avatarUrl ? (
                                <img
                                  src={entry.avatarUrl}
                                  alt=""
                                  className="w-7 h-7 rounded-full border border-slate-600"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold">
                                  {entry.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-white flex items-center gap-1.5">
                                  {entry.name}
                                  {entry.isDiscord && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                      Discord
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-400">{entry.totalVp} Total VP</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-amber-400">
                            {entry.elo}
                          </td>
                          <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                            {entry.wins}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-300">
                            {entry.gamesPlayed}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-300">{winRate}%</td>
                          <td className="py-3 px-3 text-right">
                            <span className="inline-flex items-center gap-2 text-xs text-slate-400">
                              <span className="inline-flex items-center gap-0.5" title="Longest Road">
                                <Route className="w-3.5 h-3.5 text-sky-400" />
                                {entry.longestRoadAwards}
                              </span>
                              <span className="inline-flex items-center gap-0.5" title="Largest Army">
                                <Swords className="w-3.5 h-3.5 text-rose-400" />
                                {entry.largestArmyAwards}
                              </span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : matches.length === 0 ? (
            <div className="text-center py-12 text-slate-400">No matches recorded yet.</div>
          ) : (
            <div className="space-y-3">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-bold">🏆 {m.winnerName}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                        {MAP_DEFINITIONS[m.mapId]?.name || m.mapId}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {m.turns} turns • {new Date(m.finishedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {m.standings.map((s) => (
                      <div
                        key={s.playerId}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-700/70 text-xs"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: PLAYER_COLOR_HEX[s.color].fill }}
                        />
                        <span className="text-slate-200 font-medium">{s.name}</span>
                        <span className="text-amber-300 font-bold">{s.vp} VP</span>
                        {!s.isBot && (
                          <span
                            className={
                              s.eloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }
                          >
                            ({s.eloDelta >= 0 ? '+' : ''}
                            {s.eloDelta})
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
