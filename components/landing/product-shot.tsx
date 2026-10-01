import Image from 'next/image';
import type { ProductScreen } from './landing-content';

interface ProductShotProps {
  screen: ProductScreen;
  /** Above-the-fold shots load eagerly; everything else is lazy. */
  priority?: boolean;
  sizes?: string;
  className?: string;
  /** Load with the page instead of on scroll (for shots that fade in). */
  eager?: boolean;
}

/**
 * A real CampusHire screenshot in the Oxford chassis: a black bezel with a
 * faint gold hairline around a rounded white canvas, and a slim bar naming
 * the route the page lives on.
 */
export default function ProductShot({
  screen,
  priority = false,
  sizes = '(max-width: 760px) 100vw, 60vw',
  className,
  eager = false,
}: ProductShotProps) {
  return (
    <figure className={['ox-shot', className].filter(Boolean).join(' ')}>
      <div className="ox-shot-bar" aria-hidden>
        <span className="ox-shot-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="ox-shot-path">campushire{screen.path}</span>
      </div>
      <div className="ox-shot-canvas">
        <Image
          src={screen.src}
          alt={screen.alt}
          width={screen.width}
          height={screen.height}
          sizes={sizes}
          priority={priority}
          loading={priority ? undefined : eager ? 'eager' : 'lazy'}
          quality={85}
        />
      </div>
      {/* Phones only (CSS): the screenshot is cropped there, this opens it whole. */}
      <a className="ox-shot-zoom" href={screen.src} target="_blank" rel="noreferrer">
        View the full screen
      </a>
    </figure>
  );
}
