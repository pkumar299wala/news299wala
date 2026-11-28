import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  IndianRupee,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Printer,
  Shield,
  Trash2,
  Tv,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AdBilling,
  AdCtaType,
  AdPosition,
  Advertisement,
  ChannelConfig,
  NewsArticle,
  ReporterPrivate,
  ShowItem,
} from '../types';
import {
  CHANNEL_CONTACT,
  INITIAL_CHANNEL_CONFIG,
  STARTER_ADS,
  STARTER_NEWS,
  STARTER_REPORTERS,
  STARTER_SHOWS,
  STATES_LIST,
  getStateConfig,
} from '../data/statesAndTranslations';
import { isWhitelistedAdminUid } from '../config/adminConfig';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInAdminWithEmail,
} from '../firebase';
import { BrandLogo } from './BrandLogo';

interface AdminPanelProps {
  currentUser: User | null;
  onSignOut: () => Promise<void>;
}

type AdminTab = 'pending' | 'reporters' | 'ads' | 'live_shows' | 'hisab';

const AD_PLANS = [
  { label: '7 Din - ₹500', days: 7, amount: 500 },
  { label: '15 Din - ₹900', days: 15, amount: 900 },
  { label: '30 Din - ₹1500', days: 30, amount: 1500 },
  { label: 'Custom Din', days: 0, amount: 0 },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  onSignOut,
}) => {
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [adminCheckState, setAdminCheckState] = useState<
    'idle' | 'checking' | 'authorized' | 'unauthorized'
  >('idle');
  const [verifiedAdminUid, setVerifiedAdminUid] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('pending');

  // Data streams
  const [allNews, setAllNews] = useState<NewsArticle[]>([]);
  const [reporters, setReporters] = useState<ReporterPrivate[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [billings, setBillings] = useState<AdBilling[]>([]);
  const [shows, setShows] = useState<ShowItem[]>(STARTER_SHOWS);
  const [channelCfg, setChannelCfg] = useState<ChannelConfig>(INITIAL_CHANNEL_CONFIG);

  // News moderation state
  const [pendingStateFilter, setPendingStateFilter] = useState('All');
  const [newsStatusFilter, setNewsStatusFilter] = useState<
    'pending' | 'approved' | 'rejected' | 'all'
  >('pending');
  const [editingNews, setEditingNews] = useState<NewsArticle | null>(null);
  const [editHeading, setEditHeading] = useState('');
  const [editScript, setEditScript] = useState('');
  const [editBreaking, setEditBreaking] = useState(false);
  const [editSuperfast, setEditSuperfast] = useState(false);

  // Reporter creation state
  const [showAddReporter, setShowAddReporter] = useState(false);
  const [repName, setRepName] = useState('');
  const [repMobile, setRepMobile] = useState('');
  const [repWhatsapp, setRepWhatsapp] = useState('');
  const [repState, setRepState] = useState('Uttar Pradesh');
  const [repDistrict, setRepDistrict] = useState('Gazipur');
  const [repGaon, setRepGaon] = useState('Saidpur');
  const [repLang, setRepLang] = useState('Hindi');
  const [repPhoto, setRepPhoto] = useState('');
  const [repIdType, setRepIdType] = useState('Aadhaar Card');
  const [repIdNum, setRepIdNum] = useState('');
  const [repStateHead, setRepStateHead] = useState(false);
  const [repError, setRepError] = useState('');
  const [createdReporterPreview, setCreatedReporterPreview] = useState<ReporterPrivate | null>(
    null
  );

  // Ad creation / editing state
  const [showAdForm, setShowAdForm] = useState(false);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adBusinessName, setAdBusinessName] = useState('');
  const [adMobile, setAdMobile] = useState('');
  const [adMediaUrl, setAdMediaUrl] = useState('');
  const [adMediaType, setAdMediaType] = useState<'image' | 'video'>('image');
  const [adTitle, setAdTitle] = useState('');
  const [adCtaType, setAdCtaType] = useState<AdCtaType>('call');
  const [adCtaLink, setAdCtaLink] = useState('');
  const [adTargetState, setAdTargetState] = useState('Uttar Pradesh');
  const [adPosition, setAdPosition] = useState<AdPosition>('top_banner');
  const [adPlanIdx, setAdPlanIdx] = useState(0);
  const [adCustomDays, setAdCustomDays] = useState(10);
  const [adCustomAmount, setAdCustomAmount] = useState(700);
  const [adPaymentStatus, setAdPaymentStatus] = useState<'paid' | 'pending'>('paid');
  const [adPaymentMethod, setAdPaymentMethod] = useState<'UPI' | 'Cash'>('UPI');
  const [adMessage, setAdMessage] = useState('');

  // Live TV form state
  const [liveUrlInput, setLiveUrlInput] = useState(INITIAL_CHANNEL_CONFIG.liveYoutubeUrl);
  const [liveTitleInput, setLiveTitleInput] = useState(INITIAL_CHANNEL_CONFIG.liveTitle);
  const [liveOnInput, setLiveOnInput] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const verifyAdminUid = useCallback(async (uid: string | null | undefined): Promise<boolean> => {
    if (!uid) return false;
    if (isWhitelistedAdminUid(uid)) return true;
    try {
      const adminDoc = await getDoc(doc(db, 'admins', uid));
      return adminDoc.exists();
    } catch {
      return false;
    }
  }, []);

  const assertAdminUid = useCallback(async (): Promise<boolean> => {
    const liveUser = auth.currentUser;
    if (!liveUser || !verifiedAdminUid || liveUser.uid !== verifiedAdminUid) {
      setAuthError('You are not Admin');
      setVerifiedAdminUid(null);
      setAdminCheckState('unauthorized');
      await onSignOut();
      return false;
    }
    const stillAdmin = await verifyAdminUid(liveUser.uid);
    if (!stillAdmin) {
      setAuthError('You are not Admin');
      setVerifiedAdminUid(null);
      setAdminCheckState('unauthorized');
      await onSignOut();
      return false;
    }
    return true;
  }, [onSignOut, verifiedAdminUid, verifyAdminUid]);

  // Verify UID whitelist whenever Firebase Auth user changes
  useEffect(() => {
    let active = true;
    if (!currentUser) {
      setVerifiedAdminUid(null);
      setAdminCheckState('idle');
      return;
    }

    setAdminCheckState('checking');
    verifyAdminUid(currentUser.uid).then(async (allowed) => {
      if (!active) return;
      if (allowed) {
        setVerifiedAdminUid(currentUser.uid);
        setAdminCheckState('authorized');
        setAuthError('');
      } else {
        setVerifiedAdminUid(null);
        setAdminCheckState('unauthorized');
        setAuthError('You are not Admin');
        await onSignOut();
      }
    });

    return () => {
      active = false;
    };
  }, [currentUser, onSignOut, verifyAdminUid]);

  useEffect(() => {
    if (!currentUser || adminCheckState !== 'authorized' || !verifiedAdminUid) return;

    const unsubNews = onSnapshot(
      query(collection(db, 'news'), orderBy('createdAt', 'desc')),
      (snap) => setAllNews(snap.docs.map((d) => d.data() as NewsArticle)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'news')
    );

    const unsubReps = onSnapshot(
      query(collection(db, 'reporters_private'), orderBy('createdAt', 'desc')),
      (snap) => setReporters(snap.docs.map((d) => d.data() as ReporterPrivate)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reporters_private')
    );

    const unsubAds = onSnapshot(
      query(collection(db, 'ads'), orderBy('createdAt', 'desc')),
      (snap) => setAds(snap.docs.map((d) => d.data() as Advertisement)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'ads')
    );

    const unsubBill = onSnapshot(
      query(collection(db, 'ads_billing'), orderBy('createdAt', 'desc')),
      (snap) => setBillings(snap.docs.map((d) => d.data() as AdBilling)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'ads_billing')
    );

    const unsubShows = onSnapshot(
      collection(db, 'shows'),
      (snap) => {
        if (!snap.empty) {
          setShows(snap.docs.map((d) => d.data() as ShowItem));
        }
      },
      (err) => console.warn('Shows read:', err)
    );

    const unsubChannel = onSnapshot(
      doc(db, 'channel_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          const cfg = snap.data() as ChannelConfig;
          setChannelCfg(cfg);
          setLiveUrlInput(cfg.liveYoutubeUrl);
          setLiveTitleInput(cfg.liveTitle);
          setLiveOnInput(cfg.isLive);
        }
      },
      (err) => console.warn('Channel config read:', err)
    );

    return () => {
      unsubNews();
      unsubReps();
      unsubAds();
      unsubBill();
      unsubShows();
      unsubChannel();
    };
  }, [currentUser, adminCheckState, verifiedAdminUid]);

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const email = adminEmailInput.trim();
    if (!email || !adminPasswordInput) {
      setAuthError('Email aur Password dono bharein.');
      return;
    }

    setSigningIn(true);
    try {
      const signedInUser = await signInAdminWithEmail(email, adminPasswordInput);
      const allowed = await verifyAdminUid(signedInUser.uid);
      if (!allowed) {
        setAuthError('You are not Admin');
        setVerifiedAdminUid(null);
        setAdminCheckState('unauthorized');
        await onSignOut();
        return;
      }
      setAdminPasswordInput('');
      setVerifiedAdminUid(signedInUser.uid);
      setAdminCheckState('authorized');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('Galat Email ya Password.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Firebase Console me Email/Password Sign-in method enable karein.'
        );
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Bahut zyada koshish ki gayi. Thodi der baad try karein.');
      } else {
        setAuthError('Firebase Auth login fail hua. Kripya dubara koshish karein.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleAdminLogout = async () => {
    setVerifiedAdminUid(null);
    setAdminCheckState('idle');
    setAuthError('');
    setAdminPasswordInput('');
    await onSignOut();
  };

  // Seed Starter Data to Firestore in 1 click
  const handleSeedStarterToFirestore = async () => {
    if (!(await assertAdminUid())) return;
    setSeeding(true);
    try {
      await setDoc(doc(db, 'channel_config', 'main'), {
        ...INITIAL_CHANNEL_CONFIG,
        updatedAt: serverTimestamp(),
      });

      for (const sh of STARTER_SHOWS) {
        await setDoc(doc(db, 'shows', sh.showId), {
          ...sh,
          updatedAt: serverTimestamp(),
        });
      }

      for (const rep of STARTER_REPORTERS) {
        await setDoc(doc(db, 'public_reporters', rep.reporterId), {
          ...rep,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const n of STARTER_NEWS) {
        const clean: Record<string, unknown> = {
          newsId: n.newsId,
          heading: n.heading,
          script: n.script,
          category: n.category,
          state: n.state,
          district: n.district,
          gaon: n.gaon,
          language: n.language,
          videoUrl: n.videoUrl || '',
          videoPlatform: n.videoPlatform,
          photoUrl: n.photoUrl || '',
          status: 'approved',
          isBreaking: n.isBreaking,
          isSuperfast: n.isSuperfast,
          reporterId: n.reporterId,
          reporterName: n.reporterName,
          authorUid: currentUser?.uid || 'admin',
          likesCount: n.likesCount,
          viewsCount: n.viewsCount,
          pollQuestion: n.pollQuestion || '',
          pollYesCount: n.pollYesCount,
          pollNoCount: n.pollNoCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'news', n.newsId), clean);
      }

      for (const ad of STARTER_ADS) {
        await setDoc(doc(db, 'ads', ad.adId), {
          adId: ad.adId,
          businessName: ad.businessName,
          title: ad.title,
          mediaUrl: ad.mediaUrl || '',
          mediaType: ad.mediaType,
          ctaType: ad.ctaType,
          ctaPhone: ad.ctaPhone || CHANNEL_CONTACT.mobile,
          ctaLink: ad.ctaLink || '',
          state: ad.state,
          position: ad.position,
          status: 'active',
          viewsCount: ad.viewsCount,
          clicksCount: ad.clicksCount,
          startsAt: ad.startsAt,
          expiresAt: ad.expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'ads_billing', ad.adId), {
          adId: ad.adId,
          businessName: ad.businessName,
          mobile: ad.ctaPhone || CHANNEL_CONTACT.mobile,
          whatsapp: ad.ctaPhone || CHANNEL_CONTACT.mobile,
          durationDays: 30,
          amount: 1500,
          paymentStatus: 'paid',
          paymentMethod: 'UPI',
          expiryAlertSent: false,
          startsAt: ad.startsAt,
          expiresAt: ad.expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setAdMessage('Starter News, Shows, Reporters & Ads Firestore mein save ho gaye!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed');
    } finally {
      setSeeding(false);
    }
  };

  // News Approval & Delete handlers (Admin UID verified before every action)
  const handleApproveNews = async (article: NewsArticle, makeBreaking = false) => {
    if (!(await assertAdminUid())) return;
    try {
      await updateDoc(doc(db, 'news', article.newsId), {
        status: 'approved',
        isBreaking: makeBreaking || article.isBreaking,
        isSuperfast: true,
        updatedAt: serverTimestamp(),
      });
      setAdMessage(`Khabar "${article.heading}" Approve aur Publish ho gayi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `news/${article.newsId}`);
    }
  };

  const handleSaveEditAndApprove = async () => {
    if (!editingNews) return;
    if (!(await assertAdminUid())) return;
    try {
      await updateDoc(doc(db, 'news', editingNews.newsId), {
        heading: editHeading.trim(),
        script: editScript.trim(),
        isBreaking: editBreaking,
        isSuperfast: editSuperfast,
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      setAdMessage('Khabar Edit karke Publish kar di gayi!');
      setEditingNews(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `news/${editingNews.newsId}`);
    }
  };

  const handleRejectNews = async (article: NewsArticle) => {
    if (!(await assertAdminUid())) return;
    try {
      await updateDoc(doc(db, 'news', article.newsId), {
        status: 'rejected',
        rejectionReason: 'Editorial guidelines ke anuroop nahi hai.',
        updatedAt: serverTimestamp(),
      });
      setAdMessage('Khabar Reject kar di gayi.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `news/${article.newsId}`);
    }
  };

  const handleDeleteNews = async (article: NewsArticle) => {
    if (!(await assertAdminUid())) return;
    try {
      await deleteDoc(doc(db, 'news', article.newsId));
      setAdMessage(`Khabar "${article.heading}" hamesha ke liye Delete ho gayi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `news/${article.newsId}`);
    }
  };

  // Reporter handlers
  const handleCreateReporter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await assertAdminUid())) return;
    setRepError('');
    const cleanMobile = repMobile.replace(/\D/g, '');
    const cleanWa = (repWhatsapp || repMobile).replace(/\D/g, '');

    if (cleanMobile.length < 10) {
      setRepError('10 digit ka valid Mobile number dalein.');
      return;
    }

    // Duplicate mobile guard
    const duplicate = reporters.find((r) => r.mobile === cleanMobile);
    if (duplicate) {
      setRepError(`Yeh Mobile number pehle se ${duplicate.reporterId} (${duplicate.name}) me registered hai!`);
      return;
    }

    const prefix = repDistrict.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
    const seq = String(reporters.length + 1).padStart(3, '0');
    const newId = `NW-${prefix}-${seq}`;
    const passcode = `299${cleanMobile.slice(-4)}`;
    const claimKey = `${newId}_${passcode}`;

    const repPayload: ReporterPrivate = {
      reporterId: newId,
      name: repName.trim(),
      mobile: cleanMobile,
      whatsapp: cleanWa,
      passcode,
      idProofType: repIdType,
      idProofNumber: repIdNum.trim(),
      state: repState,
      district: repDistrict,
      gaon: repGaon.trim(),
      language: repLang,
      photoUrl: repPhoto.trim(),
      isStateHead: repStateHead,
      status: 'active',
    };

    try {
      await setDoc(doc(db, 'public_reporters', newId), {
        reporterId: newId,
        name: repPayload.name,
        state: repPayload.state,
        district: repPayload.district,
        gaon: repPayload.gaon,
        language: repPayload.language,
        photoUrl: repPayload.photoUrl || '',
        isStateHead: repPayload.isStateHead,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'reporters_private', newId), {
        ...repPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'reporter_claims', claimKey), {
        reporterId: newId,
        status: 'active',
        createdAt: serverTimestamp(),
      });

      setCreatedReporterPreview(repPayload);
      setShowAddReporter(false);
      setRepName('');
      setRepMobile('');
      setRepWhatsapp('');
      setRepIdNum('');
      setRepPhoto('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reporters_private/${newId}`);
    }
  };

  const handleToggleReporterStatus = async (rep: ReporterPrivate) => {
    if (!(await assertAdminUid())) return;
    const nextStatus = rep.status === 'active' ? 'blocked' : 'active';
    const claimKey = `${rep.reporterId}_${rep.passcode}`;
    try {
      await updateDoc(doc(db, 'public_reporters', rep.reporterId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'reporters_private', rep.reporterId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'reporter_claims', claimKey), {
        status: nextStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `public_reporters/${rep.reporterId}`);
    }
  };

  const handleToggleStateHead = async (rep: ReporterPrivate) => {
    if (!(await assertAdminUid())) return;
    try {
      await updateDoc(doc(db, 'public_reporters', rep.reporterId), {
        isStateHead: !rep.isStateHead,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'reporters_private', rep.reporterId), {
        isStateHead: !rep.isStateHead,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `public_reporters/${rep.reporterId}`);
    }
  };

  const handleDeleteReporter = async (rep: ReporterPrivate) => {
    if (!(await assertAdminUid())) return;
    try {
      await deleteDoc(doc(db, 'public_reporters', rep.reporterId));
      await deleteDoc(doc(db, 'reporters_private', rep.reporterId));
      await deleteDoc(doc(db, 'reporter_claims', `${rep.reporterId}_${rep.passcode}`));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `public_reporters/${rep.reporterId}`);
    }
  };

  // Ad Upload & Submit Handlers
  const handleAdMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      setAdMediaType('video');
      const url = URL.createObjectURL(file);
      setAdMediaUrl(url);
      return;
    }
    setAdMediaType('image');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 320 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.65);
        setAdMediaUrl(data.slice(0, 1950));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePublishAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await assertAdminUid())) return;
    const selectedPlan = AD_PLANS[adPlanIdx];
    const days = selectedPlan.days > 0 ? selectedPlan.days : adCustomDays;
    const amount = selectedPlan.days > 0 ? selectedPlan.amount : adCustomAmount;
    const cleanPhone = adMobile.replace(/\D/g, '') || CHANNEL_CONTACT.mobile;
    const now = Date.now();
    const expiresAt = now + days * 24 * 60 * 60 * 1000;
    const adId = editingAdId || `ad-${now}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const adPayload = {
        adId,
        businessName: adBusinessName.trim(),
        title: adTitle.trim(),
        mediaUrl: adMediaUrl.trim().slice(0, 2000),
        mediaType: adMediaType,
        ctaType: adCtaType,
        ctaPhone: cleanPhone,
        ctaLink: adCtaLink.trim(),
        state: adTargetState,
        position: adPosition,
        status: 'active',
        viewsCount: 0,
        clicksCount: 0,
        startsAt: now,
        expiresAt,
        updatedAt: serverTimestamp(),
      };

      if (editingAdId) {
        await updateDoc(doc(db, 'ads', adId), {
          businessName: adPayload.businessName,
          title: adPayload.title,
          mediaUrl: adPayload.mediaUrl,
          mediaType: adPayload.mediaType,
          ctaType: adPayload.ctaType,
          ctaPhone: adPayload.ctaPhone,
          ctaLink: adPayload.ctaLink,
          state: adPayload.state,
          position: adPayload.position,
          expiresAt: adPayload.expiresAt,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'ads_billing', adId), {
          businessName: adPayload.businessName,
          mobile: cleanPhone,
          durationDays: days,
          amount,
          paymentStatus: adPaymentStatus,
          paymentMethod: adPaymentMethod,
          expiresAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'ads', adId), {
          ...adPayload,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'ads_billing', adId), {
          adId,
          businessName: adPayload.businessName,
          mobile: cleanPhone,
          whatsapp: cleanPhone,
          durationDays: days,
          amount,
          paymentStatus: adPaymentStatus,
          paymentMethod: adPaymentMethod,
          expiryAlertSent: false,
          startsAt: now,
          expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setShowAdForm(false);
      setEditingAdId(null);
      setAdBusinessName('');
      setAdMobile('');
      setAdTitle('');
      setAdMediaUrl('');
      setAdCtaLink('');
      setAdMessage(`Prachar "${adPayload.businessName}" ab website par LIVE hai!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `ads/${adId}`);
    }
  };

  const handleToggleAdStatus = async (ad: Advertisement) => {
    if (!(await assertAdminUid())) return;
    const nextStatus = ad.status === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'ads', ad.adId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ads/${ad.adId}`);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    if (!(await assertAdminUid())) return;
    try {
      await deleteDoc(doc(db, 'ads', adId));
      await deleteDoc(doc(db, 'ads_billing', adId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `ads/${adId}`);
    }
  };

  const handleEditAdClick = (ad: Advertisement) => {
    setEditingAdId(ad.adId);
    setAdBusinessName(ad.businessName);
    setAdMobile(ad.ctaPhone || CHANNEL_CONTACT.mobile);
    setAdMediaUrl(ad.mediaUrl || '');
    setAdMediaType(ad.mediaType);
    setAdTitle(ad.title);
    setAdCtaType(ad.ctaType);
    setAdCtaLink(ad.ctaLink || '');
    setAdTargetState(ad.state);
    setAdPosition(ad.position);
    setShowAdForm(true);
  };

  const handleMarkPaid = async (bill: AdBilling) => {
    if (!(await assertAdminUid())) return;
    try {
      await updateDoc(doc(db, 'ads_billing', bill.adId), {
        paymentStatus: 'paid',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ads_billing/${bill.adId}`);
    }
  };

  const handleSaveLiveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await assertAdminUid())) return;
    try {
      await setDoc(doc(db, 'channel_config', 'main'), {
        configId: 'main',
        liveYoutubeUrl: liveUrlInput.trim(),
        liveTitle: liveTitleInput.trim(),
        isLive: liveOnInput,
        updatedAt: serverTimestamp(),
      });
      setAdMessage('Live TV settings update ho gayi hain!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'channel_config/main');
    }
  };

  // Firebase Auth Email+Password + Admin UID Whitelist Gate
  if (currentUser && adminCheckState === 'checking') {
    return (
      <section className="max-w-lg mx-auto py-12 px-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-4">
          <div className="inline-flex justify-center">
            <BrandLogo size="md" />
          </div>
          <div className="text-sm font-bold text-neutral-800">
            Admin UID verify ho raha hai...
          </div>
        </div>
      </section>
    );
  }

  if (!currentUser || adminCheckState !== 'authorized' || !verifiedAdminUid) {
    return (
      <section className="max-w-lg mx-auto py-8 px-4">
        <form
          onSubmit={handleAdminEmailLogin}
          className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="text-center space-y-2">
            <div className="inline-flex justify-center">
              <BrandLogo size="md" />
            </div>
            <div className="inline-flex items-center gap-1.5 text-red-600 font-bold text-xs uppercase">
              <Lock className="w-3.5 h-3.5" />
              Firebase Auth · Admin UID Protected
            </div>
            <h1 className="text-2xl font-bold text-neutral-950">
              Admin Login ({CHANNEL_CONTACT.owner})
            </h1>
            <p className="text-xs text-neutral-600">
              Sirf whitelisted Admin UID wale Firebase Email + Password account se login karein.
            </p>
          </div>

          {authError && (
            <div className="bg-red-50 border border-red-300 text-red-700 rounded-xl px-4 py-3 text-sm font-bold text-center">
              {authError}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-bold text-neutral-800 mb-1"
            >
              Admin Email *
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={adminEmailInput}
              onChange={(e) => setAdminEmailInput(e.target.value)}
              placeholder="admin@example.com"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold text-neutral-800 mb-1"
            >
              Firebase Password *
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={adminPasswordInput}
              onChange={(e) => setAdminPasswordInput(e.target.value)}
              placeholder="Enter Firebase password"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <button
            type="submit"
            disabled={signingIn}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-sm"
          >
            {signingIn ? 'Login ho raha hai...' : 'Admin Panel Kholo'}
          </button>
        </form>
      </section>
    );
  }

  const pendingCount = allNews.filter((n) => n.status === 'pending').length;
  const filteredModerationNews = allNews.filter((n) => {
    const matchesState =
      pendingStateFilter === 'All' || n.state === pendingStateFilter;
    const matchesStatus =
      newsStatusFilter === 'all' || n.status === newsStatusFilter;
    return matchesState && matchesStatus;
  });

  // Financial Metrics
  const nowMs = Date.now();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const paidBillings = billings.filter((b) => b.paymentStatus === 'paid');
  const pendingBillings = billings.filter((b) => b.paymentStatus === 'pending');
  const todayRevenue = paidBillings
    .filter((b) => b.startsAt >= todayStart.getTime())
    .reduce((acc, b) => acc + b.amount, 0);
  const monthRevenue = paidBillings
    .filter((b) => b.startsAt >= monthStart.getTime())
    .reduce((acc, b) => acc + b.amount, 0);
  const totalPendingDues = pendingBillings.reduce((acc, b) => acc + b.amount, 0);
  const totalAdViews = ads.reduce((acc, a) => acc + (a.viewsCount || 0), 0);
  const totalAdClicks = ads.reduce((acc, a) => acc + (a.clicksCount || 0), 0);

  return (
    <section className="max-w-7xl mx-auto py-6 px-4 space-y-6">
      {/* Header with Admin UID status & Logout Button */}
      <div className="bg-neutral-950 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <div className="text-xs font-bold text-red-400 uppercase flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            News299wala Master Control · {CHANNEL_CONTACT.owner}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold">
            Admin Dashboard ({CHANNEL_CONTACT.mobile})
          </h1>
          <div className="text-[11px] text-neutral-400 mt-0.5">
            {currentUser.email} · UID: {verifiedAdminUid}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSeedStarterToFirestore}
            disabled={seeding}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
          >
            {seeding ? 'Saving...' : 'Sync Starter News & Ads to Firestore'}
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4 text-red-400" />
            Logout
          </button>
        </div>
      </div>

      {adMessage && (
        <div className="bg-yellow-50 border border-yellow-300 text-neutral-950 rounded-xl p-3.5 text-sm font-semibold flex items-center justify-between no-print">
          <span>{adMessage}</span>
          <button type="button" onClick={() => setAdMessage('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* EXACTLY 5 BIG TABS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`min-h-[52px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border ${
            activeTab === 'pending'
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-white text-neutral-900 border-neutral-300 hover:border-red-600'
          }`}
        >
          <Check className="w-4 h-4" />
          Pending Approve ({pendingCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reporters')}
          className={`min-h-[52px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border ${
            activeTab === 'reporters'
              ? 'bg-neutral-950 text-white border-neutral-950'
              : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          Reporter Jodo ({reporters.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ads')}
          className={`min-h-[52px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border ${
            activeTab === 'ads'
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-yellow-100 text-neutral-950 border-yellow-300 hover:border-red-600'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Prachar / Ad Lagao
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('live_shows')}
          className={`min-h-[52px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border ${
            activeTab === 'live_shows'
              ? 'bg-neutral-950 text-white border-neutral-950'
              : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950'
          }`}
        >
          <Tv className="w-4 h-4" />
          Live / Shows
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('hisab')}
          className={`min-h-[52px] px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border col-span-2 sm:col-span-1 ${
            activeTab === 'hisab'
              ? 'bg-neutral-950 text-white border-neutral-950'
              : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950'
          }`}
        >
          <IndianRupee className="w-4 h-4" />
          Paisa Hisab
        </button>
      </div>

      {/* TAB 1: PENDING APPROVE / PUBLISH / DELETE */}
      {activeTab === 'pending' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'approved', label: 'Published / Approved' },
                { id: 'rejected', label: 'Rejected' },
                { id: 'all', label: `All News (${allNews.length})` },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setNewsStatusFilter(st.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold border ${
                  newsStatusFilter === st.id
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-neutral-800 border-neutral-300'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setPendingStateFilter('All')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap ${
                pendingStateFilter === 'All'
                  ? 'bg-neutral-950 text-white'
                  : 'bg-neutral-100 text-neutral-800'
              }`}
            >
              Sabhi States
            </button>
            {STATES_LIST.filter((s) => s.id !== 'All India').map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setPendingStateFilter(s.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap ${
                  pendingStateFilter === s.id
                    ? 'bg-red-600 text-white'
                    : 'bg-neutral-100 text-neutral-800'
                }`}
              >
                {s.nativeName}
              </button>
            ))}
          </div>

          {filteredModerationNews.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-sm text-neutral-600">
              Is filter mein abhi koi khabar nahi hai.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredModerationNews.map((item) => (
                <div
                  key={item.newsId}
                  className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
                    <div>
                      <strong className="text-neutral-950">{item.reporterName}</strong> (
                      {item.reporterId}) · {item.gaon}, {item.district},{' '}
                      <strong className="text-red-600">{item.state}</strong> ·{' '}
                      {item.language}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded font-bold uppercase ${
                        item.status === 'approved'
                          ? 'bg-neutral-950 text-white'
                          : item.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-yellow-100 text-neutral-900'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-neutral-950">{item.heading}</h3>
                  <p className="text-sm text-neutral-700 whitespace-pre-line">
                    {item.script}
                  </p>

                  {item.videoUrl && (
                    <div className="text-xs text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-lg p-3">
                      Video Link ({item.videoPlatform}):{' '}
                      <a
                        href={item.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-600 underline break-all"
                      >
                        {item.videoUrl}
                      </a>
                    </div>
                  )}

                  {/* SECURE ADMIN ACTION BUTTONS */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleApproveNews(item)}
                        className="min-h-[48px] px-4 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4 text-green-400" />
                        APPROVE & PUBLISH
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingNews(item);
                        setEditHeading(item.heading);
                        setEditScript(item.script);
                        setEditBreaking(item.isBreaking);
                        setEditSuperfast(true);
                      }}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl bg-yellow-100 hover:bg-yellow-200 text-neutral-950 border border-yellow-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                    >
                      <Edit3 className="w-4 h-4" />
                      EDIT & PUBLISH
                    </button>

                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleRejectNews(item)}
                        className="min-h-[48px] px-4 py-2.5 rounded-xl border border-red-600 text-red-600 hover:bg-red-50 font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                      >
                        <X className="w-4 h-4" />
                        REJECT
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteNews(item)}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      DELETE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Edit Modal */}
          {editingNews && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <h3 className="text-lg font-bold">Edit Karke Approve Karein</h3>
                <input
                  type="text"
                  value={editHeading}
                  onChange={(e) => setEditHeading(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm font-semibold"
                />
                <textarea
                  rows={6}
                  value={editScript}
                  onChange={(e) => setEditScript(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <div className="flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={editBreaking}
                      onChange={(e) => setEditBreaking(e.target.checked)}
                    />
                    Breaking News Ticker me dikhayein
                  </label>
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={editSuperfast}
                      onChange={(e) => setEditSuperfast(e.target.checked)}
                    />
                    Superfast 299 me dikhayein
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNews(null)}
                    className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditAndApprove}
                    className="px-5 py-2.5 rounded-lg bg-red-600 text-white text-sm font-bold"
                  >
                    Save & Approve Live
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPORTER JODO */}
      {activeTab === 'reporters' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <h2 className="text-lg font-bold text-neutral-950">
              Reporters Management
            </h2>
            <button
              type="button"
              onClick={() => setShowAddReporter((s) => !s)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />+ Naya Reporter Jodo
            </button>
          </div>

          {showAddReporter && (
            <form
              onSubmit={handleCreateReporter}
              className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4 no-print"
            >
              <h3 className="text-base font-bold">Naya Reporter Form</h3>
              {repError && <p className="text-xs font-bold text-red-600">{repError}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  placeholder="Reporter ka Poora Naam *"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="tel"
                  required
                  value={repMobile}
                  onChange={(e) => setRepMobile(e.target.value)}
                  placeholder="Mobile Number (10 digit) *"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="tel"
                  value={repWhatsapp}
                  onChange={(e) => setRepWhatsapp(e.target.value)}
                  placeholder="WhatsApp Number"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <select
                  value={repState}
                  onChange={(e) => {
                    const st = e.target.value;
                    setRepState(st);
                    const cfg = getStateConfig(st);
                    const firstDist = Object.keys(cfg.districts)[0] || '';
                    setRepDistrict(firstDist);
                    setRepGaon(cfg.districts[firstDist]?.[0] || '');
                    setRepLang(cfg.defaultLanguage);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                >
                  {STATES_LIST.filter((s) => s.id !== 'All India').map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nativeName}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  value={repDistrict}
                  onChange={(e) => setRepDistrict(e.target.value)}
                  placeholder="District *"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={repGaon}
                  onChange={(e) => setRepGaon(e.target.value)}
                  placeholder="Gaon / Block *"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={repLang}
                  onChange={(e) => setRepLang(e.target.value)}
                  placeholder="Language *"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <select
                  value={repIdType}
                  onChange={(e) => setRepIdType(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                >
                  <option value="Aadhaar Card">Aadhaar Card</option>
                  <option value="Voter ID">Voter ID</option>
                  <option value="PAN Card">PAN Card</option>
                </select>
                <input
                  type="text"
                  value={repIdNum}
                  onChange={(e) => setRepIdNum(e.target.value)}
                  placeholder="ID Proof Number"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <input
                  type="text"
                  value={repPhoto}
                  onChange={(e) => setRepPhoto(e.target.value)}
                  placeholder="Photo URL (Optional)"
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={repStateHead}
                  onChange={(e) => setRepStateHead(e.target.checked)}
                />
                State Head Banayein
              </label>

              <button
                type="submit"
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-sm"
              >
                Reporter Banao (ID + Password + ID Card Auto Banega)
              </button>
            </form>
          )}

          {createdReporterPreview && (
            <div className="bg-yellow-50 border border-yellow-300 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <div>
                  <h3 className="text-base font-bold text-neutral-950">
                    Reporter Taiyar Hai! ID: {createdReporterPreview.reporterId} ·
                    Password: {createdReporterPreview.passcode}
                  </h3>
                  <p className="text-xs text-neutral-700">
                    WhatsApp par welcome message bhejein ya ID card PDF download karein.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/${createdReporterPreview.whatsapp.length === 10 ? `91${createdReporterPreview.whatsapp}` : createdReporterPreview.whatsapp}?text=${encodeURIComponent(
                      `Badhai ho ${createdReporterPreview.name}! Aap News299wala ke Reporter ban gaye hain.\nReporter ID: ${createdReporterPreview.reporterId}\nPassword: ${createdReporterPreview.passcode}\nState: ${createdReporterPreview.state}\nPortal par login karke khabar bhejein. - P. Kumar (${CHANNEL_CONTACT.mobile})`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Welcome Bhejo
                  </a>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-lg bg-neutral-950 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    Print / PDF ID Card
                  </button>
                </div>
              </div>

              <div className="max-w-sm bg-white border-2 border-neutral-950 rounded-xl p-4 flex items-center justify-between gap-3 print-only-card">
                <div className="space-y-1 text-xs">
                  <BrandLogo size="sm" />
                  <div className="font-bold text-sm pt-1">
                    {createdReporterPreview.name}
                  </div>
                  <div>ID: {createdReporterPreview.reporterId}</div>
                  <div>
                    {createdReporterPreview.gaon}, {createdReporterPreview.district}
                  </div>
                  <div>Helpline: {CHANNEL_CONTACT.mobile}</div>
                </div>
                <QRCodeSVG
                  value={`https://news.299wala.com/verify/${createdReporterPreview.reporterId}`}
                  size={64}
                />
              </div>
            </div>
          )}

          {/* Reporters Table / Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 no-print">
            {reporters.map((rep) => (
              <div
                key={rep.reporterId}
                className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-red-600">
                      {rep.reporterId} · {rep.isStateHead ? 'State Head' : 'Reporter'}
                    </div>
                    <h4 className="text-base font-bold text-neutral-950">{rep.name}</h4>
                    <p className="text-xs text-neutral-600">
                      {rep.gaon}, {rep.district}, {rep.state} · Mobile: {rep.mobile} · Pass:{' '}
                      <span className="font-mono">{rep.passcode}</span>
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold ${
                      rep.status === 'active'
                        ? 'bg-neutral-950 text-white'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {rep.status.toUpperCase()}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => setCreatedReporterPreview(rep)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold"
                  >
                    ID Card
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStateHead(rep)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold"
                  >
                    {rep.isStateHead ? 'Remove State Head' : 'Make State Head'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleReporterStatus(rep)}
                    className="px-3 py-1.5 rounded-lg bg-yellow-100 text-neutral-950 text-xs font-bold"
                  >
                    {rep.status === 'active' ? 'Block' : 'Unblock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReporter(rep)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PRACHAR / AD LAGAO */}
      {activeTab === 'ads' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-neutral-950">
                Prachar / Ad Management (2 Minute Me Ad Lagayein)
              </h2>
              <p className="text-xs text-neutral-600">
                State-wise Ads live karein, Pause/Edit karein, aur Views/Clicks dekhein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingAdId(null);
                setShowAdForm((s) => !s);
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />+ Naya Prachar Jodo
            </button>
          </div>

          {showAdForm && (
            <form
              onSubmit={handlePublishAd}
              className="bg-white border-2 border-neutral-950 rounded-2xl p-5 sm:p-7 space-y-5"
            >
              <h3 className="text-lg font-bold text-neutral-950">
                {editingAdId ? 'Prachar Edit Karein' : 'Naya Prachar / Ad Form'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    1. Dukaandaar / Company ka Naam *
                  </label>
                  <input
                    type="text"
                    required
                    value={adBusinessName}
                    onChange={(e) => setAdBusinessName(e.target.value)}
                    placeholder="Jaise: Shahi Fish, Galaxy Science Academy"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    2. Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={adMobile}
                    onChange={(e) => setAdMobile(e.target.value)}
                    placeholder="9050354081"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    3. Prachar ki Photo ya Video Upload Karo
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={adMediaUrl}
                      onChange={(e) => setAdMediaUrl(e.target.value)}
                      placeholder="Photo/Video URL ya Upload button"
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                    />
                    <label className="min-h-[44px] px-3.5 py-2 rounded-lg bg-neutral-950 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <Upload className="w-4 h-4" /> Upload
                      <input
                        type="file"
                        accept="image/*,video/mp4"
                        onChange={handleAdMediaUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    4. Prachar ka Title / Heading *
                  </label>
                  <input
                    type="text"
                    required
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    placeholder="Jaise: Gazipur me sabse sasta Fish"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    5. Neeche Link / Button *
                  </label>
                  <select
                    value={adCtaType}
                    onChange={(e) => setAdCtaType(e.target.value as AdCtaType)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                  >
                    <option value="call">Call Karo</option>
                    <option value="whatsapp">WhatsApp Karo</option>
                    <option value="website">Website Kholo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    6. Kis State me dikhana hai? *
                  </label>
                  <select
                    value={adTargetState}
                    onChange={(e) => setAdTargetState(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                  >
                    <option value="Sabhi State">Sabhi State</option>
                    <option value="All India">All India</option>
                    {STATES_LIST.filter((s) => s.id !== 'All India').map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.englishName} ({s.nativeName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    7. Kahan dikhana hai? *
                  </label>
                  <select
                    value={adPosition}
                    onChange={(e) => setAdPosition(e.target.value as AdPosition)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                  >
                    <option value="top_banner">a) Top Banner (Sabse upar)</option>
                    <option value="in_feed">b) News ke Beech me (3 Khabar baad)</option>
                    <option value="sidebar">c) Sidebar / Neeche</option>
                    <option value="pre_roll">d) Video se Pehle - Pre-Roll Ad (10s)</option>
                    <option value="sponsored_news">e) Sponsored News (Peela label)</option>
                  </select>
                </div>
              </div>

              {adCtaType === 'website' && (
                <input
                  type="url"
                  value={adCtaLink}
                  onChange={(e) => setAdCtaLink(e.target.value)}
                  placeholder="Website URL (https://...)"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 bg-neutral-50 border border-neutral-200 rounded-xl p-4">
                <div className="space-y-3">
                  <label className="block text-xs font-bold">
                    8. Kitne Din ke liye? *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {AD_PLANS.map((plan, idx) => (
                      <button
                        key={plan.label}
                        type="button"
                        onClick={() => setAdPlanIdx(idx)}
                        className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold border ${
                          adPlanIdx === idx
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-900 border-neutral-300'
                        }`}
                      >
                        {plan.label}
                      </button>
                    ))}
                  </div>
                  {adPlanIdx === 3 && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        value={adCustomDays}
                        onChange={(e) => setAdCustomDays(Number(e.target.value))}
                        placeholder="Din"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-sm"
                      />
                      <input
                        type="number"
                        min={0}
                        value={adCustomAmount}
                        onChange={(e) => setAdCustomAmount(Number(e.target.value))}
                        placeholder="Amount ₹"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-300 text-sm"
                      />
                    </div>
                  )}

                  <label className="block text-xs font-bold pt-2">
                    9. Paisa Mila? *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setAdPaymentStatus('paid')}
                      className={`px-3 py-2 rounded-lg text-xs font-bold border ${
                        adPaymentStatus === 'paid'
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white border-neutral-300'
                      }`}
                    >
                      Paisa Mil Gaya
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdPaymentStatus('pending')}
                      className={`px-3 py-2 rounded-lg text-xs font-bold border ${
                        adPaymentStatus === 'pending'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white border-neutral-300'
                      }`}
                    >
                      Paisa Baki Hai
                    </button>
                    <select
                      value={adPaymentMethod}
                      onChange={(e) => setAdPaymentMethod(e.target.value as 'UPI' | 'Cash')}
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-bold bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </div>
                </div>

                {/* UPI QR Code */}
                <div className="flex items-center gap-4 bg-white border border-neutral-200 rounded-xl p-4">
                  <QRCodeSVG
                    value={`upi://pay?pa=${CHANNEL_CONTACT.upiId}&pn=News299wala&am=${AD_PLANS[adPlanIdx].days > 0 ? AD_PLANS[adPlanIdx].amount : adCustomAmount}&cu=INR`}
                    size={96}
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-neutral-950">UPI Payment QR</div>
                    <div>UPI ID: {CHANNEL_CONTACT.upiId}</div>
                    <div>Mobile: {CHANNEL_CONTACT.mobile}</div>
                    <div className="font-bold text-red-600">
                      Amount: ₹
                      {AD_PLANS[adPlanIdx].days > 0
                        ? AD_PLANS[adPlanIdx].amount
                        : adCustomAmount}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[54px] px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-base"
              >
                PRACHAR LIVE KARO
              </button>
            </form>
          )}

          {/* Active & All Ads List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ads.map((ad) => {
              const daysLeft = Math.ceil((ad.expiresAt - nowMs) / (24 * 60 * 60 * 1000));
              const expiringTomorrow = daysLeft <= 1 && daysLeft >= 0;

              return (
                <div
                  key={ad.adId}
                  className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-yellow-100 text-neutral-900 text-[11px] font-bold">
                        {ad.position} · {ad.state}
                      </span>
                      <h4 className="text-base font-bold text-neutral-950 mt-1">
                        {ad.businessName}
                      </h4>
                      <p className="text-xs text-neutral-700">{ad.title}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold ${
                        ad.status === 'active' && daysLeft > 0
                          ? 'bg-neutral-950 text-white'
                          : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {daysLeft <= 0 ? 'EXPIRED' : ad.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-neutral-600 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> Views: {ad.viewsCount}
                    </span>
                    <span>Clicks: {ad.clicksCount}</span>
                    <span>
                      {daysLeft > 0 ? `${daysLeft} din baki` : 'Auto-Expired'}
                    </span>
                  </div>

                  {expiringTomorrow && (
                    <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        Kal {ad.businessName} ka Ad khatam ho raha hai!
                      </span>
                      <a
                        href={`https://wa.me/${(ad.ctaPhone || CHANNEL_CONTACT.mobile).length === 10 ? `91${ad.ctaPhone || CHANNEL_CONTACT.mobile}` : ad.ctaPhone}?text=${encodeURIComponent(`Namaste ${ad.businessName}, kal aapka News299wala par Prachar khatam ho raha hai. Renew karwayein?`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-red-600 text-white font-bold whitespace-nowrap"
                      >
                        Renew WhatsApp
                      </a>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => handleEditAdClick(ad)}
                      className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAdStatus(ad)}
                      className="px-3 py-1.5 rounded-lg bg-yellow-100 text-neutral-950 text-xs font-bold inline-flex items-center gap-1"
                    >
                      {ad.status === 'active' ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> Rooko
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Phir Chalao
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAd(ad.adId)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hatao
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: LIVE / SHOWS */}
      {activeTab === 'live_shows' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveLiveConfig}
            className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-neutral-950">
              Live TV Stream Control (@news299wala)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  YouTube Live URL / Video URL
                </label>
                <input
                  type="url"
                  required
                  value={liveUrlInput}
                  onChange={(e) => setLiveUrlInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Live Broadcast Title</label>
                <input
                  type="text"
                  required
                  value={liveTitleInput}
                  onChange={(e) => setLiveTitleInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={liveOnInput}
                onChange={(e) => setLiveOnInput(e.target.checked)}
              />
              LIVE Badge ON Rakhein
            </label>
            <button
              type="submit"
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold"
            >
              Live TV Update Karein ({channelCfg.isLive ? 'LIVE ON' : 'OFF'})
            </button>
          </form>

          <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h3 className="text-base font-bold">Channel Shows</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {shows.map((sh) => (
                <div
                  key={sh.showId}
                  className="border border-neutral-200 rounded-xl p-4 space-y-1"
                >
                  <div className="text-xs font-bold text-red-600">
                    {sh.state} · {sh.scheduleLabel}
                  </div>
                  <div className="font-bold text-neutral-950">{sh.title}</div>
                  <p className="text-xs text-neutral-600">{sh.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PAISA HISAB */}
      {activeTab === 'hisab' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="text-xs font-semibold text-neutral-500">
                Aaj Ka Ad Paisa
              </div>
              <div className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">
                ₹{todayRevenue.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="text-xs font-semibold text-neutral-500">
                Is Mahine Ka Paisa
              </div>
              <div className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">
                ₹{monthRevenue.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="text-xs font-semibold text-red-600">
                Baki Udhaar / Pending
              </div>
              <div className="text-2xl font-bold text-red-600 mt-1 tabular-nums">
                ₹{totalPendingDues.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="text-xs font-semibold text-neutral-500">
                Total Ad Views / Clicks
              </div>
              <div className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">
                {totalAdViews} / {totalAdClicks}
              </div>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-200 font-bold text-base">
              Dukaandaar / Company Paisa Hisab
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 text-xs text-neutral-600">
                  <tr>
                    <th className="px-4 py-3">Company / Dukaandaar</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {billings.map((b) => (
                    <tr key={b.adId}>
                      <td className="px-4 py-3 font-bold text-neutral-950">
                        {b.businessName}
                      </td>
                      <td className="px-4 py-3">{b.mobile}</td>
                      <td className="px-4 py-3">{b.durationDays} Din</td>
                      <td className="px-4 py-3 font-bold">₹{b.amount}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            b.paymentStatus === 'paid'
                              ? 'bg-neutral-950 text-white'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {b.paymentStatus === 'paid' ? 'Paisa Mila' : 'Baki Hai'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {b.paymentStatus === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(b)}
                              className="px-2.5 py-1 rounded bg-neutral-950 text-white text-xs font-bold"
                            >
                              Mark Paid
                            </button>
                            <a
                              href={`https://wa.me/${b.mobile.length === 10 ? `91${b.mobile}` : b.mobile}?text=${encodeURIComponent(`Namaste ${b.businessName}, aapka News299wala Prachar bill ₹${b.amount} baki hai. UPI: ${CHANNEL_CONTACT.upiId}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-bold"
                            >
                              WhatsApp Yaad Dilayein
                            </a>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {billings.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                        Abhi koi Ad billing record nahi hai.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
