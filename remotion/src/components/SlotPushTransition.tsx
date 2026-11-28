import React, { useMemo } from 'react';
import { AbsoluteFill, Easing } from 'remotion';
import type {
  TransitionPresentation,
  TransitionPresentationComponentProps,
} from '@remotion/transitions';
import { NEO_COLORS } from './NeoY2kAccents';

export type SlotPushUpProps = {
  gapPct?: number;
  backgroundColor?: string;
};

/**
 * Exact measured easing from remotion_video_analysis.json (slotPush.easing.primary):
 * cubic-bezier(0.79, 0, 0.49, 0.75) — slow start -> fast mid -> smooth decelerating tail.
 */
const SLOT_PUSH_BEZIER = Easing.bezier(0.79, 0, 0.49, 0.75);

export const SLOT_PUSH_FRAMES = 14;

const SlotPushUpPresentation: React.FC<
  TransitionPresentationComponentProps<SlotPushUpProps>
> = ({
  children,
  presentationProgress,
  presentationDirection,
  passedProps: { gapPct = 1.6, backgroundColor = NEO_COLORS.cream },
}) => {
  const eased = SLOT_PUSH_BEZIER(
    Math.max(0, Math.min(1, presentationProgress))
  );

  const style = useMemo<React.CSSProperties>(() => {
    const travel = 100 + gapPct;
    if (presentationDirection === 'exiting') {
      return {
        width: '100%',
        height: '100%',
        transform: `translateY(${-eased * travel}%)`,
        boxShadow: '0 12px 32px rgba(14, 9, 7, 0.14)',
      };
    }
    return {
      width: '100%',
      height: '100%',
      transform: `translateY(${(1 - eased) * travel}%)`,
      boxShadow: '0 -12px 32px rgba(14, 9, 7, 0.14)',
    };
  }, [eased, gapPct, presentationDirection]);

  return (
    <AbsoluteFill
      showInTimeline={false}
      style={{
        backgroundColor: 'transparent',
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill showInTimeline={false} style={style}>
        {children}
      </AbsoluteFill>
      {presentationDirection === 'entering' &&
        presentationProgress > 0.01 &&
        presentationProgress < 0.99 && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              height: 28,
              backgroundColor,
              transform: `translateY(${(1 - eased) * (100 + gapPct)}vh)`,
              pointerEvents: 'none',
            }}
          />
        )}
    </AbsoluteFill>
  );
};

export const slotPushUp = (
  props?: SlotPushUpProps
): TransitionPresentation<SlotPushUpProps> => {
  return {
    component: SlotPushUpPresentation,
    props: props ?? {},
  };
};
