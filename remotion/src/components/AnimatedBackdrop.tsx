import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

export type BackdropTheme = 'beauty' | 'promo' | 'editorial';

export const AnimatedBackdrop: React.FC<{
  theme: BackdropTheme;
}> = ({ theme }) => {
  const frame = useCurrentFrame();
  const t = frame * 0.025;

  const orb1X = Math.sin(t * 0.8) * 90;
  const orb1Y = Math.cos(t * 0.65) * 70;
  const orb2X = Math.cos(t * 0.7) * 105;
  const orb2Y = Math.sin(t * 0.9) * 85;
  const orb3X = Math.sin(t * 0.5 + 1.4) * 75;
  const orb3Y = Math.cos(t * 0.55 + 0.8) * 95;

  const shimmerX = ((frame * 6) % 2200) - 600;

  if (theme === 'beauty') {
    return (
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(155deg, #2A1F1D 0%, #3F2823 36%, #241918 72%, #171110 100%)',
          overflow: 'hidden',
        }}
      >
        {/* Warm champagne & rose-peach ambient orbs */}
        <div
          style={{
            position: 'absolute',
            top: 120 + orb1Y,
            left: -120 + orb1X,
            width: 680,
            height: 680,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(251, 191, 146, 0.34) 0%, rgba(217, 119, 87, 0.14) 45%, transparent 72%)',
            filter: 'blur(36px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 240 + orb2Y,
            right: -140 + orb2X,
            width: 720,
            height: 720,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(244, 162, 134, 0.30) 0%, rgba(180, 83, 9, 0.10) 48%, transparent 74%)',
            filter: 'blur(42px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 820 + orb3Y,
            left: 260 + orb3X,
            width: 480,
            height: 480,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(255, 241, 224, 0.18) 0%, transparent 70%)',
            filter: 'blur(28px)',
          }}
        />

        {/* Subtle silk diagonal sheen */}
        <div
          style={{
            position: 'absolute',
            top: -200,
            left: shimmerX,
            width: 340,
            height: 2400,
            transform: 'rotate(24deg)',
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255, 247, 237, 0.07) 50%, transparent 100%)',
          }}
        />

        {/* Delicate floating editorial rings */}
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.18 }}
        >
          <circle
            cx={160 + orb3X * 0.4}
            cy={340 + orb1Y * 0.4}
            r={130}
            fill="none"
            stroke="#FDBA74"
            strokeWidth={1.5}
          />
          <circle
            cx={910 + orb2X * 0.3}
            cy={1420 + orb2Y * 0.3}
            r={185}
            fill="none"
            stroke="#FED7AA"
            strokeWidth={1.5}
          />
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'promo') {
    return (
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(160deg, #160A09 0%, #26100C 42%, #140C14 80%, #0B0B0F 100%)',
          overflow: 'hidden',
        }}
      >
        {/* Dynamic Shopee coral & gold spotlight orbs */}
        <div
          style={{
            position: 'absolute',
            top: 80 + orb1Y,
            right: -120 + orb1X,
            width: 720,
            height: 720,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(238, 77, 45, 0.36) 0%, rgba(238, 77, 45, 0.10) 48%, transparent 72%)',
            filter: 'blur(36px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 260 + orb2Y,
            left: -140 + orb2X,
            width: 680,
            height: 680,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(255, 214, 0, 0.24) 0%, rgba(238, 77, 45, 0.08) 50%, transparent 74%)',
            filter: 'blur(40px)',
          }}
        />

        {/* Subtle kinetic diagonal stripes */}
        <AbsoluteFill
          style={{
            backgroundImage:
              'repeating-linear-gradient(-35deg, rgba(255, 214, 0, 0.045) 0px, rgba(255, 214, 0, 0.045) 2px, transparent 2px, transparent 34px)',
            transform: `translateY(${(frame * 1.2) % 68}px)`,
          }}
        />

        {/* Specular sweep */}
        <div
          style={{
            position: 'absolute',
            top: -200,
            left: shimmerX,
            width: 280,
            height: 2400,
            transform: 'rotate(22deg)',
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255, 214, 0, 0.08) 50%, transparent 100%)',
          }}
        />
      </AbsoluteFill>
    );
  }

  // editorial studio theme
  return (
    <AbsoluteFill
      style={{
        background:
          'linear-gradient(160deg, #070D19 0%, #0E1A33 48%, #0A1326 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Drifting studio sapphire & cyan aura blobs */}
      <div
        style={{
          position: 'absolute',
          top: 100 + orb1Y,
          left: -100 + orb1X,
          width: 660,
          height: 660,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.28) 0%, rgba(14, 165, 233, 0.08) 50%, transparent 72%)',
          filter: 'blur(40px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 220 + orb2Y,
          right: -120 + orb2X,
          width: 700,
          height: 700,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(99, 102, 241, 0.24) 0%, rgba(56, 189, 248, 0.06) 52%, transparent 74%)',
          filter: 'blur(44px)',
        }}
      />

      {/* Animated editorial dot grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'radial-gradient(rgba(56, 189, 248, 0.16) 1.5px, transparent 1.5px)',
          backgroundSize: '38px 38px',
          backgroundPosition: `${(frame * 0.4) % 38}px ${(frame * 0.4) % 38}px`,
          opacity: 0.5,
        }}
      />

      {/* Subtle studio light beam */}
      <div
        style={{
          position: 'absolute',
          top: -200,
          left: shimmerX,
          width: 300,
          height: 2400,
          transform: 'rotate(20deg)',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.07) 50%, transparent 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
