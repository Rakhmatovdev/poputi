import axiosClient from './axiosClient';

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };
type DriverProfileInput = {
  carBrand?: string;
  carColor?: string;
  carNumber?: string;
  carYear?: number;
  totalSeats?: number;
  licenseImage?: File | Blob | string;
  carImage?: File | Blob | string;
};

const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;
const hasBinary = (value: unknown): value is File | Blob => value instanceof File || value instanceof Blob;

function buildBody(data: DriverProfileInput) {
  if (!hasBinary(data.licenseImage) && !hasBinary(data.carImage)) return data;

  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    formData.append(key, value as string | Blob);
  });
  return formData;
}

export const driverApi = {
  registerDriverProfile: (data: DriverProfileInput & {
    carBrand: string;
    carColor: string;
    carNumber: string;
    totalSeats: number;
  }) => axiosClient.post('/drivers/register-profile', buildBody(data)).then(res => payload<{ driverProfile: any }>(res).driverProfile),

  updateDriverProfile: (data: DriverProfileInput) =>
    axiosClient.put('/drivers/update-profile', buildBody(data)).then(res => payload<{ driverProfile: any }>(res).driverProfile),

  getMyProfile: () => axiosClient.get('/drivers/me').then(res => payload<{ driverProfile: any }>(res).driverProfile),

  toggleOnline: () => axiosClient.patch('/drivers/toggle-online').then(res => payload<{ isOnline: boolean }>(res)),

  updateLocation: (coordinates: [number, number]) =>
    axiosClient.patch('/drivers/location', { coordinates }).then(res => payload<{ currentLocation: any }>(res).currentLocation),

  getDriverHistory: (page = 1, limit = 20) =>
    axiosClient.get(`/drivers/history?page=${page}&limit=${limit}`).then(res => res as any),

  getDriverStats: () =>
    axiosClient.get('/drivers/stats').then(res => payload<{
      stats: {
        todayEarnings: number;
        todayRides: number;
        weekEarnings: number;
        totalEarnings: number;
        totalCompleted: number;
        rating: number;
        dailyChart: Array<{ date: string; earnings: number; rides: number }>;
      };
    }>(res).stats),
};