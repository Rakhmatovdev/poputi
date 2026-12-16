export function formatNotificationTime(createdAt: string, language: string) {
  const date = new Date(createdAt);
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  if (minutes < 1) return relative.format(0, 'seconds');
  if (minutes < 60) return relative.format(-minutes, 'minutes');
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hours');
  return date.toLocaleDateString(language, { dateStyle: 'medium' });
}
