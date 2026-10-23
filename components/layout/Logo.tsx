'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Code2 } from 'lucide-react';

type LogoProps = {
  className?: string;
  showText?: boolean;
  collapsed?: boolean;
};

export function Logo({ className = '', showText = true, collapsed = false }: LogoProps) {
  const [imgError, setImgError] = useState(false);
  const displayText = showText && !collapsed;

  return (
    <div className={`brand ${className} ${collapsed ? 'brand-collapsed' : ''}`}>
      {!imgError ? (
        <span
          className="brand-mark-wrapper"
          style={{
            display: 'grid',
            placeItems: 'center',
            width: 32,
            height: 32,
            borderRadius: 9,
            overflow: 'hidden',
            background: 'transparent',
            flexShrink: 0,
          }}
        >
          <Image
            src="/logo.svg"
            alt="Taskly"
            width={32}
            height={32}
            className="brand-mark-img"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            onError={() => setImgError(true)}
            priority
          />
        </span>
      ) : (
        <span className="brand-mark">
          <Code2 size={18} strokeWidth={2.3} />
        </span>
      )}

      {displayText && (
        <>
          <span>taskly</span>
          <span className="brand-dot" />
        </>
      )}
    </div>
  );
}
