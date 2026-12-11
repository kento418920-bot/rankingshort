import {fitText} from '@remotion/layout-utils';
import type React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT, LINE2_COLORS, TITLE, TITLE_BAND_H, W} from '../layout';
import {OutlinedText} from './OutlinedText';

type Props = {
  readonly line1: string;
  readonly line2: string;
  readonly line2Color: keyof typeof LINE2_COLORS;
};

const fit = (text: string, max: number) => {
  const {fontSize} = fitText({
    text,
    withinWidth: TITLE.maxWidth - TITLE.stroke * 2,
    fontFamily: FONT,
    additionalStyles: {fontFeatureSettings: '"palt" 1'},
  });
  return Math.min(max, fontSize);
};

const Line: React.FC<{
  text: string;
  centerY: number;
  fontSize: number;
  color: string;
}> = ({text, centerY, fontSize, color}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      width: W,
      top: centerY - fontSize / 2,
      height: fontSize,
      display: 'flex',
      justifyContent: 'center',
    }}
  >
    <OutlinedText
      color={color}
      fontSize={fontSize}
      stroke={TITLE.stroke}
      style={{transform: `skewX(${TITLE.skewDeg}deg)`}}
    >
      {text}
    </OutlinedText>
  </div>
);

// 上端〜430pxの黒ベタ帯と2行タイトル。最後まで固定
export const TitleBand: React.FC<Props> = ({line1, line2, line2Color}) => {
  return (
    <AbsoluteFill style={{height: TITLE_BAND_H, backgroundColor: '#000000'}}>
      <Line
        text={line1}
        centerY={TITLE.line1CenterY}
        fontSize={fit(line1, TITLE.line1FontSize)}
        color="#FFFFFF"
      />
      <Line
        text={line2}
        centerY={TITLE.line2CenterY}
        fontSize={fit(line2, TITLE.line2MaxFontSize)}
        color={LINE2_COLORS[line2Color]}
      />
    </AbsoluteFill>
  );
};
