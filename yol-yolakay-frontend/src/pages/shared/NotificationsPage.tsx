import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, BellOff, Car, Check, MessageSquare, Route, X } from 'lucide-react';
import { useNotificationActions, useNotificationList, useUnreadNotificationCount } from '../../hooks/useNotifications';
import { useAuthStore } from '../../store/authStore';
import { getRideNotificationPath } from '../../utils/rideNotificationPath';
import { formatNotificationTime } from '../../utils/formatNotificationTime';
import Button from '../../components/common/Button';
import SkeletonCard from '../../components/common/SkeletonCard';

const icons = { new_offer: Car, offer_accepted: Route, ride_cancelled: X, chat_message: MessageSquare, system: Bell };

export default function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const role = useAuthStore((state) => state.user?.role);
  const list = useNotificationList(unreadOnly);
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const { markRead, markAllRead } = useNotificationActions();
  const noticesById = new Map(list.data?.pages.flatMap((page) => (
    page.data.map((notice) => [notice._id, notice] as const)
  )));
  const items = Array.from(noticesById.values());

  return (
    <section className="journey-workspace journey-notifications" aria-labelledby="notifications-title">
      <header className="journey-heading">
        <h1 id="notifications-title">{t('notifications.title')}</h1>
      </header>
      <div className="journey-card-head journey-notification-tools">
        <div className="journey-action-row" role="group" aria-label={t('ridesUx.filter')}>
          <button type="button" className="journey-filter" aria-pressed={!unreadOnly}
            onClick={() => setUnreadOnly(false)}>{t('ridesUx.all')}</button>
          <button type="button" className="journey-filter" aria-pressed={unreadOnly}
            onClick={() => setUnreadOnly(true)}>
            {t('journey.unread')} <span>{unreadCount.toLocaleString(i18n.language)}</span>
          </button>
        </div>
        {unreadCount > 0 && (
          <Button type="button" variant="secondary" className="min-h-12"
            loading={markAllRead.isPending} onClick={() => markAllRead.mutate()}
            leftIcon={<Check size={16} aria-hidden="true" />}>{t('notifications.markAllRead')}</Button>
        )}
      </div>
      {list.isPending ? (
        <SkeletonCard count={3} />
      ) : list.isError && !list.data ? (
        <div className="journey-card journey-empty" role="alert">
          <p>{t('errors.network')}</p>
          <Button type="button" variant="secondary" onClick={() => void list.refetch()}>{t('ridesUx.retry')}</Button>
        </div>
      ) : items.length === 0 ? (
        <div className="journey-card journey-empty">
          <BellOff size={27} aria-hidden="true" />
          <p>{t(unreadOnly ? 'journey.noUnread' : 'notifications.empty')}</p>
        </div>
      ) : (
        <ul className="journey-card journey-notification-list">
          {items.map((notice) => {
            const Icon = icons[notice.type] ?? Bell;
            const path = getRideNotificationPath(notice.data?.rideId, notice.type, role);
            const unread = !notice.isRead;
            return (
              <li key={notice._id} className="journey-notification" data-unread={unread}>
                <span className="journey-notification-icon"><Icon size={19} aria-hidden="true" /></span>
                <div className="journey-notification-copy">
                  <h2>{path
                    ? <Link to={path} onClick={() => { if (unread) markRead.mutate(notice._id); }}>{notice.title}</Link>
                    : notice.title}</h2>
                  <p>{notice.body}</p>
                  <time dateTime={notice.createdAt}>{formatNotificationTime(notice.createdAt, i18n.language)}</time>
                  {unread && <span className="sr-only">{t('journey.unread')}</span>}
                  {unread && !path && (
                    <Button type="button" variant="ghost" size="sm" className="mt-1 min-h-12"
                      loading={markRead.isPending && markRead.variables === notice._id}
                      onClick={() => markRead.mutate(notice._id)}>{t('notifications.markRead')}</Button>
                  )}
                </div>
                {path && <ArrowRight className="journey-notification-arrow" size={17} aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
      {list.hasNextPage && (
        <div className="mt-3">
          {list.isFetchNextPageError && <p role="alert">{t('errors.network')}</p>}
          <Button type="button" variant="secondary" className="min-h-12" disabled={list.isFetching}
            loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {t(list.isFetchNextPageError ? 'ridesUx.retry' : 'notifications.loadMore')}
          </Button>
        </div>
      )}
    </section>
  );
}
