import {Video} from '@remotion/media';
import type React from 'react';
import {AbsoluteFill, Sequence, staticFile, useVideoConfig} from 'remotion';
import {VIDEO_AREA} from '../layout';
import type {MediaInfo, PlanItem} from '../types';
import {Subtitle} from './Subtitle';

// 横長でも縦長でも、映像の枠（1080×1490）を隙間なく埋める。
// focusX/focusY に指定した点ができるだけ枠の中心に来るように切り取る
const coverRect = (media: MediaInfo, crop: PlanItem['crop']) => {
  const {width: aw, height: ah} = VIDEO_AREA;
  const scale = Math.max(aw / media.width, ah / media.height) * (crop.zoom ?? 1);
  const w = media.width * scale;
  const h = media.height * scale;
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    width: w,
    height: h,
    left: clamp(aw / 2 - crop.focusX * w, aw - w, 0),
    top: clamp(ah / 2 - crop.focusY * h, ah - h, 0),
  };
};

type Props = {
  readonly item: PlanItem;
  readonly media: MediaInfo;
  readonly volume: number;
};

// 1順位ぶんの映像と、その区間の字幕
export const ClipScene: React.FC<Props> = ({item, media, volume}) => {
  const {fps} = useVideoConfig();
  const rect = coverRect(media, item.crop);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          top: VIDEO_AREA.top,
          left: 0,
          width: VIDEO_AREA.width,
          height: VIDEO_AREA.height,
          overflow: 'hidden',
          backgroundColor: '#000',
        }}
      >
        <Video
          src={staticFile(`input/${item.file}`)}
          trimBefore={Math.round(item.start * fps)}
          volume={volume}
          style={{
            position: 'absolute',
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            maxWidth: 'none',
          }}
        />
      </div>
      {item.subtitles
        .filter((s) => s.end > item.start && s.start < item.end)
        .map((s, i) => {
          const from = Math.max(0, Math.round((s.start - item.start) * fps));
          const to = Math.round((Math.min(s.end, item.end) - item.start) * fps);
          if (to <= from) {
            return null;
          }
          return (
            <Sequence
              key={i}
              name={`字幕 ${s.text}`}
              from={from}
              durationInFrames={to - from}
              layout="none"
            >
              <Subtitle text={s.text} />
            </Sequence>
          );
        })}
    </AbsoluteFill>
  );
};
