'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** Up to two initials from a display name ("Asha Rao Patil" → "AR"). */
export function initialsFor(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?'
  );
}

interface ProfileAvatarProps {
  /** Photo URL; empty, missing, expired or unreadable all fall back to initials. */
  src: string | null | undefined;
  name: string;
  /** Rendered width and height in CSS pixels (fixed, so nothing shifts). */
  size: number;
  /** Classes for both the photo and the initials tile (e.g. `sid-avatar`). */
  className?: string;
  style?: CSSProperties;
  /** Initials font size; defaults to about a third of the size. */
  fontSize?: number;
}

/**
 * A student's photo, or their initials when there is no usable photo
 * (UI audit F13). A failed request — including one that failed before the
 * page became interactive — swaps to the initials tile at the same size, so
 * no broken-image marker is shown and the layout does not move.
 */
export default function ProfileAvatar({
  src,
  name,
  size,
  className,
  style,
  fontSize,
}: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  // A new photo gets a fresh chance.
  useEffect(() => setFailed(false), [src]);

  // The request may have failed during server render, before onError was
  // attached; a finished image with no pixels is a failed one.
  useEffect(() => {
    const image = imageRef.current;
    if (image && image.complete && image.naturalWidth === 0) setFailed(true);
  }, [src]);

  const box: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
    ...style,
  };

  if (!src || failed) {
    return (
      <span
        className={className}
        aria-hidden="true"
        style={{
          ...box,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: fontSize ?? Math.round(size / 3),
        }}
      >
        {initialsFor(name)}
      </span>
    );
  }

  return (
    <Image
      ref={imageRef}
      className={className}
      src={src}
      alt=""
      width={size}
      height={size}
      unoptimized
      onError={() => setFailed(true)}
      style={{ ...box, objectFit: 'cover' }}
    />
  );
}
