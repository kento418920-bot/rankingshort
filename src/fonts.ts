import {loadFont} from '@remotion/fonts';
import {useEffect, useState} from 'react';
import {staticFile, useDelayRender} from 'remotion';
import {FONT} from './layout';

// Noto Sans JP Black（assets/fonts から public/fonts にコピーしたもの）
let fontPromise: Promise<void> | null = null;
const ensureFont = () => {
  fontPromise ??= loadFont({
    family: FONT,
    url: staticFile('fonts/NotoSansJP-Black.otf'),
    weight: '400',
    display: 'block',
  });
  return fontPromise;
};

// フォントが読み込まれるまで描画を待つ（文字幅の計測を正しくするため）
export const useFontLoaded = () => {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('Noto Sans JP の読み込み'));
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    ensureFont()
      .then(() => {
        setLoaded(true);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle, continueRender, cancelRender]);
  return loaded;
};
