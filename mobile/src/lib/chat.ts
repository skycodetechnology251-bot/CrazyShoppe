import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '@/store/auth';
import { api, ApiError } from './api';

/**
 * Opens the chat with a store (signing in first if needed). "draft" is put in the message box
 * for the shopper to finish, e.g. a bulk quote request.
 */
export function useStartChat() {
  const router = useRouter();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  return useCallback(
    async (storeSlug: string | undefined, opts: { product_id?: number; draft?: string } = {}) => {
      if (!storeSlug) return;
      if (!user) return router.push('/login');
      try {
        const { data } = await api.startChat(storeSlug, { product_id: opts.product_id });
        qc.setQueryData(['conversation', String(data.id)], data);
        qc.invalidateQueries({ queryKey: ['conversations'] });
        router.push({ pathname: '/messages/[id]', params: { id: String(data.id), ...(opts.draft ? { draft: opts.draft } : {}) } });
      } catch (e) {
        Alert.alert('Could not open the chat', e instanceof ApiError ? e.message : 'Please try again.');
      }
    },
    [router, qc, user],
  );
}
