import {fitText} from '@remotion/layout-utils';
import type React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT, SUBTITLE, W} from '../layout';
import {OutlinedText} from './OutlinedText';

// 翻訳字幕：画面の下寄り（中心 1480px）に1行。白い極太文字＋黒縁、後ろに黒い半透明の箱
export const Subtitle: React.FC<{text: string}> = ({text}) => {
  const {fontSize: fitted} = fitText({
    text,
    withinWidth: SUBTITLE.maxWidth - SUBTITLE.padX * 2,
    fontFamily: FONT,
    additionalStyles: {fontFeatureSettings: '"palt" 1'},
  });
  const fontSize = Math.min(SUBTITLE.fontSize, fitted);
  const boxH = fontSize + SUBTITLE.padY * 2;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: SUBTITLE.centerY - boxH / 2,
          height: boxH,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            backgroundColor: SUBTITLE.boxColor,
            padding: `${SUBTITLE.padY}px ${SUBTITLE.padX}px`,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <OutlinedText
            color="#FFFFFF"
            fontSize={fontSize}
            stroke={SUBTITLE.stroke}
          >
            {text}
          </OutlinedText>
        </div>
      </div>
    </AbsoluteFill>
  );
};
