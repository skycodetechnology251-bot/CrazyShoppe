/** CrazyShoppe design tokens (from the Stitch "Marketplace Design System"). */
export const colors = {
  primary: '#0056C3',
  onPrimary: '#FFFFFF',
  primaryContainer: '#1F6FEB',
  secondary: '#785A00',
  gold: '#F9BD00',
  onGold: '#251A00',
  tertiary: '#A33900',
  tertiaryContainer: '#CC4900',
  success: '#1B7A37',
  successContainer: '#E6F4EA',
  onSuccessContainer: '#0D471D',
  warning: '#B45309',
  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  background: '#F1F4F9',
  surface: '#FFFFFF',
  surfaceLow: '#EFF4FF',
  surfaceContainer: '#E5EEFF',
  surfaceHigh: '#DCE9FF',
  onSurface: '#0B1C30',
  onSurfaceVariant: '#424754',
  outline: '#727786',
  outlineVariant: '#C2C6D6',
  inverseSurface: '#213145',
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
  shadowColor: '#0B1C30',
  shadowOpacity: 0.08,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
} as const;
