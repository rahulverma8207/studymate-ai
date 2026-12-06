import { useState } from 'react';

interface DailyPoint {
  date: string;
  label: string;
  minutes: number;
  sessions: number;
}

export function StudyActivityChart({ data }: { data: DailyPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(30, ...data.map((d) => d.minutes));

  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-2 h-44 pt-6 pb-2">
        {data.map((item, idx) => {
          const heightPct = Math.max(6, Math.round((item.minutes / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={item.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative flex-1 flex flex-col items-center h-full justify-end group"
            >
              {isHovered && (
                <div className="absolute -top-2 z-10 px-2 py-1 text-xs font-mono tabular-nums rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap shadow-sm">
                  {item.minutes} min · {item.sessions} {item.sessions === 1 ? 'session' : 'sessions'}
                </div>
              )}
              <div className="w-full max-w-[36px] flex-1 flex items-end">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t-md transition-colors duration-150 ${
                    item.minutes > 0
                      ? 'bg-blue-600 dark:bg-blue-500 group-hover:bg-indigo-600 dark:group-hover:bg-indigo-400'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        {data.map((item) => (
          <div
            key={item.date}
            className="flex-1 text-center text-xs text-slate-500 dark:text-slate-400 tabular-nums"
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}

interface QuizTrendPoint {
  label: string;
  percentage: number;
}

export function QuizTrendChart({ data }: { data: QuizTrendPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Complete a quiz to track your score trajectory.
      </div>
    );
  }

  const width = 460;
  const height = 160;
  const padX = 24;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? padX + innerW / 2
        : padX + (i / (data.length - 1)) * innerW;
    const y = padY + innerH - (d.percentage / 100) * innerH;
    return { x, y, ...d };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${padY + innerH} ` +
        points.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${points[points.length - 1].x},${padY + innerH} Z`
      : '';

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 overflow-visible"
        role="img"
        aria-label="Quiz score progression chart"
      >
        {[0, 50, 100].map((tick) => {
          const y = padY + innerH - (tick / 100) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={0}
                y={y + 3}
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {areaPath && (
          <path
            d={areaPath}
            className="fill-indigo-500/10 dark:fill-indigo-400/15"
          />
        )}

        {points.length > 1 && (
          <polyline
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
            className="stroke-indigo-600 dark:stroke-indigo-400"
          />
        )}

        {points.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r={4.5}
              className="fill-white dark:fill-slate-900 stroke-indigo-600 dark:stroke-indigo-400"
              strokeWidth={2.5}
            />
            <title>{`${p.label}: ${p.percentage}%`}</title>
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-2 tabular-nums">
        <span className="truncate max-w-[140px]">{data[0]?.label}</span>
        {data.length > 1 && (
          <span className="truncate max-w-[140px] text-right">
            {data[data.length - 1]?.label}
          </span>
        )}
      </div>
    </div>
  );
}

interface SubjectMasteryItem {
  subject: string;
  averageMastery: number;
  topicsCount: number;
}

export function SubjectMasteryBars({ data }: { data: SubjectMasteryItem[] }) {
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No subject mastery records yet. Start a tutor session or quiz to see your subject breakdown.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data.map((item) => {
        const barColor =
          item.averageMastery >= 75
            ? 'bg-emerald-600 dark:bg-emerald-500'
            : item.averageMastery >= 55
            ? 'bg-blue-600 dark:bg-blue-500'
            : 'bg-amber-600 dark:bg-amber-500';
        return (
          <div key={item.subject} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {item.subject}
              </span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                {item.averageMastery}% · {item.topicsCount}{' '}
                {item.topicsCount === 1 ? 'topic' : 'topics'}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${Math.max(4, item.averageMastery)}%` }}
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
