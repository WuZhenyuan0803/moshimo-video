import {Config} from '@remotion/cli/config';

// WebGL をGPUなし環境でも安定して描画するための設定（Studio / CLI 共通）
Config.setChromiumOpenGlRenderer('angle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCrf(18);
Config.setX264Preset('veryfast');
