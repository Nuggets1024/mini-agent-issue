import { useState } from "react";

interface Point {
  date: string;
  created: number;
  closed: number;
}

/**
 * SVG 双系列柱图（Created / Closed），带 hover tooltip。
 * 冷淡风：无渐变、单色柱、灰色网格。
 */
export function TrendChart({ data, height = 180 }: { data: Point[]; height?: number }) {
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);

  const padL = 32, padR = 8, padT = 12, padB = 24;
  const width = 720; // 视口宽度，SVG 会等比缩放
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const max = Math.max(1, ...data.map(d => Math.max(d.created, d.closed)));
  // Y 轴刻度：0 / max/2 / max（向上取整到整数）
  const step = Math.ceil(max / 2);
  const yMax = step * 2;
  const yTicks = [0, step, yMax];

  const groupW = innerW / Math.max(1, data.length);
  const barW = Math.max(6, Math.min(18, groupW * 0.35));

  function xGroup(i: number) {
    return padL + i * groupW + groupW / 2;
  }
  function yFor(v: number) {
    return padT + innerH - (v / yMax) * innerH;
  }

  return (
    <div className="chart-wrap">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)}
      >
        {/* Y 轴网格线 + 刻度 */}
        {yTicks.map(v => {
          const y = yFor(v);
          return (
            <g key={v}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} className="chart-grid" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="chart-tick-label">{v}</text>
            </g>
          );
        })}
        {/* X 轴 */}
        <line x1={padL} x2={width - padR} y1={height - padB} y2={height - padB} className="chart-axis" />

        {/* 柱 */}
        {data.map((d, i) => {
          const cx = xGroup(i);
          const yC = yFor(d.created);
          const yD = yFor(d.closed);
          return (
            <g
              key={d.date}
              onMouseEnter={() => setHover({ i, x: cx, y: Math.min(yC, yD) })}
            >
              {/* hover 命中区（透明矩形） */}
              <rect
                x={cx - groupW / 2}
                y={padT}
                width={groupW}
                height={innerH}
                fill="transparent"
              />
              {/* Created 柱（左） */}
              <rect
                x={cx - barW - 1}
                y={yC}
                width={barW}
                height={height - padB - yC}
                className="chart-bar-created"
                opacity={hover && hover.i !== i ? 0.35 : 1}
              />
              {/* Closed 柱（右） */}
              <rect
                x={cx + 1}
                y={yD}
                width={barW}
                height={height - padB - yD}
                className="chart-bar-closed"
                opacity={hover && hover.i !== i ? 0.35 : 1}
              />
            </g>
          );
        })}

        {/* X 轴日期标签：稀疏显示，首/尾/中 */}
        {data.map((d, i) => {
          if (i !== 0 && i !== data.length - 1 && i !== Math.floor(data.length / 2)) return null;
          return (
            <text
              key={"lbl" + i}
              x={xGroup(i)}
              y={height - padB + 14}
              textAnchor="middle"
              className="chart-tick-label"
            >
              {d.date.slice(5)}
            </text>
          );
        })}
      </svg>

      {/* Tooltip */}
      {hover && data[hover.i] && (
        <div
          className="chart-tooltip"
          style={{
            left: `${(hover.x / width) * 100}%`,
            top: `${(hover.y / height) * 100}%`,
            transform: "translate(-50%, calc(-100% - 6px))"
          }}
        >
          <div className="font-medium text-ink">{data[hover.i].date}</div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="inline-block w-2 h-2" style={{ background: "#2563eb" }} />
            <span className="text-ink-muted">created</span>
            <span className="text-ink tabular-nums">{data[hover.i].created}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2" style={{ background: "#16a34a" }} />
            <span className="text-ink-muted">closed</span>
            <span className="text-ink tabular-nums">{data[hover.i].closed}</span>
          </div>
        </div>
      )}

      {/* 图例 */}
      <div className="flex items-center justify-end gap-4 mt-2 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5" style={{ background: "#2563eb" }} />
          Created
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5" style={{ background: "#16a34a" }} />
          Closed
        </span>
      </div>
    </div>
  );
}
