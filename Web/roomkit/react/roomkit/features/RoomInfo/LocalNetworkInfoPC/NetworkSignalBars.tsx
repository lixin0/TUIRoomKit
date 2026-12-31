import './NetworkSignalBars.scss';

export interface NetworkSignalBarsProps {
  level: string;
  compact?: boolean;
}

export function NetworkSignalBars(props: NetworkSignalBarsProps) {
  const { level, compact } = props;
  return (
    <span
      className={[
        'network-signal-bars',
        `network-signal-bars-${level}`,
        compact ? 'is-compact' : '',
      ].filter(Boolean).join(' ')}
    >
      <i />
      <i />
      <i />
    </span>
  );
}

export default NetworkSignalBars;
