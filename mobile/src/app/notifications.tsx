import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/TopBar';
import { Empty, ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useOpenTarget } from '@/lib/hooks';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';

export default function Notifications() {
  const qc = useQueryClient();
  const open = useOpenTarget();
  const refresh = useAuth((s) => s.refresh);
  const q = useQuery({ queryKey: ['notifications'], queryFn: api.notifications });
  const read = useMutation({
    mutationFn: (id?: number) => api.readNotifications(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      refresh();
    },
  });
  return (
    <View style={{ flex: 1 }}>
      <BackBar
        title="Notifications"
        right={q.data?.unread ? <Pressable onPress={() => read.mutate(undefined)} hitSlop={8}><T v="labelMd" color={colors.onPrimary}>Mark all read</T></Pressable> : null}
      />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <FlatList
          data={q.data.data}
          keyExtractor={(n) => String(n.id)}
          contentContainerStyle={{ padding: space.page, gap: space.sm }}
          refreshing={q.isRefetching}
          onRefresh={() => q.refetch()}
          ListEmptyComponent={<Empty icon="notifications_none" title="You're all caught up" />}
          renderItem={({ item: n }) => (
            <Pressable
              style={[st.row, !n.read && st.unread]}
              onPress={() => {
                if (!n.read) read.mutate(n.id);
                open(n.target, n.url);
              }}
            >
              <View style={st.icon}><Icon name={n.icon} size={20} color={colors.primary} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="titleSm">{n.title}</T>
                {n.body ? <T v="bodySm" color={colors.onSurfaceVariant}>{n.body}</T> : null}
                <T v="labelSm" color={colors.outline}>{shortDate(n.at)}</T>
              </View>
              {!n.read ? <View style={st.dot} /> : null}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.surface, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  unread: { backgroundColor: colors.surfaceLow, borderColor: colors.surfaceHigh },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
});
