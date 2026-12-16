import type { User } from '../types';

export function getNotificationsPath(role: User['role'] | undefined) {
  return role === 'driver' ? '/driver/notifications' : '/notifications';
}

export function getRideNotificationPath(
  rideId: unknown,
  type: unknown,
  role: User['role'] | undefined,
): string | null {
  if (role !== 'driver' && role !== 'user') return null;
  if (type === 'ride_cancelled') return role === 'driver' ? '/driver/history' : '/home';
  if (type !== 'chat_message' && type !== 'new_offer' && type !== 'offer_accepted') return null;
  if (typeof rideId !== 'string' || !/^[a-f0-9]{24}$/i.test(rideId)) return null;

  const isChat = type === 'chat_message';
  if (role === 'driver') return `/driver?${isChat ? 'chat' : 'ride'}=${rideId}`;
  return `/offers/${rideId}${isChat ? '?chat=1' : ''}`;
}
