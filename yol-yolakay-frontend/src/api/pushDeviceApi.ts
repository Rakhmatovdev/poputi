import axiosClient from './axiosClient';

const storageKey = 'yol-android-push-token';

export function getAndroidPushToken() {
  return localStorage.getItem(storageKey);
}

export async function registerAndroidPushToken(token: string) {
  const previousToken = getAndroidPushToken();
  await axiosClient.put('/users/me/push-device', { token, previousToken });
  localStorage.setItem(storageKey, token);
}
