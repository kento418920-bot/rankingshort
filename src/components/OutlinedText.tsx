import type React from 'react';
import {FONT} from '../layout';

type Props = {
  readonly children: string;
  readonly color: string;
  readonly fontSize: number;
  // 外側に見える縁取りの太さ(px)
  readonly stroke: number;
  readonly strokeColor?: string;
  // 縁取りの外に落とす影の濃さ（0で影なし）
  readonly shadow?: number;
  readonly style?: React.CSSProperties;
};

// 縁取りを角の丸い輪にするため、text-shadow を円周上に並べて描く
const ring = (r: number, color: string) => {
  if (r <= 0) return [];
  const steps = Math.max(16, Math.ceil(r * 6));
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push(`${(Math.cos(a) * r).toFixed(2)}px ${(Math.sin(a) * r).toFixed(2)}px 0 ${color}`);
  }
  return out;
};

export const OutlinedText: React.FC<Props> = ({
  children,
  color,
  fontSize,
  stroke,
  strokeColor = '#000000',
  shadow = 0,
  style,
}) => {
  const shadows = [
    ...ring(stroke, strokeColor),
    ...ring(stroke * 0.5, strokeColor),
    ...(shadow > 0 ? [`0px ${stroke * 0.6}px ${stroke * 1.2}px rgba(0,0,0,${shadow})`] : []),
  ];
  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily: FONT,
        fontSize,
        lineHeight: 1,
        whiteSpace: 'pre',
        // 約物・かなを詰める（【】や「ゃ」の空きを減らす）
        fontFeatureSettings: '"palt" 1',
        color,
        textShadow: shadows.join(', '),
        ...style,
      }}
    >
      {children}
    </span>
  );
};
