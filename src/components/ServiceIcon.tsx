import { useState } from 'react';
import { resolveFileUrl } from './FileViewer';

export default function ServiceIcon({ value, size = 48 }: { value: unknown; size?: number }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = typeof value === 'string' ? resolveFileUrl(value) : null;
  if (!url || failedUrl === url) return '—';
  return (
    <img
      src={url}
      alt="Service icon"
      width={size}
      height={size}
      style={{ objectFit: 'contain' }}
      onError={() => setFailedUrl(url)}
    />
  );
}
