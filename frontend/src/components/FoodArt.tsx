/**
 * Food imagery, one per food type.
 *
 * Keys listed in PHOTO_KEYS render a real photograph shipped locally at
 * `public/images/food/<key>.jpg` (no hotlinking, so nothing can 404 mid
 * demo). Every other key, and any photo that fails to load, falls back to
 * an original flat illustration drawn below — vector, ~1 KB, always loads,
 * and consistent with the palette.
 *
 * To add a photo for another key: drop `public/images/food/<key>.jpg` and
 * add that key to PHOTO_KEYS.
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

/** Keys that have a real photo on disk. The rest use the drawing. */
const PHOTO_KEYS = new Set<FoodKey>(['biryani', 'dosa', 'beverage', 'dessert'])

/** Keys the restaurant service stores in `image_key`. */
export type FoodKey =
  | 'dosa'
  | 'biryani'
  | 'curry'
  | 'pizza'
  | 'burger'
  | 'noodles'
  | 'dessert'
  | 'beverage'
  | 'salad'
  | 'fries'
  | 'kebab'
  | 'thali'
  | 'roll'
  | 'icecream'
  | 'soup'

const C = {
  bg: '#F9F4EC',
  bgAlt: '#FBEEE5',
  plate: '#FFFFFF',
  plateEdge: '#EAE7E1',
  shadow: '#EFE7DA',
  golden: '#E8A33E',
  goldenDeep: '#CE8526',
  carrot: '#E8793E',
  carrotDeep: '#C9602B',
  leaf: '#507A58',
  leafLight: '#7FA587',
  cream: '#FBF3E4',
  chilli: '#C0392B',
  cocoa: '#6B4226',
  cocoaLight: '#A1673F',
  ink: '#3A3226',
  berry: '#B5456B',
  sky: '#8FB8C9',
}

type Art = Record<FoodKey, ReactElement>

/* Each drawing lives in a 320 x 240 box with a soft backdrop. */
const ART: Art = {
  dosa: (
    <g>
      <circle cx="160" cy="124" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="166" rx="104" ry="26" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <path d="M96 164 L160 70 L224 164 Z" fill={C.golden} />
      <path d="M160 70 L224 164 H178 Z" fill={C.goldenDeep} opacity="0.5" />
      <path d="M120 150 q40 -14 80 0" stroke={C.goldenDeep} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
      <circle cx="104" cy="178" r="15" fill={C.leaf} />
      <circle cx="104" cy="178" r="15" fill="none" stroke={C.plate} strokeWidth="3" />
      <circle cx="216" cy="178" r="15" fill={C.chilli} />
      <circle cx="216" cy="178" r="15" fill="none" stroke={C.plate} strokeWidth="3" />
    </g>
  ),
  biryani: (
    <g>
      <circle cx="160" cy="118" r="88" fill={C.bgAlt} />
      <ellipse cx="160" cy="118" rx="92" ry="54" fill={C.cream} />
      <ellipse cx="160" cy="104" rx="76" ry="40" fill={C.plate} opacity="0.55" />
      <path d="M68 118 a92 60 0 0 0 184 0 a92 44 0 0 1 -184 0 Z" fill={C.cocoa} />
      <path d="M68 118 a92 58 0 0 0 184 0" fill={C.cocoaLight} opacity="0.35" />
      <circle cx="126" cy="100" r="7" fill={C.golden} />
      <circle cx="170" cy="92" r="6" fill={C.carrot} />
      <circle cx="198" cy="106" r="7" fill={C.golden} />
      <circle cx="146" cy="116" r="5" fill={C.chilli} />
      <path d="M182 118 q16 -12 30 -4 q-14 10 -30 4 Z" fill={C.leaf} />
    </g>
  ),
  curry: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="132" rx="92" ry="52" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <ellipse cx="160" cy="128" rx="74" ry="40" fill={C.carrot} />
      <ellipse cx="160" cy="124" rx="74" ry="38" fill={C.carrotDeep} opacity="0.28" />
      <path d="M118 124 q42 -22 84 2" stroke={C.cream} strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.85" />
      <rect x="140" y="108" width="20" height="20" rx="4" fill={C.cream} transform="rotate(-12 150 118)" />
      <rect x="172" y="122" width="18" height="18" rx="4" fill={C.cream} transform="rotate(16 181 131)" />
      <path d="M126 146 q12 -8 22 -2 q-10 8 -22 2 Z" fill={C.leaf} />
    </g>
  ),
  pizza: (
    <g>
      <circle cx="160" cy="120" r="88" fill={C.bgAlt} />
      <circle cx="160" cy="120" r="78" fill={C.golden} />
      <circle cx="160" cy="120" r="64" fill={C.cream} />
      <circle cx="160" cy="120" r="64" fill={C.carrot} opacity="0.22" />
      <circle cx="130" cy="98" r="11" fill={C.chilli} />
      <circle cx="190" cy="104" r="11" fill={C.chilli} />
      <circle cx="146" cy="146" r="11" fill={C.chilli} />
      <circle cx="192" cy="146" r="9" fill={C.chilli} />
      <path d="M118 118 q10 -8 18 -2 q-8 8 -18 2 Z" fill={C.leaf} />
      <path d="M168 76 q10 -7 17 -1 q-8 8 -17 1 Z" fill={C.leaf} />
      <path d="M160 56 L160 184" stroke={C.plate} strokeWidth="3" opacity="0.5" />
      <path d="M96 120 L224 120" stroke={C.plate} strokeWidth="3" opacity="0.5" />
    </g>
  ),
  burger: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <path d="M78 110 a82 62 0 0 1 164 0 Z" fill={C.golden} />
      <circle cx="132" cy="84" r="4" fill={C.cream} />
      <circle cx="160" cy="74" r="4" fill={C.cream} />
      <circle cx="188" cy="84" r="4" fill={C.cream} />
      <path d="M76 112 q84 26 168 0 q-10 16 -24 14 q-60 10 -120 0 q-14 2 -24 -14 Z" fill={C.leafLight} />
      <rect x="80" y="128" width="160" height="22" rx="10" fill={C.cocoa} />
      <rect x="84" y="150" width="152" height="10" rx="5" fill={C.golden} opacity="0.9" />
      <path d="M84 160 h152 a30 24 0 0 1 -30 22 h-92 a30 24 0 0 1 -30 -22 Z" fill={C.goldenDeep} />
    </g>
  ),
  noodles: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <path d="M198 54 L252 94" stroke={C.cocoaLight} strokeWidth="7" strokeLinecap="round" />
      <path d="M214 48 L264 90" stroke={C.cocoaLight} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="160" cy="126" rx="88" ry="26" fill={C.cream} />
      <path d="M96 106 q22 -18 44 0 q22 18 44 0 q22 -18 40 2" stroke={C.golden} strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M100 122 q22 -18 44 0 q22 18 44 0 q22 -18 38 2" stroke={C.goldenDeep} strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.75" />
      <path d="M72 126 a88 64 0 0 0 176 0 a88 40 0 0 1 -176 0 Z" fill={C.chilli} />
      <path d="M72 126 a88 60 0 0 0 176 0" fill={C.ink} opacity="0.12" />
      <path d="M186 110 q14 -10 26 -3 q-12 10 -26 3 Z" fill={C.leaf} />
    </g>
  ),
  dessert: (
    <g>
      <circle cx="160" cy="122" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="180" rx="92" ry="20" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <path d="M100 172 L160 62 L220 172 Z" fill={C.cocoaLight} />
      <path d="M118 140 L160 62 L202 140 Z" fill={C.cocoa} />
      <path d="M110 156 q50 -16 100 0 l-6 12 q-44 -14 -88 0 Z" fill={C.cream} />
      <circle cx="160" cy="70" r="11" fill={C.berry} />
      <path d="M160 60 q8 -8 14 -4" stroke={C.leaf} strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  ),
  beverage: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <path d="M170 36 L190 30 L182 118" stroke={C.chilli} strokeWidth="8" fill="none" strokeLinecap="round" />
      <rect x="104" y="60" width="112" height="18" rx="9" fill={C.carrot} />
      <path d="M112 80 h96 l-12 110 a14 14 0 0 1 -14 12 h-44 a14 14 0 0 1 -14 -12 Z" fill={C.cream} />
      <path d="M118 104 h84 l-9 86 a12 12 0 0 1 -12 10 h-42 a12 12 0 0 1 -12 -10 Z" fill={C.cocoaLight} />
      <path d="M118 104 h84 l-2 18 h-80 Z" fill={C.plate} opacity="0.7" />
      <circle cx="136" cy="150" r="4" fill={C.plate} opacity="0.55" />
      <circle cx="184" cy="168" r="3" fill={C.plate} opacity="0.55" />
    </g>
  ),
  salad: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="128" rx="92" ry="48" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <ellipse cx="124" cy="116" rx="30" ry="22" fill={C.leaf} transform="rotate(-18 124 116)" />
      <ellipse cx="186" cy="112" rx="32" ry="22" fill={C.leafLight} transform="rotate(14 186 112)" />
      <ellipse cx="156" cy="136" rx="30" ry="20" fill={C.leaf} opacity="0.85" />
      <circle cx="120" cy="140" r="11" fill={C.chilli} />
      <circle cx="196" cy="140" r="10" fill={C.chilli} />
      <circle cx="162" cy="104" r="8" fill={C.golden} />
      <path d="M72 128 a92 56 0 0 0 176 0 a92 36 0 0 1 -176 0 Z" fill={C.sky} opacity="0.5" />
    </g>
  ),
  fries: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <rect x="128" y="44" width="14" height="76" rx="7" fill={C.golden} transform="rotate(-14 135 82)" />
      <rect x="152" y="36" width="14" height="84" rx="7" fill={C.goldenDeep} />
      <rect x="176" y="46" width="14" height="74" rx="7" fill={C.golden} transform="rotate(12 183 83)" />
      <rect x="140" y="52" width="14" height="70" rx="7" fill={C.goldenDeep} opacity="0.8" transform="rotate(-4 147 87)" />
      <path d="M110 112 h100 l-14 78 a12 12 0 0 1 -12 10 h-48 a12 12 0 0 1 -12 -10 Z" fill={C.chilli} />
      <path d="M118 134 h84 l-3 18 h-78 Z" fill={C.cream} opacity="0.85" />
    </g>
  ),
  kebab: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="176" rx="94" ry="20" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <path d="M66 148 L254 92" stroke={C.plateEdge} strokeWidth="6" strokeLinecap="round" />
      <rect x="86" y="118" width="40" height="32" rx="12" fill={C.cocoa} transform="rotate(-17 106 134)" />
      <rect x="128" y="106" width="40" height="32" rx="12" fill={C.carrotDeep} transform="rotate(-17 148 122)" />
      <rect x="170" y="94" width="40" height="32" rx="12" fill={C.cocoa} transform="rotate(-17 190 110)" />
      <rect x="208" y="84" width="34" height="28" rx="11" fill={C.leaf} transform="rotate(-17 225 98)" />
      <circle cx="108" cy="166" r="12" fill={C.leafLight} />
      <circle cx="108" cy="166" r="12" fill="none" stroke={C.plate} strokeWidth="3" />
    </g>
  ),
  thali: (
    <g>
      <circle cx="160" cy="120" r="88" fill={C.bgAlt} />
      <circle cx="160" cy="120" r="84" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <circle cx="160" cy="120" r="68" fill="none" stroke={C.plateEdge} strokeWidth="2" />
      <ellipse cx="160" cy="146" rx="34" ry="20" fill={C.cream} />
      <circle cx="116" cy="92" r="19" fill={C.carrot} />
      <circle cx="160" cy="78" r="19" fill={C.leaf} />
      <circle cx="204" cy="92" r="19" fill={C.golden} />
      <circle cx="212" cy="140" r="15" fill={C.chilli} />
      <circle cx="108" cy="140" r="15" fill={C.cocoaLight} />
      <path d="M140 150 q20 -8 40 0" stroke={C.golden} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  roll: (
    <g>
      <circle cx="160" cy="120" r="86" fill={C.bgAlt} />
      <ellipse cx="160" cy="180" rx="90" ry="18" fill={C.plate} stroke={C.plateEdge} strokeWidth="2" />
      <rect x="84" y="94" width="152" height="60" rx="30" fill={C.cream} transform="rotate(-10 160 124)" />
      <rect x="84" y="94" width="152" height="60" rx="30" fill={C.golden} opacity="0.3" transform="rotate(-10 160 124)" />
      <path d="M98 108 q26 -10 26 44" stroke={C.goldenDeep} strokeWidth="3" fill="none" opacity="0.5" transform="rotate(-10 160 124)" />
      <ellipse cx="226" cy="110" rx="18" ry="26" fill={C.cocoa} transform="rotate(-10 226 110)" />
      <circle cx="222" cy="100" r="6" fill={C.leaf} />
      <circle cx="230" cy="118" r="5" fill={C.chilli} />
    </g>
  ),
  icecream: (
    <g>
      <circle cx="160" cy="118" r="86" fill={C.bgAlt} />
      <path d="M124 128 L160 212 L196 128 Z" fill={C.golden} />
      <path d="M132 144 L188 144" stroke={C.goldenDeep} strokeWidth="3" opacity="0.6" />
      <path d="M142 166 L178 166" stroke={C.goldenDeep} strokeWidth="3" opacity="0.6" />
      <circle cx="136" cy="110" r="30" fill={C.cream} />
      <circle cx="184" cy="110" r="30" fill={C.berry} />
      <circle cx="160" cy="80" r="30" fill={C.cocoaLight} />
      <circle cx="160" cy="52" r="8" fill={C.chilli} />
    </g>
  ),
  soup: (
    <g>
      <circle cx="160" cy="124" r="86" fill={C.bgAlt} />
      <path d="M132 56 q14 -14 0 -28" stroke={C.plateEdge} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M160 48 q14 -16 0 -32" stroke={C.plateEdge} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M188 56 q14 -14 0 -28" stroke={C.plateEdge} strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx="160" cy="124" rx="88" ry="30" fill={C.golden} />
      <ellipse cx="160" cy="120" rx="88" ry="28" fill={C.goldenDeep} opacity="0.25" />
      <path d="M72 124 a88 62 0 0 0 176 0 a88 40 0 0 1 -176 0 Z" fill={C.plate} />
      <path d="M72 124 a88 58 0 0 0 176 0" fill={C.plateEdge} opacity="0.5" />
      <circle cx="136" cy="118" r="6" fill={C.leaf} />
      <circle cx="184" cy="124" r="5" fill={C.chilli} />
      <circle cx="162" cy="112" r="4" fill={C.cream} />
    </g>
  ),
}

const FALLBACK: FoodKey = 'thali'

function isFoodKey(value: string): value is FoodKey {
  return value in ART
}

type Props = {
  /** The `image_key` from the API. Unknown keys fall back to a thali. */
  imageKey: string
  /** Used for the alt text and the photo filename. */
  name: string
  className?: string
}

export default function FoodArt({ imageKey, name, className = '' }: Props) {
  const key: FoodKey = isFoodKey(imageKey) ? imageKey : FALLBACK
  // A photo that 404s or fails to decode flips this, and the drawing for the
  // same key renders instead — so a missing file is never a broken image.
  const [photoFailed, setPhotoFailed] = useState(false)

  if (PHOTO_KEYS.has(key) && !photoFailed) {
    return (
      <img
        src={`/images/food/${key}.jpg`}
        alt={name}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
        onError={() => setPhotoFailed(true)}
      />
    )
  }

  return (
    <svg
      viewBox="0 0 320 240"
      role="img"
      aria-label={name}
      preserveAspectRatio="xMidYMid slice"
      className={`h-full w-full ${className}`}
    >
      <rect width="320" height="240" fill={C.bg} />
      {ART[key]}
    </svg>
  )
}
