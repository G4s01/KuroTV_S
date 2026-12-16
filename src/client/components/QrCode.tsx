import React, { useMemo } from 'react';
import QRCode from 'qrcode';
import { oledTheme } from '../theme';

interface QrCodeProps {
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  margin?: number;
  style?: React.CSSProperties;
}

/**
 * High-performance, standards-compliant QR Code generator
 * Powered by 'qrcode' library (ISO/IEC 18004 compliant).
 * Always preserves dark modules on a white quiet zone for instant scanner readability
 * across both OLED Dark and High-Contrast Light console themes.
 */
export const QrCode: React.FC<QrCodeProps> = ({
  value,
  size = 200,
  fgColor = '#000000',
  bgColor = '#FFFFFF',
  margin = 3,
  style,
}) => {
  const qr = useMemo(() => {
    try {
      return QRCode.create(value || 'kurosync', {
        errorCorrectionLevel: 'M',
      });
    } catch (e) {
      console.warn('QR Code generation fallback:', e);
      return QRCode.create('error', { errorCorrectionLevel: 'L' });
    }
  }, [value]);

  const moduleCount = qr.modules.size;
  const totalSize = moduleCount + margin * 2;
  const cellSize = 10;
  const viewBoxSize = totalSize * cellSize;

  return (
    <div
      style={{
        display: 'inline-block',
        backgroundColor: bgColor,
        padding: '12px',
        borderRadius: '12px',
        border: `2px solid ${oledTheme.colors.borderStrong}`,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        shapeRendering="crispEdges"
        aria-label="CODICE QR DI COLLEGAMENTO"
        role="img"
        style={{ display: 'block', borderRadius: '4px' }}
      >
        <rect width="100%" height="100%" fill={bgColor} />
        {Array.from({ length: moduleCount }).map((_, r) =>
          Array.from({ length: moduleCount }).map((__, c) => {
            if (!qr.modules.get(r, c)) return null;
            return (
              <rect
                key={`${r}-${c}`}
                x={(c + margin) * cellSize}
                y={(r + margin) * cellSize}
                width={cellSize}
                height={cellSize}
                fill={fgColor}
              />
            );
          })
        )}
      </svg>
    </div>
  );
};
