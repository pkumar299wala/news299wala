import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Facebook,
  Headphones,
  Home,
  Instagram,
  Megaphone,
  Newspaper,
  PhoneCall,
  PlusCircle,
  Radio,
  Search,
  Shield,
  Tv,
  Users,
  Youtube,
} from 'lucide-react';
import type {
  Advertisement,
  ChannelConfig,
  NewsArticle,
  PageView,
  PublicReporter,
  ShowItem,
  UserProfile,
} from './types';
import {
  CATEGORIES,
  CHANNEL_CONTACT,
  INITIAL_CHANNEL_CONFIG,
  STARTER_ADS,
  STARTER_NEWS,
  STARTER_REPORTERS,
  STARTER_SHOWS,
  STATES_LIST,
  TRANSLATIONS,
  getStateConfig,
} from './data/statesAndTranslations';
import { isWhitelistedAdminUid } from './config/adminConfig';
import {
  auth,
  db,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { VideoEmbedPlayer } from './components/VideoEmbedPlayer';
import { AdUnit } from './components/AdUnit';
import { WidgetsStrip } from './components/WidgetsStrip';
import { NewsCard } from './components/NewsCard';
import { NewsReaderModal } from './components/NewsReaderModal';
import { ReporterPortal } from './components/ReporterPortal';
import { AdminPanel } from './components/AdminPanel';
import { PagesViews } from './components/PagesViews';

function XBrandIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function News299App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Navigation & Filters
  const [page, setPage] = useState<PageView>('home');
  const [selectedState, setSelectedState] = useState<string>('Uttar Pradesh');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedGaon, setSelectedGaon] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [readingArticle, setReadingArticle] = useState<NewsArticle | null>(null);

  // Live Data from Firestore (with seamless starter fallback when DB is empty)
  const [firestoreNews, setFirestoreNews] = useState<NewsArticle[]>([]);
  const [firestoreAds, setFirestoreAds] = useState<Advertisement[]>([]);
  const [firestoreReporters, setFirestoreReporters] = useState<PublicReporter[]>([]);
  const [firestoreShows, setFirestoreShows] = useState<ShowItem[]>([]);
  const [channelConfig, setChannelConfig] = useState<ChannelConfig>(INITIAL_CHANNEL_CONFIG);

  // Local Engagement Overrides (for instant UX + starter preview)
  const [localVotes, setLocalVotes] = useState<Record<string, 'yes' | 'no'>>({});
  const [localLikes, setLocalLikes] = useState<Record<string, boolean>>({});
  const [localDelta, setLocalDelta] = useState<
    Record<string, { likes?: number; yes?: number; no?: number }>
  >({});
  const [toastMsg, setToastMsg] = useState<string>('');

  const stateObj = getStateConfig(selectedState);
  const strings = TRANSLATIONS[stateObj.langCode];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 3200);
  };

  // Boot connection check & Auth listener
  useEffect(() => {
    testConnection();

    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await syncUserProfile(user);
      } else {
        setUserProfile(null);
        setIsAdminUser(false);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  const checkUidIsAdmin = async (uid: string): Promise<boolean> => {
    if (isWhitelistedAdminUid(uid)) return true;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      return adminSnap.exists();
    } catch {
      return false;
    }
  };

  const syncUserProfile = async (user: User) => {
    try {
      const isUidAdmin = await checkUidIsAdmin(user.uid);
      setIsAdminUser(isUidAdmin);

      if (!isUidAdmin && !user.emailVerified) {
        setUserProfile(null);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);

      if (!snap.exists()) {
        const payload: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || (isUidAdmin ? CHANNEL_CONTACT.owner : 'Pathak'),
          email: user.email || '',
          role: isUidAdmin ? 'admin' : 'public',
          preferredState: selectedState,
        };
        await setDoc(userRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setUserProfile(payload);
      } else {
        setUserProfile(snap.data() as UserProfile);
      }
    } catch (err) {
      console.warn('User profile sync:', err);
    }
  };

  const handleProfileRefresh = async () => {
    if (currentUser) {
      await syncUserProfile(currentUser);
    }
  };

  // Public Firestore Listeners (Only Approved News + Active Ads)
  useEffect(() => {
    const newsQ = query(
      collection(db, 'news'),
      where('status', '==', 'approved'),
      orderBy('createdAt', 'desc')
    );
    const unsubNews = onSnapshot(
      newsQ,
      (snap) => {
        setFirestoreNews(snap.docs.map((d) => d.data() as NewsArticle));
      },
      (err) => console.warn('Public news listener:', err)
    );

    const adsQ = query(
      collection(db, 'ads'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc')
    );
    const unsubAds = onSnapshot(
      adsQ,
      (snap) => {
        setFirestoreAds(snap.docs.map((d) => d.data() as Advertisement));
      },
      (err) => console.warn('Public ads listener:', err)
    );

    const unsubReps = onSnapshot(
      collection(db, 'public_reporters'),
      (snap) => {
        setFirestoreReporters(snap.docs.map((d) => d.data() as PublicReporter));
      },
      (err) => console.warn('Reporters listener:', err)
    );

    const unsubShows = onSnapshot(
      collection(db, 'shows'),
      (snap) => {
        setFirestoreShows(snap.docs.map((d) => d.data() as ShowItem));
      },
      (err) => console.warn('Shows listener:', err)
    );

    const unsubConfig = onSnapshot(
      doc(db, 'channel_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          setChannelConfig(snap.data() as ChannelConfig);
        }
      },
      (err) => console.warn('Channel config listener:', err)
    );

    return () => {
      unsubNews();
      unsubAds();
      unsubReps();
      unsubShows();
      unsubConfig();
    };
  }, []);

  // Merge Live Firestore + Starter Content when Firestore is empty
  const effectiveNews: NewsArticle[] = useMemo(() => {
    const now = Date.now();
    const base = firestoreNews.length > 0 ? firestoreNews : STARTER_NEWS;
    return base
      .filter((n) => n.status === 'approved' && (!n.expiresAt || n.expiresAt > now))
      .map((n) => {
        const d = localDelta[n.newsId];
        if (!d) return n;
        return {
          ...n,
          likesCount: Math.max(0, n.likesCount + (d.likes || 0)),
          pollYesCount: Math.max(0, n.pollYesCount + (d.yes || 0)),
          pollNoCount: Math.max(0, n.pollNoCount + (d.no || 0)),
        };
      });
  }, [firestoreNews, localDelta]);

  const effectiveAds: Advertisement[] = useMemo(() => {
    const now = Date.now();
    const base = firestoreAds.length > 0 ? firestoreAds : STARTER_ADS;
    return base.filter((a) => a.status === 'active' && a.expiresAt > now);
  }, [firestoreAds]);

  const effectiveReporters: PublicReporter[] = useMemo(
    () => (firestoreReporters.length > 0 ? firestoreReporters : STARTER_REPORTERS),
    [firestoreReporters]
  );

  const effectiveShows: ShowItem[] = useMemo(
    () => (firestoreShows.length > 0 ? firestoreShows : STARTER_SHOWS),
    [firestoreShows]
  );

  // Filter news by State -> Category -> District -> Gaon -> Search
  const stateFilteredNews = useMemo(() => {
    return effectiveNews.filter((item) => {
      if (selectedState !== 'All India' && item.state !== selectedState) {
        return false;
      }
      if (selectedCategory !== 'All' && selectedCategory !== 'Sponsored') {
        if (item.category !== selectedCategory) return false;
      }
      if (selectedDistrict !== 'All' && item.district !== selectedDistrict) {
        return false;
      }
      if (selectedGaon !== 'All' && item.gaon !== selectedGaon) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.heading} ${item.script} ${item.gaon} ${item.district} ${item.state} ${item.reporterName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    effectiveNews,
    selectedState,
    selectedCategory,
    selectedDistrict,
    selectedGaon,
    searchQuery,
  ]);

  // State-targeted Ads by Position
  const stateAds = useMemo(() => {
    return effectiveAds.filter(
      (ad) =>
        ad.state === 'Sabhi State' ||
        ad.state === 'All India' ||
        selectedState === 'All India' ||
        ad.state === selectedState
    );
  }, [effectiveAds, selectedState]);

  const topBannerAd = stateAds.find((a) => a.position === 'top_banner') || null;
  const inFeedAds = stateAds.filter((a) => a.position === 'in_feed');
  const sidebarAds = stateAds.filter((a) => a.position === 'sidebar');
  const sponsoredNewsAds = stateAds.filter((a) => a.position === 'sponsored_news');
  const preRollAd = stateAds.find((a) => a.position === 'pre_roll') || null;

  // Breaking & Superfast for selected state
  const breakingNews = useMemo(() => {
    const stateItems = effectiveNews.filter(
      (n) => (selectedState === 'All India' || n.state === selectedState) && n.isBreaking
    );
    return stateItems.length > 0
      ? stateItems
      : stateFilteredNews.slice(0, 5);
  }, [effectiveNews, stateFilteredNews, selectedState]);

  const superfastNews = useMemo(() => {
    const items = effectiveNews.filter(
      (n) => (selectedState === 'All India' || n.state === selectedState) && n.isSuperfast
    );
    return items.length > 0 ? items.slice(0, 5) : stateFilteredNews.slice(0, 4);
  }, [effectiveNews, stateFilteredNews, selectedState]);

  const videoStories = useMemo(
    () =>
      effectiveNews.filter(
        (n) =>
          (selectedState === 'All India' || n.state === selectedState) &&
          n.videoUrl &&
          n.videoPlatform !== 'none'
      ),
    [effectiveNews, selectedState]
  );

  // Handlers
  const handleSelectState = (stId: string) => {
    setSelectedState(stId);
    setSelectedDistrict('All');
    setSelectedGaon('All');
    setSelectedCategory('All');
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      showToast('Google Sign-In cancel ya fail hua.');
    }
  };

  const handleLike = async (article: NewsArticle) => {
    const alreadyLiked = Boolean(localLikes[article.newsId]);

    if (article.isStarterSeed || !currentUser) {
      setLocalLikes((prev) => ({ ...prev, [article.newsId]: !alreadyLiked }));
      setLocalDelta((prev) => ({
        ...prev,
        [article.newsId]: {
          ...prev[article.newsId],
          likes: (prev[article.newsId]?.likes || 0) + (alreadyLiked ? -1 : 1),
        },
      }));
      return;
    }

    try {
      const likeRef = doc(db, `news/${article.newsId}/likes`, currentUser.uid);
      const newsRef = doc(db, 'news', article.newsId);
      const batch = writeBatch(db);
      if (alreadyLiked) {
        batch.delete(likeRef);
        batch.update(newsRef, {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          uid: currentUser.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(newsRef, {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLocalLikes((prev) => ({ ...prev, [article.newsId]: !alreadyLiked }));
    } catch (err) {
      console.warn('Like sync:', err);
    }
  };

  const handleVote = async (article: NewsArticle, choice: 'yes' | 'no') => {
    if (localVotes[article.newsId]) return;

    if (article.isStarterSeed || !currentUser) {
      setLocalVotes((prev) => ({ ...prev, [article.newsId]: choice }));
      setLocalDelta((prev) => ({
        ...prev,
        [article.newsId]: {
          ...prev[article.newsId],
          yes: (prev[article.newsId]?.yes || 0) + (choice === 'yes' ? 1 : 0),
          no: (prev[article.newsId]?.no || 0) + (choice === 'no' ? 1 : 0),
        },
      }));
      showToast('Aapka vote darj ho gaya!');
      return;
    }

    try {
      const voteRef = doc(db, `news/${article.newsId}/poll_votes`, currentUser.uid);
      const existingVote = await getDoc(voteRef);
      if (existingVote.exists()) {
        setLocalVotes((prev) => ({
          ...prev,
          [article.newsId]: (existingVote.data() as { choice: 'yes' | 'no' }).choice,
        }));
        return;
      }

      const newsRef = doc(db, 'news', article.newsId);
      const batch = writeBatch(db);
      batch.set(voteRef, {
        uid: currentUser.uid,
        choice,
        createdAt: serverTimestamp(),
      });
      batch.update(newsRef, {
        ...(choice === 'yes'
          ? { pollYesCount: increment(1) }
          : { pollNoCount: increment(1) }),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setLocalVotes((prev) => ({ ...prev, [article.newsId]: choice }));
      showToast('Aapka vote darj ho gaya!');
    } catch (err) {
      console.warn('Vote error:', err);
    }
  };

  const handleShare = async (article: NewsArticle) => {
    const shareText = `${article.heading}\n\n${article.gaon}, ${article.district} (${article.state})\nPadhein News299wala par — ${CHANNEL_CONTACT.tagline}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: article.heading,
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback to WhatsApp share
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(
      `${shareText}\n${window.location.href}`
    )}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleAdClick = async (ad: Advertisement) => {
    if (ad.isStarterSeed || !currentUser) return;
    try {
      await updateDoc(doc(db, 'ads', ad.adId), {
        clicksCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking analytics
    }
  };

  const handleAdView = async (ad: Advertisement) => {
    if (ad.isStarterSeed || !currentUser) return;
    try {
      await updateDoc(doc(db, 'ads', ad.adId), {
        viewsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking analytics
    }
  };

  const availableDistricts = Object.keys(stateObj.districts);
  const availableGaons =
    selectedDistrict !== 'All' ? stateObj.districts[selectedDistrict] || [] : [];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <BrandLogo size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-950 flex flex-col pb-20 lg:pb-0">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-50 bg-neutral-950 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-bold">
          {toastMsg}
        </div>
      )}

      {/* TOP HEADER */}
      <header className="bg-white border-b border-neutral-200 sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPage('home')}
            className="text-left focus:outline-none"
          >
            <BrandLogo size="sm" />
          </button>

          {/* Search Input */}
          <div className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:max-w-md relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (page !== 'home') setPage('home');
              }}
              placeholder={strings.searchPlaceholder}
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-full bg-neutral-100 border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-red-600"
            />
          </div>

          {/* Right Utilities: Call 9050354081 + Socials @news299wala + Role Actions */}
          <div className="order-2 lg:order-3 flex items-center gap-2 sm:gap-3 shrink-0">
            <a
              href={`tel:${CHANNEL_CONTACT.mobile}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-xs font-bold text-neutral-950 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 text-red-600" />
              {CHANNEL_CONTACT.mobile}
            </a>

            <div className="hidden xl:flex items-center gap-1.5 text-neutral-700">
              <a
                href={CHANNEL_CONTACT.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube @news299wala"
                className="p-2 rounded-lg hover:bg-red-50 hover:text-red-600"
              >
                <Youtube className="w-4 h-4" />
              </a>
              <a
                href={CHANNEL_CONTACT.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook @news299wala"
                className="p-2 rounded-lg hover:bg-red-50 hover:text-red-600"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href={CHANNEL_CONTACT.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram @news299wala"
                className="p-2 rounded-lg hover:bg-red-50 hover:text-red-600"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={CHANNEL_CONTACT.social.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X @news299wala"
                className="p-2 rounded-lg hover:bg-red-50 hover:text-red-600"
              >
                <XBrandIcon className="w-4 h-4" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setPage('reporter_portal')}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap"
            >
              {strings.sendNewsBtn}
            </button>

            <button
              type="button"
              onClick={() => setPage('admin_panel')}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold whitespace-nowrap inline-flex items-center gap-1"
            >
              <Shield className="w-3.5 h-3.5 text-red-400" />
              Admin
            </button>
          </div>
        </div>

        {/* 15 STATE BUTTONS ROW — Auto Language & Content Switcher */}
        <div className="bg-neutral-950 border-t border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {STATES_LIST.map((st) => {
              const active = selectedState === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    handleSelectState(st.id);
                    if (
                      page === 'admin_panel' ||
                      page === 'reporter_portal'
                    ) {
                      setPage('home');
                    }
                  }}
                  style={{
                    backgroundColor: active ? st.bgColor : '#171717',
                    borderBottomColor: st.accentStripe,
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-transform active:scale-95 ${
                    active
                      ? 'text-white ring-2 ring-white'
                      : 'text-neutral-200 hover:text-white'
                  }`}
                >
                  {st.nativeName}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Secondary Quick Page Links Strip (Desktop) */}
      <nav className="bg-neutral-50 border-b border-neutral-200 hidden lg:block no-print">
        <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between text-xs font-semibold text-neutral-700">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setPage('home')}
              className={`hover:text-red-600 ${page === 'home' ? 'text-red-600 font-bold' : ''}`}
            >
              Home ({stateObj.nativeName})
            </button>
            <button
              type="button"
              onClick={() => setPage('live')}
              className={`hover:text-red-600 ${page === 'live' ? 'text-red-600 font-bold' : ''}`}
            >
              Live TV & Shows
            </button>
            <button
              type="button"
              onClick={() => setPage('reporters')}
              className={`hover:text-red-600 ${page === 'reporters' ? 'text-red-600 font-bold' : ''}`}
            >
              Hamare Reporters
            </button>
            <button
              type="button"
              onClick={() => setPage('epaper')}
              className={`hover:text-red-600 ${page === 'epaper' ? 'text-red-600 font-bold' : ''}`}
            >
              ePaper
            </button>
            <button
              type="button"
              onClick={() => setPage('podcast')}
              className={`hover:text-red-600 ${page === 'podcast' ? 'text-red-600 font-bold' : ''}`}
            >
              Podcast
            </button>
            <button
              type="button"
              onClick={() => setPage('prachar')}
              className={`hover:text-red-600 ${page === 'prachar' ? 'text-red-600 font-bold' : ''}`}
            >
              Prachar / Ad Lagwaye
            </button>
            <button
              type="button"
              onClick={() => setPage('contact')}
              className={`hover:text-red-600 ${page === 'contact' ? 'text-red-600 font-bold' : ''}`}
            >
              Contact Us
            </button>
          </div>
          <div className="text-neutral-500">
            {strings.subEnglishHint} · {CHANNEL_CONTACT.handle}
          </div>
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {page === 'reporter_portal' && (
          <ReporterPortal
            currentUser={currentUser}
            userProfile={userProfile}
            selectedState={selectedState}
            onSignInGoogle={handleSignIn}
            onSignOut={signOutUser}
            onProfileRefresh={handleProfileRefresh}
          />
        )}

        {page === 'admin_panel' && (
          <AdminPanel currentUser={currentUser} onSignOut={signOutUser} />
        )}

        {(page === 'live' ||
          page === 'reporters' ||
          page === 'prachar' ||
          page === 'epaper' ||
          page === 'podcast' ||
          page === 'contact') && (
          <PagesViews
            page={page}
            selectedState={selectedState}
            news={stateFilteredNews}
            reporters={effectiveReporters}
            shows={effectiveShows}
            channelConfig={channelConfig}
            preRollAd={preRollAd}
            onAdClick={handleAdClick}
            onAdView={handleAdView}
          />
        )}

        {page === 'home' && (
          <div className="max-w-7xl mx-auto px-4 py-5 space-y-6">
            {/* 1. TOP BANNER AD (Position A) */}
            {topBannerAd && (
              <AdUnit
                ad={topBannerAd}
                variant="top_banner"
                onAdClick={handleAdClick}
                bookAdText={strings.adCtaBanner}
              />
            )}

            {/* 2. LIVE TV + BREAKING + SUPERFAST 299 */}
            <section className="space-y-4">
              {/* Breaking Ticker */}
              <div className="bg-red-600 text-white rounded-xl overflow-hidden flex items-center">
                <div className="bg-neutral-950 px-3.5 py-2.5 text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-red-500" />
                  {strings.breakingLabel}
                </div>
                <div className="flex-1 overflow-hidden py-2">
                  <div className="animate-ticker text-xs sm:text-sm font-bold gap-10 px-4">
                    {breakingNews.map((b) => (
                      <button
                        key={b.newsId}
                        type="button"
                        onClick={() => setReadingArticle(b)}
                        className="hover:underline whitespace-nowrap"
                      >
                        • {b.heading} ({b.district})
                      </button>
                    ))}
                    {breakingNews.map((b) => (
                      <button
                        key={`${b.newsId}-dup`}
                        type="button"
                        onClick={() => setReadingArticle(b)}
                        className="hover:underline whitespace-nowrap"
                      >
                        • {b.heading} ({b.district})
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* LIVE TV + Superfast 299 Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7">
                  <VideoEmbedPlayer
                    videoUrl={channelConfig.liveYoutubeUrl}
                    platform="youtube"
                    fallbackImage="/src/assets/images/news_live_studio_1795887937607.jpg"
                    title={`${stateObj.nativeName} LIVE — ${channelConfig.liveTitle}`}
                    preRollAd={preRollAd}
                    onAdClick={handleAdClick}
                    onAdView={handleAdView}
                    isLiveChannel={channelConfig.isLive}
                  />
                </div>

                <div className="lg:col-span-5 bg-neutral-50 border border-neutral-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
                      <h2 className="text-base font-extrabold text-neutral-950 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                        {strings.superfastLabel} · {stateObj.nativeName}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setPage('live')}
                        className="text-xs font-bold text-red-600 hover:underline"
                      >
                        {strings.liveTvBtn}
                      </button>
                    </div>

                    <div className="divide-y divide-neutral-200">
                      {superfastNews.map((sf, idx) => (
                        <button
                          key={sf.newsId}
                          type="button"
                          onClick={() => setReadingArticle(sf)}
                          className="w-full text-left py-2.5 flex items-start gap-2.5 group"
                        >
                          <span className="text-xs font-extrabold text-red-600 tabular-nums pt-0.5">
                            0{idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-neutral-900 group-hover:text-red-600 line-clamp-2">
                            {sf.heading}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Big Clear Action Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setPage('reporter_portal')}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold"
                    >
                      {strings.sendNewsBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage('prachar')}
                      className="min-h-[46px] px-3 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs sm:text-sm font-bold"
                    >
                      {strings.postAdBtn}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. CATEGORIES + STATE -> DISTRICT -> GAON 3-DROPDOWN FILTER */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                      selectedCategory === cat
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-neutral-800 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                <select
                  aria-label="Select State"
                  value={selectedState}
                  onChange={(e) => handleSelectState(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
                >
                  {STATES_LIST.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nativeName} ({s.englishName})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Select District"
                  value={selectedDistrict}
                  onChange={(e) => {
                    setSelectedDistrict(e.target.value);
                    setSelectedGaon('All');
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
                >
                  <option value="All">{strings.allDistricts}</option>
                  {availableDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Select Gaon"
                  value={selectedGaon}
                  onChange={(e) => setSelectedGaon(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm font-semibold"
                >
                  <option value="All">{strings.allGaon}</option>
                  {availableGaons.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cricket | Mausam | Rashifal | Sona/Petrol Widgets */}
              <WidgetsStrip selectedState={selectedState} />
            </section>

            {/* 4. NEWS CARDS FEED (ONLY APPROVED + SELECTED STATE) + IN-FEED & SPONSORED ADS */}
            <section className="space-y-6">
              {selectedCategory === 'Sponsored' ? (
                <div className="space-y-4">
                  {stateAds.map((ad) => (
                    <AdUnit
                      key={ad.adId}
                      ad={ad}
                      variant="sponsored_news"
                      onAdClick={handleAdClick}
                      bookAdText={strings.adCtaBanner}
                    />
                  ))}
                </div>
              ) : stateFilteredNews.length === 0 ? (
                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-10 text-center space-y-3">
                  <p className="text-base font-bold text-neutral-800">
                    {strings.noNewsYet}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPage('reporter_portal')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold"
                  >
                    {strings.sendNewsBtn}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {stateFilteredNews.map((article, idx) => {
                    const showInFeedAd =
                      (idx + 1) % 3 === 0 && inFeedAds.length > 0;
                    const adForSlot =
                      inFeedAds[Math.floor(idx / 3) % inFeedAds.length];

                    return (
                      <React.Fragment key={article.newsId}>
                        <NewsCard
                          article={article}
                          strings={strings}
                          userVote={localVotes[article.newsId] || null}
                          userLiked={Boolean(localLikes[article.newsId])}
                          onReadMore={(a) => setReadingArticle(a)}
                          onLike={handleLike}
                          onVote={handleVote}
                          onShare={handleShare}
                          preRollAd={preRollAd}
                        />
                        {showInFeedAd && adForSlot && (
                          <div className="md:col-span-2">
                            <AdUnit
                              ad={adForSlot}
                              variant="in_feed"
                              onAdClick={handleAdClick}
                              bookAdText={strings.adCtaBanner}
                            />
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Sponsored News Ads */}
                  {sponsoredNewsAds.map((ad) => (
                    <div key={ad.adId} className="md:col-span-2">
                      <AdUnit
                        ad={ad}
                        variant="sponsored_news"
                        onAdClick={handleAdClick}
                        bookAdText={strings.adCtaBanner}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* VIDEO + REELS & SPECIAL SHOWS + SIDEBAR AD */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-neutral-200">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-neutral-950">
                    {strings.videosReelsTitle} & {strings.showsTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPage('live')}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    Sabhi Shows Dekhein
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {effectiveShows.slice(0, 4).map((sh) => (
                    <div
                      key={sh.showId}
                      className="bg-neutral-950 text-white rounded-xl p-4 space-y-2 border border-neutral-800"
                    >
                      <div className="text-[11px] font-bold text-red-400">
                        {sh.scheduleLabel} · {sh.state}
                      </div>
                      <h3 className="text-base font-bold">{sh.title}</h3>
                      <p className="text-xs text-neutral-300 line-clamp-2">
                        {sh.subtitle}
                      </p>
                      <a
                        href={sh.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block pt-1 text-xs font-bold text-yellow-300 hover:underline"
                      >
                        YouTube par Dekhein →
                      </a>
                    </div>
                  ))}
                </div>

                {videoStories.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {videoStories.slice(0, 2).map((vs) => (
                      <VideoEmbedPlayer
                        key={vs.newsId}
                        videoUrl={vs.videoUrl}
                        platform={vs.videoPlatform}
                        fallbackImage={vs.photoUrl}
                        title={vs.heading}
                        preRollAd={preRollAd}
                        onAdClick={handleAdClick}
                        onAdView={handleAdView}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Sidebar Ad + Reporter CTA */}
              <div className="lg:col-span-4 space-y-4">
                {sidebarAds.length > 0 ? (
                  sidebarAds.map((ad) => (
                    <AdUnit
                      key={ad.adId}
                      ad={ad}
                      variant="sidebar"
                      onAdClick={handleAdClick}
                      bookAdText={strings.adCtaBanner}
                    />
                  ))
                ) : (
                  <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-5 space-y-3">
                    <div className="text-xs font-bold text-red-600 uppercase">
                      Prachar / Ad Space
                    </div>
                    <h3 className="text-lg font-bold text-neutral-950">
                      {strings.adCtaBanner}
                    </h3>
                    <p className="text-xs text-neutral-700">
                      7 Din ₹500 · 15 Din ₹900 · 30 Din ₹1500
                    </p>
                    <button
                      type="button"
                      onClick={() => setPage('prachar')}
                      className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold"
                    >
                      {strings.postAdBtn}
                    </button>
                  </div>
                )}

                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-5 space-y-3">
                  <div className="text-xs font-bold text-red-600 uppercase">
                    {strings.ourReportersTitle} · {stateObj.nativeName}
                  </div>
                  <div className="space-y-2">
                    {effectiveReporters
                      .filter(
                        (r) =>
                          r.status === 'active' &&
                          (selectedState === 'All India' || r.state === selectedState)
                      )
                      .slice(0, 3)
                      .map((r) => (
                        <div
                          key={r.reporterId}
                          className="text-xs border-b border-neutral-200 pb-2 last:border-0"
                        >
                          <div className="font-bold text-neutral-950">{r.name}</div>
                          <div className="text-neutral-600">
                            {r.gaon}, {r.district} · {r.reporterId}
                          </div>
                        </div>
                      ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPage('reporters')}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    Sabhi Reporters Dekhein →
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* CLEAN FOOTER */}
      <footer className="bg-neutral-950 text-white border-t border-neutral-800 no-print">
        <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-2">
            <div className="font-display text-2xl font-bold">
              News<span className="text-red-500">299</span>wala
            </div>
            <p className="text-xs text-neutral-400">{CHANNEL_CONTACT.tagline}</p>
            <p className="text-xs text-neutral-300">
              Owner: {CHANNEL_CONTACT.owner} · {CHANNEL_CONTACT.city}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-red-400 uppercase">Pages</div>
            <div className="grid grid-cols-2 gap-1.5 text-xs text-neutral-300">
              <button
                type="button"
                onClick={() => setPage('reporters')}
                className="text-left hover:text-white"
              >
                Hamare Reporters
              </button>
              <button
                type="button"
                onClick={() => setPage('live')}
                className="text-left hover:text-white"
              >
                Live News
              </button>
              <button
                type="button"
                onClick={() => setPage('prachar')}
                className="text-left hover:text-white"
              >
                Prachar: {CHANNEL_CONTACT.mobile}
              </button>
              <button
                type="button"
                onClick={() => setPage('epaper')}
                className="text-left hover:text-white"
              >
                ePaper
              </button>
              <button
                type="button"
                onClick={() => setPage('podcast')}
                className="text-left hover:text-white"
              >
                Podcast
              </button>
              <button
                type="button"
                onClick={() => setPage('contact')}
                className="text-left hover:text-white"
              >
                Contact Us
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-red-400 uppercase">
              Follow Us · {CHANNEL_CONTACT.handle}
            </div>
            <div className="text-xs text-neutral-300 space-y-1">
              <div>WhatsApp / Call: {CHANNEL_CONTACT.mobile}</div>
              <div>Email: {CHANNEL_CONTACT.email}</div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={CHANNEL_CONTACT.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-300 hover:text-red-500 text-xs font-bold"
              >
                YouTube
              </a>
              <a
                href={CHANNEL_CONTACT.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-300 hover:text-red-500 text-xs font-bold"
              >
                Facebook
              </a>
              <a
                href={CHANNEL_CONTACT.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-300 hover:text-red-500 text-xs font-bold"
              >
                Instagram
              </a>
              <a
                href={CHANNEL_CONTACT.social.x}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-300 hover:text-red-500 text-xs font-bold"
              >
                X
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* MOBILE THUMB-ZONE BOTTOM NAVIGATION BAR (<= 64px, under 15% height) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200 grid grid-cols-5 h-16 no-print">
        <button
          type="button"
          onClick={() => setPage('home')}
          className={`flex flex-col items-center justify-center text-[10px] font-bold ${
            page === 'home' ? 'text-red-600' : 'text-neutral-600'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="mt-0.5">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('live')}
          className={`flex flex-col items-center justify-center text-[10px] font-bold ${
            page === 'live' ? 'text-red-600' : 'text-neutral-600'
          }`}
        >
          <Tv className="w-5 h-5" />
          <span className="mt-0.5">Live</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('reporter_portal')}
          className={`flex flex-col items-center justify-center text-[10px] font-bold ${
            page === 'reporter_portal' ? 'text-red-600' : 'text-neutral-600'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span className="mt-0.5">Khabar Dalo</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('prachar')}
          className={`flex flex-col items-center justify-center text-[10px] font-bold ${
            page === 'prachar' ? 'text-red-600' : 'text-neutral-600'
          }`}
        >
          <Megaphone className="w-5 h-5" />
          <span className="mt-0.5">Prachar</span>
        </button>

        <button
          type="button"
          onClick={() => setPage(isAdminUser ? 'admin_panel' : 'epaper')}
          className={`flex flex-col items-center justify-center text-[10px] font-bold ${
            page === 'admin_panel' || page === 'epaper'
              ? 'text-red-600'
              : 'text-neutral-600'
          }`}
        >
          {isAdminUser ? (
            <>
              <Shield className="w-5 h-5" />
              <span className="mt-0.5">Admin</span>
            </>
          ) : (
            <>
              <Newspaper className="w-5 h-5" />
              <span className="mt-0.5">ePaper</span>
            </>
          )}
        </button>
      </nav>

      {/* FULL ARTICLE READER MODAL */}
      <NewsReaderModal
        article={
          readingArticle
            ? effectiveNews.find((n) => n.newsId === readingArticle.newsId) ||
              readingArticle
            : null
        }
        strings={strings}
        currentUser={currentUser}
        preRollAd={preRollAd}
        userVote={
          readingArticle ? localVotes[readingArticle.newsId] || null : null
        }
        userLiked={
          readingArticle ? Boolean(localLikes[readingArticle.newsId]) : false
        }
        onClose={() => setReadingArticle(null)}
        onLike={handleLike}
        onVote={handleVote}
        onShare={handleShare}
        onRequireSignIn={handleSignIn}
        onAdClick={handleAdClick}
        onAdView={handleAdView}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <News299App />
    </ErrorBoundary>
  );
}
