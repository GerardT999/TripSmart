/**
 * TripSmart "Boarding Pass" theme.
 * Use these tokens in every screen; never hard-code colors (see CLAUDE.md).
 * Coral and teal are for small elements only (badges, icons, banners).
 */

export const Colors = {
  passBlue: '#4462FF', // primary, trip pass background, buttons
  mapDots: '#5772FF', // dotted world map, secondary blue
  inkNavy: '#081339', // text, dividers, barcode
  stubWhite: '#FFFFFF', // cards, ticket stub
  watermark: '#ECEFFF', // subtle fills, watermarks
  alertCoral: '#E5533D', // warnings: rain, 80% budget, errors
  runwayTeal: '#1F9E8F', // success: confirmed, packed, on pace

  // Supporting shades used by the wireframes
  background: '#F4F6FF', // screen background
  slate: '#5B6B7F', // secondary text
  border: '#E1E5F5', // hairlines, tab bar border
  coralTint: '#FDEDEA', // background behind coral text
  coralText: '#8A2A1C', // readable coral text on coralTint
  tealTint: '#E3F4F1', // background behind teal text
  tealText: '#136B61', // readable teal text on tealTint
} as const;

/** Red Hat Display weights, loaded in src/app/_layout.tsx. */
export const Fonts = {
  regular: 'RedHatDisplay_400Regular', // body text
  medium: 'RedHatDisplay_500Medium', // labels
  bold: 'RedHatDisplay_700Bold', // headings, buttons
  black: 'RedHatDisplay_900Black', // city codes, big numbers
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 14, // cards
  lg: 20, // trip pass
  pill: 999,
} as const;

/** Minimum touch target (CLAUDE.md: at least 44 x 44). */
export const TouchTarget = 44;
