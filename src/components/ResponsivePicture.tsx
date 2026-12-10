import type { ImgHTMLAttributes } from 'react';

export interface ResponsiveImageSources {
  fallback: string;
  avifSrcSet: string;
  webpSrcSet: string;
  sizes: string;
  width: number;
  height: number;
}

interface ResponsivePictureProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes' | 'width' | 'height'> {
  sources: ResponsiveImageSources;
}

export function ResponsivePicture({ sources, alt = '', ...imgProps }: ResponsivePictureProps) {
  return (
    <picture style={{ display: 'contents' }}>
      <source type="image/avif" srcSet={sources.avifSrcSet} sizes={sources.sizes} />
      <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sources.sizes} />
      <img
        src={sources.fallback}
        alt={alt}
        width={sources.width}
        height={sources.height}
        {...imgProps}
      />
    </picture>
  );
}
