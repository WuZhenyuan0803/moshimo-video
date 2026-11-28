import React from 'react';
import {Composition} from 'remotion';
import {MoshimoVideo} from './engine/MoshimoVideo';
import {getTheme} from './themes';
import {FPS, HEIGHT, segmentLengths, totalFrames, WIDTH} from './engine/timemap';
import {THEMES} from './themes';

// テーマには関数（3D部品）が入るので、props には id だけを渡す
const ThemedVideo: React.FC<{themeId: string; mainOffset?: number}> = ({themeId}) => <MoshimoVideo theme={getTheme(themeId)} />;

/** themes/index.ts に登録したテーマが、それぞれ1つのコンポジションになる */
export const RemotionRoot: React.FC = () => (
  <>
    {THEMES.map((theme) => (
      <Composition
        key={theme.id}
        id={theme.id}
        component={ThemedVideo}
        durationInFrames={totalFrames(theme)}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{themeId: theme.id, mainOffset: segmentLengths(theme).teaser + segmentLengths(theme).rewind}}
      />
    ))}
  </>
);
