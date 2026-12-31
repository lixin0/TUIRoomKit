import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { useUIConfig } from '../../uiConfig';
import { createWatermarkSvgUrl } from './watermark';
import type { WatermarkFont } from './watermark';
import './index.scss';

export interface TUIWatermarkProps extends Omit<HTMLAttributes<HTMLDivElement>, 'content'> {
  content?: string | string[];
  rotate?: number;
  gap?: [number, number];
  font?: WatermarkFont;
  maxWidth?: number;
  zIndex?: number;
  children?: ReactNode;
}

export function TUIWatermark(props: TUIWatermarkProps) {
  const {
    content,
    rotate = -50,
    gap,
    font,
    maxWidth,
    zIndex = 30,
    children,
    className,
    ...rest
  } = props;

  const { uiConfig } = useUIConfig();
  const backgroundImage = createWatermarkSvgUrl({
    content,
    rotate,
    gap,
    font,
    maxWidth,
    theme: uiConfig.theme,
  });

  const layerStyle: CSSProperties = {
    backgroundImage: backgroundImage || undefined,
    zIndex,
  };

  return (
    <div {...rest} className={['rk-watermark', className ?? ''].filter(Boolean).join(' ')}>
      {children}
      {backgroundImage ? <div className="rk-watermark-layer" style={layerStyle} aria-hidden="true" /> : null}
    </div>
  );
}

export default TUIWatermark;
