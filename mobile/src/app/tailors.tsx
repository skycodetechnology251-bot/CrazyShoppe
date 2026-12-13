import { useInfiniteQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { TailorRow } from '@/components/Tailor';
import { BackBar } from '@/components/TopBar';
import { Chip, Empty, ErrorState, Icon, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, fonts, radius, space } from '@/theme';

export default function Tailors() {
  const params = useLocalSearchParams<{ speciality?: string; city?: string }>();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [city, setCity] = useState(params.city ?? '');
  const [speciality, setSpeciality] = useState(params.speciality ?? '');
  const [homeVisit, setHomeVisit] = useState(false);
  const filters = { q: search || undefined, city: city || undefined, speciality: speciality || undefined, home_visit: homeVisit || undefined };
  const q = useInfiniteQuery({
    queryKey: ['tailors', filters],
    queryFn: ({ pageParam }) => api.tailors({ ...filters, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (l) => (l.meta.current_page < l.meta.last_page ? l.meta.current_page + 1 : undefined),
  });
  const first = q.data?.pages[0];
  const tailors = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Tailors" />
      <View style={st.searchWrap}>
        <View style={st.search}>
          <Icon name="search" size={20} color={colors.onSurfaceVariant} />
          <TextInput value={text} onChangeText={setText} onSubmitEditing={() => setSearch(text.trim())} returnKeyType="search" placeholder="Search tailors or city" placeholderTextColor={colors.outline} style={st.input} />
        </View>
      </View>
      <FlatList
        data={tailors}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ padding: space.page, gap: space.sm }}
        onEndReached={() => q.hasNextPage && q.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ gap: space.sm, marginBottom: space.sm }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label="Home visits" icon="home" active={homeVisit} onPress={() => setHomeVisit(!homeVisit)} />
              {(first?.cities ?? []).map((c) => <Chip key={c.city} label={`${c.city} (${c.count})`} active={city === c.city} onPress={() => setCity(city === c.city ? '' : c.city)} />)}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(first?.specialities ?? []).map((s) => <Chip key={s} label={s} active={speciality === s} onPress={() => setSpeciality(speciality === s ? '' : s)} />)}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <Empty icon="content_cut" title="No tailors match" body="Try another city or speciality." />}
        renderItem={({ item }) => <TailorRow t={item} />}
      />
    </View>
  );
}

const st = StyleSheet.create({
  searchWrap: { backgroundColor: colors.primary, paddingHorizontal: space.page, paddingBottom: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 12 },
  input: { flex: 1, paddingVertical: 10, fontFamily: fonts.body, fontSize: 15, color: colors.onSurface },
});
