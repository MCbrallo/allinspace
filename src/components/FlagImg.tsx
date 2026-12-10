'use client';

/**
 * A country flag, at its own proportions.
 *
 * This component existed and nothing imported it, while fifty-one places
 * in the app wrote the same `<img src srcSet alt loading decoding>` block
 * by hand, each with its own `// eslint-disable-next-line
 * @next/next/no-img-element` above it.
 *
 * It also had the wrong shape. It asked flagcdn for `20x15`, `40x30` and
 * so on · a fixed 4:3 box, which the CDN fits the flag into. Most of the
 * app asks for `w20` / `w40`, width-only, which keeps each flag's real
 * proportions. Those are not interchangeable: flags are not all 3:2.
 * Switzerland and the Vatican are square, Qatar is 11:28, Nepal is not
 * even a rectangle. So a flag rendered at a different shape depending on
 * which panel you were looking at.
 *
 * Rewritten to the width-only form, which is both correct and what the
 * majority of the app already does. It also carries the two things every
 * hand-written copy left out: `loading="lazy"` and `decoding="async"`
 * everywhere, and an `onError` that hides the image rather than leaving a
 * broken-image glyph in a row of names.
 */

const SIZES = [20, 40, 80, 160, 320] as const;

/** The next size flagcdn publishes at or above `w`, for the 2x source. */
function retina(width: number): number {
    return SIZES.find(s => s >= width * 2) ?? 320;
}

export default function FlagImg({
    code,
    width = 20,
    className,
    style,
    alt = '',
}: {
    /** ISO 3166-1 alpha-2, either case. */
    code: string | null | undefined;
    width?: number;
    className?: string;
    style?: React.CSSProperties;
    /** Empty by default · a flag beside its own country name is
     *  decorative, and announcing "ES" before "Spain" is noise. Pass a
     *  real string only where the flag stands alone. */
    alt?: string;
}) {
    if (!code || code.length !== 2) return null;
    const lower = code.toLowerCase();
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={`https://flagcdn.com/w${width}/${lower}.png`}
            srcSet={`https://flagcdn.com/w${retina(width)}/${lower}.png 2x`}
            alt={alt}
            loading="lazy"
            decoding="async"
            className={className}
            style={{ display: 'inline-block', flexShrink: 0, ...style }}
            onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
    );
}
