import {Audio} from '@remotion/media';
import type React from 'react';
import {AbsoluteFill, Sequence, Series, staticFile, useVideoConfig} from 'remotion';
import {ClipScene} from './components/ClipScene';
import {RankList} from './components/RankList';
import {TitleBand} from './components/TitleBand';
import {TITLE_WANTED} from './layout';
import type {PlanItem, RankingShortProps} from './types';
import {useFontLoaded} from './fonts';

// 再生順（5位→1位）に並べ、各順位の長さ（フレーム）と開始フレームを出す
export const buildTimeline = (items: PlanItem[], fps: number) => {
  const order = [...items].sort((a, b) => b.rank - a.rank);
  let cursor = 0;
  return order.map((item) => {
    const durationInFrames = Math.max(1, Math.round((item.end - item.start) * fps));
    const entry = {item, startFrame: cursor, durationInFrames};
    cursor += durationInFrames;
    return entry;
  });
};

export const RankingShort: React.FC<RankingShortProps> = ({plan, config, media}) => {
  const {fps} = useVideoConfig();
  const fontLoaded = useFontLoaded();
  const timeline = buildTimeline(plan.items, fps);
  const rows = timeline.map(({item, startFrame}) => ({
    rank: item.rank,
    startFrame,
    heading:
      item.rank === 1 && config.topHeading === 'titleWanted' ? TITLE_WANTED : item.heading,
  }));

  // 文字幅を測るので、フォントが読み込まれるまでは何も描かない
  if (!fontLoaded) {
    return <AbsoluteFill style={{backgroundColor: '#000000'}} />;
  }

  return (
    <AbsoluteFill style={{backgroundColor: '#000000'}}>
      <Series>
        {timeline.map(({item, durationInFrames}) => (
          <Series.Sequence
            key={item.rank}
            name={`${item.rank}位 ${item.heading}`}
            durationInFrames={durationInFrames}
          >
            <ClipScene
              item={item}
              media={media[item.file]}
              volume={config.originalVolume ?? 1}
            />
          </Series.Sequence>
        ))}
      </Series>

      <TitleBand
        line1={plan.title.line1}
        line2={plan.title.line2}
        line2Color={config.titleLine2Color}
      />
      <RankList rows={rows} />

      {config.sfx.enabled && config.sfx.file
        ? timeline.slice(1).map(({item, startFrame}) => (
            <Sequence key={item.rank} name={`効果音 ${item.rank}位`} from={startFrame} layout="none">
              <Audio src={staticFile(config.sfx.file!)} volume={config.sfx.volume ?? 0.6} />
            </Sequence>
          ))
        : null}
      {config.bgm.enabled && config.bgm.file ? (
        <Audio
          name="BGM"
          src={staticFile(config.bgm.file)}
          volume={config.bgm.volume ?? 0.1}
          loop
        />
      ) : null}
    </AbsoluteFill>
  );
};
