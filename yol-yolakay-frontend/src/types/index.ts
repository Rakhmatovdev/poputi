// ===== USER =====
export interface EmergencyContact {
  name: string;
  phoneNumber: string;
}

export interface User {
  _id: string;
  phoneNumber: string;
  firstName?: string;
  lastName?: string;
  role: 'user' | 'driver' | 'admin' | 'moderator';
  avatar?: string;
  gender?: 'male' | 'female' | null;
  emergencyContacts?: EmergencyContact[];
  autoShareSos?: boolean;
  blockedUsers?: string[];
  isVerified: boolean;
  isActive: boolean;
  isOnline: boolean;
  lastSeen: string;
  preferredLanguage: string;
  themePreference: 'light' | 'dark' | 'system';
  createdAt: string;
}

// ===== DRIVER PROFILE =====
export interface DriverProfile {
  _id: string;
  user: User;
  carBrand: string;
  carColor: string;
  carNumber: string;
  carYear?: number;
  totalSeats: number;
  licenseImage?: string;
  carImage?: string;
  licenseExpiry?: string | null;
  insuranceExpiry?: string | null;
  inspectionExpiry?: string | null;
  rating: number;
  totalRides: number;
  isApproved: boolean;
  currentLocation?: {
    type: string;
    coordinates: [number, number];
  };
}

// ===== LOCATION =====
export interface Location {
  address: string;
  location: {
    type: string;
    coordinates: [number, number]; // [lng, lat]
  };
}

// ===== RIDE =====
export type RideStatus = 'pending' | 'offered' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
export type RideHistoryStatus = Extract<RideStatus, 'completed' | 'cancelled'>;

export interface CashPayment {
  amount: number;
  receivedAt: string;
  receivedBy: string;
}

export interface Ride {
  _id: string;
  passenger: User;
  startPoint: Location;
  endPoint: Location;
  originCity?: string;
  destinationCity?: string;
  proposedPrice: number;
  dropoffType: 'city_center' | 'exact_address';
  passengerCount: number;
  notes?: string;
  amenities?: {
    ac?: boolean;
    luggage?: boolean;
    femaleOnly?: boolean;
    nonSmoking?: boolean;
  };
  status: RideStatus;
  acceptedOffer?: Offer;
  arrivedAt?: string | null;
  driverLocation?: {
    type: string;
    coordinates: [number, number];
  } | null;
  cashPayment?: CashPayment | null;
  cancelledBy?: 'passenger' | 'driver' | 'admin' | null;
  isReviewed?: boolean;
  rideType?: 'passenger' | 'parcel';
  scheduledAt?: string | null;
  parcelDetails?: {
    weightKg?: number | null;
    description?: string | null;
    receiverPhone?: string | null;
  };
  shareToken?: string;
  createdAt: string;
  updatedAt: string;
}

export type RidePreview = Pick<Ride,
  '_id' | 'originCity' | 'destinationCity' | 'proposedPrice' | 'dropoffType' |
  'passengerCount' | 'amenities' | 'status' | 'rideType' | 'scheduledAt' | 'parcelDetails' | 'createdAt' | 'updatedAt'
> & {
  startPoint: Pick<Location, 'address'>;
  endPoint: Pick<Location, 'address'>;
};

// ===== OFFER =====
export type OfferStatus = 'pending' | 'accepted' | 'rejected';

export interface CounterOffer {
  price: number;
  message?: string;
  proposedBy: 'passenger' | 'driver';
  proposedAt: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface Offer {
  _id: string;
  ride: string;
  driver: Pick<User, '_id' | 'firstName' | 'lastName' | 'avatar' | 'isOnline'> & Partial<Pick<User, 'phoneNumber'>>;
  driverProfile?: DriverProfile;
  offeredPrice: number;
  availableSeats: number;
  estimatedMinutes?: number;
  counterOffer?: CounterOffer | null;
  carInfo: {
    brand: string;
    color: string;
    number: string;
    year?: number;
    totalSeats?: number;
    rating?: number;
  };
  message?: string;
  status: OfferStatus;
  createdAt: string;
}

// ===== DRIVER TRIP =====
export type DriverTripStatus = 'scheduled' | 'full' | 'completed' | 'cancelled';

export interface DriverTrip {
  _id: string;
  driver: string | User;
  originCity: string;
  destinationCity: string;
  departureTime: string;
  availableSeats: number;
  pricePerSeat: number;
  exactAddressAvailable: boolean;
  notes?: string;
  amenities?: {
    ac?: boolean;
    luggage?: boolean;
    femaleOnly?: boolean;
    nonSmoking?: boolean;
  };
  status: DriverTripStatus;
  recurrence?: {
    enabled: boolean;
    daysOfWeek: number[];
    seriesId?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

// ===== NOTIFICATION =====
export type NotificationType = 'new_offer' | 'offer_accepted' | 'ride_cancelled' | 'system' | 'chat_message';

export interface Notification {
  _id: string;
  recipient: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, string>;
  isRead: boolean;
  createdAt: string;
}

// ===== MESSAGE =====
export interface Message {
  _id: string;
  ride: string;
  sender: User;
  receiver: User | string | null;
  text: string;
  type?: 'text' | 'image' | 'location';
  imageUrl?: string | null;
  location?: {
    lat: number;
    lng: number;
    label?: string;
  };
  isRead: boolean;
  createdAt: string;
}

// ===== PAGINATION =====
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ===== DASHBOARD STATS =====
export interface DashboardStats {
  totalUsers: number;
  totalDrivers: number;
  totalRides: number;
  activeRides: number;
  completedToday: number;
  onlineDrivers: number;
  ridesPerDay: Array<{ date: string; count: number }>;
  usersPerWeek: Array<{ week: string; count: number }>;
}

// ===== ROLE =====
export interface Role {
  _id: string;
  name: string;
  permissions: string[];
  createdAt: string;
}

// ===== API RESPONSE =====
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message?: string;
}

// ===== COORDINATES =====
export interface Coordinates {
  lat: number;
  lng: number;
}
