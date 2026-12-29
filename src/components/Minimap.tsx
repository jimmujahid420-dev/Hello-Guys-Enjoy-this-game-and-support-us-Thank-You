import { useMemo } from 'react';
import { getTrackFrame, STATIONS, TRACK_LENGTH } from '../sim/track';

interface MinimapProps {
  trainS: number;
  trainYaw: number;
}

export function Minimap({ trainS, trainYaw }: MinimapProps) {
  // Precompute normalized SVG path for the curved Dhaka Metro viaduct
  const { pathD, stationPts, bounds } = useMemo(() => {
    const samples: Array<{ x: number; z: number }> = [];
    let minX = Infinity;
    let maxX = -Infinity;
    for (let s = 0; s <= TRACK_LENGTH; s += 80) {
      const f = getTrackFrame(s);
      samples.push({ x: f.x, z: f.z });
      if (f.x < minX) minX = f.x;
      if (f.x > maxX) maxX = f.x;
    }
    const padX = 28;
    const width = maxX - minX + padX * 2;
    const cx = (minX + maxX) * 0.5;
    const toSvg = (x: number, z: number) => ({
      sx: 55 + ((x - cx) / Math.max(80, width)) * 70,
      sy: 96 + (z / TRACK_LENGTH) * 86,
    });
    const d = samples
      .map((p, i) => {
        const { sx, sy } = toSvg(p.x, p.z);
        return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
    const sts = STATIONS.map((st) => {
      const f = getTrackFrame(st.s);
      const { sx, sy } = toSvg(f.x, f.z);
      return { id: st.id, sx, sy, s: st.s };
    });
    return { pathD: d, stationPts: sts, bounds: { cx, width } };
  }, []);

  const trainFrame = getTrackFrame(trainS);
  const tx = 55 + ((trainFrame.x - bounds.cx) / Math.max(80, bounds.width)) * 70;
  const ty = 96 + (trainFrame.z / TRACK_LENGTH) * 86;
  const deg = (-trainYaw * 180) / Math.PI;

  return (
    <div className="hud-surface relative w-[112px] h-[108px] rounded-xl overflow-hidden hidden sm:block">
      {/* Subtle stylized city street grid background */}
      <svg
        viewBox="0 0 110 106"
        className="w-full h-full block"
        aria-label="Route radar minimap"
      >
        <rect width="110" height="106" fill="#232c33" />
        <g stroke="rgba(160,175,186,0.14)" strokeWidth="1">
          <line x1="18" y1="0" x2="18" y2="106" />
          <line x1="36" y1="0" x2="36" y2="106" />
          <line x1="55" y1="0" x2="55" y2="106" />
          <line x1="74" y1="0" x2="74" y2="106" />
          <line x1="92" y1="0" x2="92" y2="106" />
          <line x1="0" y1="18" x2="110" y2="18" />
          <line x1="0" y1="36" x2="110" y2="36" />
          <line x1="0" y1="54" x2="110" y2="54" />
          <line x1="0" y1="72" x2="110" y2="72" />
          <line x1="0" y1="90" x2="110" y2="90" />
        </g>

        {/* Elevated twin viaduct line */}
        <path
          d={pathD}
          fill="none"
          stroke="rgba(15,23,30,0.9)"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#48a878"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Station markers */}
        {stationPts.map((st) => (
          <circle
            key={st.id}
            cx={st.sx}
            cy={st.sy}
            r="3"
            fill="#f8fafc"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
        ))}

        {/* Player train arrow */}
        <g transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
          <polygon
            points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5"
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth="1"
          />
        </g>

        {/* North indicator */}
        <text
          x="97"
          y="14"
          textAnchor="middle"
          fill="rgba(255,255,255,0.68)"
          fontSize="8"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          N
        </text>
      </svg>
    </div>
  );
}
