import {z} from 'zod';

// plan.json の形は schema/plan.schema.json が正。ここは Remotion 側で受け取る props の型。
const subtitle = z.object({
  start: z.number(),
  end: z.number(),
  text: z.string(),
});

const item = z.object({
  rank: z.number().int().min(1).max(5),
  file: z.string(),
  start: z.number(),
  end: z.number(),
  score: z.number(),
  reason: z.string().optional(),
  heading: z.string(),
  crop: z.object({
    focusX: z.number(),
    focusY: z.number(),
    zoom: z.number().optional(),
  }),
  subtitles: z.array(subtitle),
});

const media = z.object({
  width: z.number(),
  height: z.number(),
  duration: z.number(),
});

export const rankingShortSchema = z.object({
  plan: z.object({
    title: z.object({line1: z.string(), line2: z.string()}),
    items: z.array(item),
  }),
  config: z.object({
    topHeading: z.enum(['normal', 'titleWanted']),
    titleLine2Color: z.enum(['yellow', 'cyan', 'pink']),
    sfx: z.object({
      enabled: z.boolean(),
      file: z.string().optional(),
      volume: z.number().optional(),
    }),
    bgm: z.object({
      enabled: z.boolean(),
      file: z.string().optional(),
      volume: z.number().optional(),
    }),
    originalVolume: z.number().optional(),
  }),
  // render.mjs が ffprobe で調べて入れる（ファイル名 → 幅・高さ・長さ）
  media: z.record(z.string(), media),
});

export type RankingShortProps = z.infer<typeof rankingShortSchema>;
export type PlanItem = z.infer<typeof item>;
export type MediaInfo = z.infer<typeof media>;
