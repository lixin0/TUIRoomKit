import { t } from '../../base';

export function summaryDownloadText(roomName: string, content: string, meta = ''): string {
  return [
    `# ${t('Summary.Title')}${roomName ? ` · ${roomName}` : ''}`,
    meta,
    content,
  ].filter(Boolean).join('\n\n');
}

export function exportSummary(roomName: string, text: string): void {
  const name = `${t('Summary.Title')}-${roomName}`.replace(/[\\/:*?"<>|]/g, '_');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
