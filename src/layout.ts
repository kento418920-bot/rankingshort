// お手本（docs/reference/00_reference_measurements.png）を 1080×1920 に換算した寸法
export const W = 1080;
export const H = 1920;
export const FPS = 30;

export const FONT = 'NotoSansJPBlack';

export const TITLE_BAND_H = 430;
export const TITLE = {
  line1CenterY: 215,
  line1FontSize: 92,
  line2CenterY: 335,
  line2MaxFontSize: 104,
  maxWidth: 1040,
  stroke: 5,
  // お手本のタイトルは少し右に傾いている
  skewDeg: -7,
};

export const LINE2_COLORS = {
  yellow: '#FFFF00',
  cyan: '#3FE6FF',
  pink: '#FF6FB5',
} as const;

export const VIDEO_AREA = {top: TITLE_BAND_H, width: W, height: H - TITLE_BAND_H};

export const RANK_LIST = {
  // 1位〜5位の行の中心（縦）
  rowCenters: [585, 695, 805, 915, 1025],
  left: 70,
  medalWidth: 73,
  medalHeight: 83,
  numberFontSize: 58,
  headingLeft: 160,
  headingFontSize: 56,
  headingStroke: 3.5,
  headingShadow: 0.7,
};

export const HEADING_COLORS: Record<number, string> = {
  1: '#DA281B',
  2: '#E5600C',
  3: '#E3D21E',
  4: '#FFFFFF',
  5: '#FFFFFF',
};

export const SUBTITLE = {
  centerY: 1480,
  fontSize: 58,
  maxWidth: 1000,
  stroke: 3,
  boxColor: 'rgba(0, 0, 0, 0.85)',
  padX: 10,
  padY: 6,
};

export const TITLE_WANTED = 'タイトル募集中';
