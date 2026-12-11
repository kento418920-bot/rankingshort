import type React from 'react';
import {FONT} from '../layout';

// 金・銀・銅のメダル（青いリボン付き）。自作SVG
const PALETTE = {
  1: {rim: '#F39A3A', face: '#FBB75A', shine: '#FFD594', text: '#6E3B0A'},
  2: {rim: '#B7ACD0', face: '#E2DBF2', shine: '#F7F3FF', text: '#4D4870'},
  3: {rim: '#B56E48', face: '#D3936A', shine: '#EAB591', text: '#5A2F17'},
} as const;

type Props = {
  readonly rank: 1 | 2 | 3;
  readonly width: number;
  readonly height: number;
  readonly style?: React.CSSProperties;
};

export const Medal: React.FC<Props> = ({rank, width, height, style}) => {
  const c = PALETTE[rank];
  return (
    <svg width={width} height={height} viewBox="0 0 60 68" style={style}>
      {/* リボン（V字） */}
      <path d="M3 1 H20 L35 23 L23 26 Z" fill="#2F74D0" />
      <path d="M57 1 H40 L25 23 L37 26 Z" fill="#4A93EE" />
      <path d="M20 1 L30 15 L40 1 Z" fill="#79B6F8" />
      {/* 本体 */}
      <circle cx="30" cy="40" r="27" fill={c.rim} />
      <circle cx="30" cy="40" r="20.5" fill={c.face} />
      <path
        d="M13 34 A20.5 20.5 0 0 1 43 24.5"
        stroke={c.shine}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
      <text
        x="30"
        y="41"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={FONT}
        fontSize="21"
        fill={c.text}
      >
        {rank}
      </text>
    </svg>
  );
};
