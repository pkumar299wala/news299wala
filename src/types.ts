export type UserRole = 'public' | 'reporter' | 'admin';

export type PageView =
  | 'home'
  | 'live'
  | 'reporters'
  | 'prachar'
  | 'epaper'
  | 'podcast'
  | 'contact'
  | 'reporter_portal'
  | 'admin_panel';

export type VideoPlatform = 'youtube' | 'facebook' | 'instagram' | 'x' | 'none';

export type AdPosition =
  | 'top_banner'
  | 'in_feed'
  | 'sidebar'
  | 'pre_roll'
  | 'sponsored_news';

export type AdCtaType = 'call' | 'whatsapp' | 'website';

export type StateLangCode = 'hi' | 'pa' | 'bn' | 'mr' | 'gu' | 'or' | 'en';

export interface StateConfig {
  id: string;
  englishName: string;
  nativeName: string;
  languages: string[];
  defaultLanguage: string;
  langCode: StateLangCode;
  bgColor: string;
  textColor: string;
  accentStripe: string;
  districts: Record<string, string[]>;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  role: UserRole;
  reporterId?: string;
  claimTicket?: string;
  preferredState?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicReporter {
  reporterId: string;
  name: string;
  state: string;
  district: string;
  gaon: string;
  language: string;
  photoUrl?: string;
  isStateHead: boolean;
  status: 'active' | 'blocked';
  uid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReporterPrivate extends PublicReporter {
  mobile: string;
  whatsapp: string;
  passcode: string;
  idProofType?: string;
  idProofNumber?: string;
}

export interface NewsArticle {
  newsId: string;
  heading: string;
  script: string;
  category: string;
  state: string;
  district: string;
  gaon: string;
  language: string;
  videoUrl?: string;
  videoPlatform: VideoPlatform;
  photoUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  isBreaking: boolean;
  isSuperfast: boolean;
  reporterId: string;
  reporterName: string;
  authorUid: string;
  likesCount: number;
  viewsCount: number;
  pollQuestion?: string;
  pollYesCount: number;
  pollNoCount: number;
  rejectionReason?: string;
  expiresAt?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isStarterSeed?: boolean;
}

export interface NewsComment {
  commentId: string;
  newsId: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export interface Advertisement {
  adId: string;
  businessName: string;
  title: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video';
  ctaType: AdCtaType;
  ctaPhone?: string;
  ctaLink?: string;
  state: string;
  position: AdPosition;
  status: 'active' | 'paused' | 'expired';
  viewsCount: number;
  clicksCount: number;
  startsAt: number;
  expiresAt: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isStarterSeed?: boolean;
}

export interface AdBilling {
  adId: string;
  businessName: string;
  mobile: string;
  whatsapp?: string;
  durationDays: number;
  amount: number;
  paymentStatus: 'paid' | 'pending';
  paymentMethod: 'UPI' | 'Cash';
  expiryAlertSent: boolean;
  startsAt: number;
  expiresAt: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShowItem {
  showId: string;
  title: string;
  subtitle?: string;
  videoUrl: string;
  state: string;
  scheduleLabel?: string;
  isLive: boolean;
  updatedAt?: unknown;
}

export interface ChannelConfig {
  configId: string;
  liveYoutubeUrl: string;
  liveTitle: string;
  isLive: boolean;
  updatedAt?: unknown;
}
