/** CrazyShoppe design tokens: yellow & sandal theme, matching the website (v1.13.0). */
export const colors = {
  /** Yellow brand header and bars. */
  header: '#F9BD00',
  onHeader: '#2B1D00',
  onHeaderMuted: '#5C4300',
  headerContainer: '#FFD873',
  /** Sandalwood: links, chips, main buttons and active states (readable on white). */
  primary: '#8B5E34',
  onPrimary: '#FFFFFF',
  primaryContainer: '#A8794A',
  onPrimaryMuted: '#F3E5CF',
  sandal: '#E8D5B5',
  secondary: '#7A4F00',
  gold: '#F9BD00',
  onGold: '#251A00',
  tertiary: '#9A4E00',
  tertiaryContainer: '#FF9F0A',
  onTertiaryContainer: '#2B1D00',
  success: '#1B7A37',
  successContainer: '#E6F4EA',
  onSuccessContainer: '#0D471D',
  warning: '#B45309',
  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  background: '#F8F1E5',
  surface: '#FFFFFF',
  surfaceLow: '#FCF7EE',
  surfaceContainer: '#F2E7D5',
  surfaceHigh: '#ECDFC9',
  onSurface: '#2A2118',
  onSurfaceVariant: '#5E5243',
  outline: '#8C7B66',
  outlineVariant: '#E3D4BD',
  inverseSurface: '#3B2A1A',
  inverseOnSurface: '#FFF7EC',
  scrim: 'rgba(0,0,0,0.45)',
} as const;

export const fonts = {
  display: 'Alatsi_400Regular',
  body: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
} as const;

export const type = {
  displayLg: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.25 },
  headlineLg: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  headlineMd: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26 },
  titleLg: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  titleMd: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  titleSm: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  bodyLg: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyMd: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  bodySm: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  labelLg: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, letterSpacing: 0.1 },
  labelMd: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  labelSm: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, page: 12 } as const;
export const radius = { sm: 4, md: 8, lg: 12, xl: 16, xxl: 24, full: 9999 } as const;

export const shadow = {
  shadowColor: '#2A2118',
  shadowOpacity: 0.08,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
} as const;
