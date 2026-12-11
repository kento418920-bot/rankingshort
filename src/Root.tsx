import {Composition, type CalculateMetadataFunction} from 'remotion';
import {buildTimeline, RankingShort} from './RankingShort';
import {FPS, H, W} from './layout';
import {rankingShortSchema, type RankingShortProps} from './types';

const calculateMetadata: CalculateMetadataFunction<RankingShortProps> = ({props}) => {
  const timeline = buildTimeline(props.plan.items, FPS);
  const total = timeline.reduce((sum, t) => sum + t.durationInFrames, 0);
  return {durationInFrames: Math.max(1, total)};
};

// 中身（plan・設定・素材の情報）は scripts/render.mjs が work/props.json として渡す
export const RemotionRoot = () => {
  return (
    <Composition
      id="RankingShort"
      component={RankingShort}
      schema={rankingShortSchema}
      calculateMetadata={calculateMetadata}
      durationInFrames={1}
      fps={FPS}
      width={W}
      height={H}
      defaultProps={{
        plan: {title: {line1: '史上最高の', line2: '【爆笑】赤ちゃん面接 5選'}, items: []},
        config: {
          topHeading: 'normal',
          titleLine2Color: 'yellow',
          sfx: {enabled: false},
          bgm: {enabled: false},
          originalVolume: 1,
        },
        media: {},
      }}
    />
  );
};
