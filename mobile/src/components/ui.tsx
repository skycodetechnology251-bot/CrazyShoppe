import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type ColorValue, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { iconName } from '@/lib/format';
import { colors, fonts, radius, space, type } from '@/theme';

type IconGlyph = ComponentProps<typeof MaterialIcons>['name'];

/** Material icon by the website's Material Symbols name ("content_cut"), with a safe fallback. */
export function Icon({ name, size = 22, color = colors.onSurface, style }: { name: string | null | undefined; size?: number; color?: ColorValue; style?: StyleProp<TextStyle> }) {
  const glyph = iconName(name);
  const known = glyph in MaterialIcons.glyphMap ? (glyph as IconGlyph) : 'category';
  return <MaterialIcons name={known} size={size} color={color as string} style={style} />;
}

export function T({ v = 'bodyMd', color = colors.onSurface, style, children, numberOfLines, selectable }: { v?: keyof typeof type; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; selectable?: boolean }) {
  return (
    <Text numberOfLines={numberOfLines} selectable={selectable} style={[type[v], { color }, style]}>
      {children}
    </Text>
  );
}

type ButtonKind = 'primary' | 'buy' | 'gold' | 'outline' | 'ghost';
export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style, small }: { title: string; onPress?: () => void; kind?: ButtonKind; icon?: string; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const bg = { primary: colors.primary, buy: colors.tertiaryContainer, gold: colors.gold, outline: colors.surface, ghost: 'transparent' }[kind];
  const fg = { primary: colors.onPrimary, buy: colors.onTertiaryContainer, gold: colors.onGold, outline: colors.primary, ghost: colors.primary }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        kind === 'outline' && { borderWidth: 1, borderColor: colors.outlineVariant },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 20} color={fg} /> : null}
          <Text style={[small ? type.labelMd : type.labelLg, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: string }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active ? s.chipActive : null]}>
      {icon ? <Icon name={icon} size={16} color={active ? colors.onPrimary : colors.onSurface} /> : null}
      <Text style={[type.labelMd, { color: active ? colors.onPrimary : colors.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

export function RatingPill({ rating, small }: { rating: number; small?: boolean }) {
  if (!rating) return null;
  return (
    <View style={[s.rating, small && { paddingHorizontal: 4, paddingVertical: 1 }]}>
      <Text style={[small ? type.labelSm : type.labelMd, { color: '#fff' }]}>{rating.toFixed(1)}</Text>
      <Icon name="star" size={small ? 10 : 12} color="#fff" />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionHeader({ title, action, onAction, icon }: { title: string; action?: string; onAction?: () => void; icon?: string }) {
  return (
    <View style={s.section}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
        {icon ? <Icon name={icon} size={20} color={colors.tertiary} /> : null}
        <T v="headlineMd" numberOfLines={1}>{title}</T>
      </View>
      {action ? (
        <Pressable onPress={onAction} style={s.sectionAction} hitSlop={8}>
          <T v="labelMd" color={colors.onPrimary}>{action}</T>
          <Icon name="chevron_right" size={16} color={colors.onPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <T v="labelMd" color={colors.onSurfaceVariant}>{label}</T>
      <TextInput placeholderTextColor={colors.outline} style={[s.input, error ? { borderColor: colors.error } : null, style]} {...props} />
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
    </View>
  );
}

export function Loading({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ padding: 40, alignItems: 'center', justifyContent: 'center' }, style]}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function Empty({ icon = 'inventory_2', title, body, action, onAction }: { icon?: string; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: space.xl, gap: 10 }}>
      <View style={s.emptyIcon}><Icon name={icon} size={36} color={colors.primary} /></View>
      <T v="titleLg" style={{ textAlign: 'center' }}>{title}</T>
      {body ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>{body}</T> : null}
      {action ? <Button title={action} onPress={onAction} style={{ marginTop: 6, alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Something went wrong.';
  return <Empty icon="cloud_off" title="Couldn't load this" body={msg} action={onRetry ? 'Try again' : undefined} onAction={onRetry} />;
}

export const s = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: radius.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnSmall: { minHeight: 34, paddingHorizontal: space.md, gap: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: colors.surfaceContainer },
  chipActive: { backgroundColor: colors.primary },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.success, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, padding: space.md },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.page, paddingTop: space.lg, paddingBottom: space.sm },
  sectionAction: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.full, paddingLeft: 10, paddingRight: 4, paddingVertical: 4 },
  input: { borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 11, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface, backgroundColor: colors.surface },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
