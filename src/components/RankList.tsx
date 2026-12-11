import type React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {HEADING_COLORS, RANK_LIST} from '../layout';
import {Medal} from './Medal';
import {OutlinedText} from './OutlinedText';

type Row = {
  readonly rank: number;
  readonly heading: string;
  // この順位の再生が始まるフレーム
  readonly startFrame: number;
};

const RankMark: React.FC<{rank: number}> = ({rank}) => {
  if (rank <= 3) {
    return (
      <Medal
        rank={rank as 1 | 2 | 3}
        width={RANK_LIST.medalWidth}
        height={RANK_LIST.medalHeight}
      />
    );
  }
  return (
    <OutlinedText
      color="#FFFFFF"
      fontSize={RANK_LIST.numberFontSize}
      stroke={RANK_LIST.headingStroke}
      shadow={RANK_LIST.headingShadow}
    >
      {String(rank)}
    </OutlinedText>
  );
};

const Heading: React.FC<Row> = ({rank, heading, startFrame}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < startFrame) {
    return null;
  }
  return (
    <OutlinedText
      color={HEADING_COLORS[rank]}
      fontSize={RANK_LIST.headingFontSize}
      stroke={RANK_LIST.headingStroke}
      shadow={RANK_LIST.headingShadow}
      style={{
        transformOrigin: 'left center',
        scale: interpolate(frame, [startFrame, startFrame + 0.25 * fps], [0.4, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.back(2)),
        }),
      }}
    >
      {heading}
    </OutlinedText>
  );
};

// 映像の左上に重ねる 1位〜5位 の縦リスト
export const RankList: React.FC<{rows: Row[]}> = ({rows}) => {
  return (
    <AbsoluteFill>
      {[...rows]
        .sort((a, b) => a.rank - b.rank)
        .map((row) => {
          const cy = RANK_LIST.rowCenters[row.rank - 1];
          const h = RANK_LIST.medalHeight;
          return (
            <div
              key={row.rank}
              style={{
                position: 'absolute',
                left: RANK_LIST.left,
                top: cy - h / 2,
                height: h,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  width: RANK_LIST.medalWidth,
                  height: h,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RankMark rank={row.rank} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: RANK_LIST.headingLeft - RANK_LIST.left,
                  height: h,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Heading {...row} />
              </div>
            </div>
          );
        })}
    </AbsoluteFill>
  );
};
