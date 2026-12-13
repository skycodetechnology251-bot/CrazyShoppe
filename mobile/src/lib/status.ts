import { colors } from '@/theme';

export const STATUS_COLOR: Record<string, string> = {
  pending: colors.warning,
  processing: colors.primary,
  shipped: colors.primary,
  delivered: colors.success,
  cancelled: colors.error,
};
