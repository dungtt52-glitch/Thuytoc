import { useMemo } from 'react';
import { getFishPortraitDataUrl } from '../game/FishArtRenderer';

interface FishPortraitProps {
  speciesId: string;
  variantCode?: string;
  alt: string;
  width?: number;
  height?: number;
}

export function FishPortrait({
  speciesId,
  variantCode,
  alt,
  width = 132,
  height = 90,
}: FishPortraitProps) {
  const src = useMemo(
    () => getFishPortraitDataUrl(speciesId, variantCode),
    [speciesId, variantCode],
  );

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      style={{
        display: 'block',
        width,
        height,
        objectFit: 'contain',
        filter: 'drop-shadow(0 6px 10px rgba(4, 18, 24, 0.36))',
      }}
    />
  );
}
