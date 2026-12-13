import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/theme';
import { Icon, T } from './ui';

/** Bottom sheet modal used for Sort, Filters, size charts and pickers. */
export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={st.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[st.sheet, { paddingBottom: insets.bottom + space.md }]}>
        <View style={st.handle} />
        <View style={st.head}>
          <T v="titleLg">{title}</T>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Icon name="close" /></Pressable>
        </View>
        <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ padding: space.lg, gap: space.lg }}>{children}</ScrollView>
        {footer ? <View style={st.footer}>{footer}</View> : null}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.md },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
});
