import * as runtime from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard';
import { useCardTaro } from '@tarojs/taro';
import { useState } from 'react';

type Rect = { left: number; top: number; right: number; bottom: number };
type Area = {
  width: number;
  height: number;
  safeArea: Rect;
  avoidAreas: (Rect & { type?: string })[];
};
type OnArea = (area: Area | null) => void;

// 首帧和未提供 useCardSafeArea 的存量 SDK 共用。尺寸均为卡片坐标，不含底部 TabBar。
function fallbackArea(width = 375, height = 812, statusBarHeight = 44): Area {
  return {
    width,
    height,
    safeArea: { left: 0, top: statusBarHeight + 72, right: width, bottom: height - 84 },
    avoidAreas: [{
      type: 'actionBar',
      left: Math.max(0, width - 64),
      top: Math.max(0, height - 512),
      right: width,
      bottom: height,
    }],
  };
}

function dimension(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function useLegacyArea(onArea: OnArea) {
  useCardTaro((taro) => {
    const info = taro.getSystemInfoSync();
    const width = dimension(info.windowWidth) ?? dimension(info.screenWidth);
    const height = dimension(info.windowHeight) ?? dimension(info.screenHeight);
    const status = info.statusBarHeight;
    const validStatus = typeof status === 'number' && Number.isFinite(status) && status >= 0;
    const area = fallbackArea(width, height, validStatus ? status : undefined);
    const { left, right, top, bottom } = area.safeArea;
    onArea(right > left && bottom > top ? area : null);
  });
}

// SDK 版本在打包时确定，组件生命周期内始终使用同一个 Hook。
function selectSource(sdk: typeof runtime & { useCardSafeArea?: (onArea: OnArea) => void }) {
  return sdk.useCardSafeArea ?? useLegacyArea;
}
const useAreaSource = selectSource(runtime);
const initialArea = fallbackArea();

export function useImmersiveSafeArea() {
  const [area, setArea] = useState<Area | null>(initialArea);
  useAreaSource(setArea);

  const { width, height, safeArea, avoidAreas } = area ?? initialArea;
  const top = safeArea.top;
  const bottom = height - safeArea.bottom;

  // 按卡片纵坐标计算距右边缘的最小安全距离，多个避让区取最大值，不累加。
  function rightFor(yStart: number, yEnd: number) {
    if (yEnd <= yStart) return 0;
    let inset = width - safeArea.right;
    for (const rect of avoidAreas) {
      if (rect.bottom <= yStart || rect.top >= yEnd || rect.right <= safeArea.left) continue;
      if (rect.type === 'actionBar' || rect.right >= safeArea.right) {
        inset = Math.max(inset, width - Math.max(rect.left, safeArea.left));
      }
    }
    return inset;
  }

  return {
    width,
    availableHeight: safeArea.bottom - top,
    top,
    bottom,
    left: safeArea.left,
    right: rightFor(top, safeArea.bottom),
    rightFor,
    avoidAreas,
    ready: area !== null,
  };
}
