import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { notificationApi, notificationKeys } from '../api/notificationApi';
import { useToast } from '../components/common/useToast';
import { useAuthStore } from '../store/authStore';

export function useNotificationList(unreadOnly = false, enabled = true) {
  const userId = useAuthStore((s) => s.user?._id);
  return useInfiniteQuery({
    queryKey: notificationKeys.list(userId, unreadOnly),
    queryFn: ({ pageParam, signal }) => notificationApi.getNotifications(pageParam, unreadOnly, signal),
    enabled: Boolean(userId) && enabled,
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => pagination.hasNextPage ? pagination.page + 1 : undefined,
    refetchOnWindowFocus: true,
  });
}

export function useUnreadNotificationCount() {
  const userId = useAuthStore((s) => s.user?._id);
  return useQuery({
    queryKey: notificationKeys.count(userId),
    queryFn: ({ signal }) => notificationApi.getUnreadCount(signal),
    enabled: Boolean(userId),
    refetchOnWindowFocus: true,
  });
}

export function useNotificationActions() {
  const userId = useAuthStore((s) => s.user?._id);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { t } = useTranslation();

  const onSuccess = () => queryClient.invalidateQueries({ queryKey: notificationKeys.account(userId) });
  const onError = () => {
    if (useAuthStore.getState().user?._id === userId) showToast(t('errors.network'), 'error');
  };

  const markRead = useMutation({ mutationFn: notificationApi.markRead, onSuccess, onError });
  const markAllRead = useMutation({ mutationFn: notificationApi.markAllRead, onSuccess, onError });
  return { markRead, markAllRead };
}
