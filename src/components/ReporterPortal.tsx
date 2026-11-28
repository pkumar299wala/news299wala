import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Clock,
  FileText,
  IdCard,
  LogOut,
  PlusCircle,
  Printer,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import type { NewsArticle, PublicReporter, UserProfile } from '../types';
import {
  CHANNEL_CONTACT,
  CATEGORIES,
  STATES_LIST,
  getStateConfig,
} from '../data/statesAndTranslations';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BrandLogo } from './BrandLogo';
import { detectPlatform } from './VideoEmbedPlayer';

interface ReporterPortalProps {
  currentUser: User | null;
  userProfile: UserProfile | null;
  selectedState: string;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileRefresh: () => Promise<void>;
}

type ReporterTab = 'submit' | 'my_news' | 'id_card';

function compressImageToDataUrl(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const ReporterPortal: React.FC<ReporterPortalProps> = ({
  currentUser,
  userProfile,
  selectedState,
  onSignInGoogle,
  onSignOut,
  onProfileRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<ReporterTab>('submit');
  const [reporterIdInput, setReporterIdInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [reporterCard, setReporterCard] = useState<PublicReporter | null>(null);
  const [myNews, setMyNews] = useState<NewsArticle[]>([]);

  // News submission form state
  const stateObj = getStateConfig(selectedState);
  const [heading, setHeading] = useState('');
  const [category, setCategory] = useState('Gaon Ki Khabar');
  const [formState, setFormState] = useState(
    selectedState === 'All India' ? 'Uttar Pradesh' : selectedState
  );
  const [district, setDistrict] = useState('');
  const [gaon, setGaon] = useState('');
  const [language, setLanguage] = useState(stateObj.defaultLanguage);
  const [script, setScript] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');

  const activeFormStateObj = getStateConfig(formState);
  const districtKeys = Object.keys(activeFormStateObj.districts);

  useEffect(() => {
    if (!districtKeys.includes(district)) {
      const firstDist = districtKeys[0] || '';
      setDistrict(firstDist);
      const firstGaon = activeFormStateObj.districts[firstDist]?.[0] || '';
      setGaon(firstGaon);
    }
    setLanguage(activeFormStateObj.defaultLanguage);
  }, [formState]);

  const isReporterVerified =
    Boolean(currentUser) &&
    (userProfile?.role === 'reporter' || userProfile?.role === 'admin') &&
    Boolean(userProfile?.reporterId);

  useEffect(() => {
    if (!currentUser || !userProfile?.reporterId) {
      setReporterCard(null);
      return;
    }

    const repRef = doc(db, 'public_reporters', userProfile.reporterId);
    const unsubRep = onSnapshot(
      repRef,
      (snap) => {
        if (snap.exists()) {
          setReporterCard(snap.data() as PublicReporter);
        }
      },
      (err) => console.warn('Reporter card error:', err)
    );

    const newsQ = query(
      collection(db, 'news'),
      where('authorUid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubNews = onSnapshot(
      newsQ,
      (snap) => {
        setMyNews(snap.docs.map((d) => d.data() as NewsArticle));
      },
      (err) => console.warn('My news listener:', err)
    );

    return () => {
      unsubRep();
      unsubNews();
    };
  }, [currentUser, userProfile?.reporterId]);

  const handleReporterLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!currentUser) {
      await onSignInGoogle();
      return;
    }

    const repId = reporterIdInput.trim().toUpperCase();
    const pass = passcodeInput.trim();
    if (!repId || !pass) {
      setAuthError('Reporter ID aur Password dono bharein.');
      return;
    }
    const claimKey = `${repId}_${pass}`;

    setVerifying(true);
    try {
      const claimSnap = await getDoc(doc(db, 'reporter_claims', claimKey));
      if (!claimSnap.exists()) {
        setAuthError('Galat Reporter ID ya Password. Admin (9050354081) se sampark karein.');
        setVerifying(false);
        return;
      }
      const claimData = claimSnap.data() as { reporterId: string; status: string };
      if (claimData.status !== 'active') {
        setAuthError('Aapka Reporter ID abhi block hai.');
        setVerifying(false);
        return;
      }

      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        role: 'reporter',
        reporterId: repId,
        claimTicket: claimKey,
        updatedAt: serverTimestamp(),
      });
      await onProfileRefresh();
    } catch (error) {
      setAuthError('Verification fail hua. Kripya dubara koshish karein.');
      console.error(error);
    } finally {
      setVerifying(false);
    }
  };

  const handleScriptFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);

    if (
      file.type.startsWith('text/') ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.md')
    ) {
      const text = await file.text();
      setScript(text.slice(0, 11000));
    } else {
      setScript((prev) =>
        prev.trim()
          ? prev
          : `[Uploaded Script Document: ${file.name}]\nKripya khabar ka mukhya saar yahan type ya paste karein.`
      );
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 720);
      if (dataUrl.length <= 1900) {
        setPhotoUrl(dataUrl);
      } else {
        const tiny = await compressImageToDataUrl(file, 260);
        setPhotoUrl(tiny.slice(0, 1950));
      }
    } catch {
      setAuthError('Photo upload mein dikkat aayi.');
    }
  };

  const handleSubmitNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userProfile?.reporterId) return;

    if (reporterCard?.status === 'blocked') {
      setSubmitMessage('Aapka ID blocked hai. Admin se sampark karein.');
      return;
    }

    if (heading.trim().length < 5 || script.trim().length < 10) {
      setSubmitMessage('Heading (min 5 char) aur Script (min 10 char) zaroori hai.');
      return;
    }

    if (videoUrl.trim()) {
      const plat = detectPlatform(videoUrl.trim());
      if (plat === 'none') {
        setSubmitMessage(
          'Video Link sirf YouTube, Facebook, Instagram, ya X ka valid link hona chahiye.'
        );
        return;
      }
    }

    setSubmittingNews(true);
    setSubmitMessage('');
    const newsId = `news-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const path = 'news';

    try {
      await setDoc(doc(db, path, newsId), {
        newsId,
        heading: heading.trim().slice(0, 240),
        script: script.trim().slice(0, 12000),
        category,
        state: formState,
        district: district || 'Local',
        gaon: gaon.trim() || 'Gaon',
        language,
        videoUrl: videoUrl.trim().slice(0, 500),
        videoPlatform: detectPlatform(videoUrl.trim()),
        photoUrl: photoUrl.trim().slice(0, 2000),
        status: 'pending',
        isBreaking: false,
        isSuperfast: false,
        reporterId: userProfile.reporterId,
        reporterName: reporterCard?.name || currentUser.displayName || 'Reporter',
        authorUid: currentUser.uid,
        likesCount: 0,
        viewsCount: 0,
        pollQuestion:
          pollQuestion.trim().slice(0, 200) || 'Kya aap is khabar se sahmat hain?',
        pollYesCount: 0,
        pollNoCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setHeading('');
      setScript('');
      setVideoUrl('');
      setPhotoUrl('');
      setPollQuestion('');
      setUploadedFileName('');
      setSubmitMessage(
        'Khabar Admin (P. Kumar) ko bhej di gayi hai! Status: PENDING (Approve hone ke baad live hogi).'
      );
      setActiveTab('my_news');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSubmittingNews(false);
    }
  };

  if (!isReporterVerified) {
    return (
      <section className="max-w-lg mx-auto py-8 px-4">
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex justify-center">
              <BrandLogo size="md" />
            </div>
            <h1 className="text-2xl font-bold text-neutral-950">Reporter Login</h1>
            <p className="text-sm text-neutral-600">
              Google Verify + Reporter ID & Password se login karein aur gaon ki khabar bhejein.
            </p>
          </div>

          {!currentUser ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={onSignInGoogle}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors"
              >
                Step 1: Google Account Verify Karein
              </button>
              <p className="text-xs text-neutral-500 text-center">
                Security ke liye Google verification ke baad apna Reporter ID aur Password dalein.
              </p>
            </div>
          ) : (
            <form onSubmit={handleReporterLogin} className="space-y-4">
              <div className="bg-neutral-50 border border-neutral-200 rounded-lg px-3.5 py-2.5 text-xs text-neutral-700 flex items-center justify-between">
                <span>Signed in: {currentUser.email}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-red-600 font-semibold hover:underline"
                >
                  Change
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-800 mb-1">
                  Reporter ID (jaise NW-GZP-001)
                </label>
                <input
                  type="text"
                  required
                  value={reporterIdInput}
                  onChange={(e) => setReporterIdInput(e.target.value)}
                  placeholder="NW-GZP-001"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 text-sm uppercase focus:outline-none focus:border-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-800 mb-1">
                  Password (299 + Mobile ke aakhiri 4 digit)
                </label>
                <input
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="299XXXX"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
                />
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm"
              >
                {verifying ? 'Verify ho raha hai...' : 'Reporter Dashboard Kholo'}
              </button>

              {authError && (
                <p className="text-xs font-semibold text-red-600">{authError}</p>
              )}
            </form>
          )}

          <div className="pt-4 border-t border-neutral-200 text-center text-xs text-neutral-600">
            Naye Reporter banne ke liye P. Kumar ko call/WhatsApp karein:{' '}
            <a
              href={`https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent('Mujhe News299wala ka Reporter banna hai')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-red-600 font-bold hover:underline"
            >
              {CHANNEL_CONTACT.mobile}
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto py-6 px-4 space-y-6">
      {/* Top Reporter Bar */}
      <div className="bg-neutral-950 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <div className="text-xs text-red-400 font-bold">
            Reporter ID: {userProfile?.reporterId}
          </div>
          <h1 className="text-xl font-bold">
            {reporterCard?.name || currentUser?.displayName}
          </h1>
          <p className="text-xs text-neutral-300 mt-0.5">
            {reporterCard?.gaon}, {reporterCard?.district}, {reporterCard?.state} ·{' '}
            {reporterCard?.isStateHead ? 'State Head' : 'Field Reporter'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      {/* ONLY 3 BIG BUTTONS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('submit')}
          className={`min-h-[56px] px-5 py-3.5 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 border transition-colors ${
            activeTab === 'submit'
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-white text-neutral-950 border-neutral-300 hover:border-red-600'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          Nayi Khabar Dalo
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_news')}
          className={`min-h-[56px] px-5 py-3.5 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 border transition-colors ${
            activeTab === 'my_news'
              ? 'bg-neutral-950 text-white border-neutral-950'
              : 'bg-white text-neutral-950 border-neutral-300 hover:border-neutral-950'
          }`}
        >
          <FileText className="w-5 h-5" />
          Meri Khabar Dekho ({myNews.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('id_card')}
          className={`min-h-[56px] px-5 py-3.5 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 border transition-colors ${
            activeTab === 'id_card'
              ? 'bg-neutral-950 text-white border-neutral-950'
              : 'bg-white text-neutral-950 border-neutral-300 hover:border-neutral-950'
          }`}
        >
          <IdCard className="w-5 h-5" />
          Mera ID Card
        </button>
      </div>

      {submitMessage && (
        <div className="bg-yellow-50 border border-yellow-300 text-neutral-950 rounded-xl p-4 text-sm font-semibold no-print">
          {submitMessage}
        </div>
      )}

      {/* TAB 1: NAYI KHABAR DALO */}
      {activeTab === 'submit' && (
        <form
          onSubmit={handleSubmitNews}
          className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-7 space-y-5"
        >
          <div className="border-b border-neutral-100 pb-3">
            <h2 className="text-lg font-bold text-neutral-950">
              Nayi Khabar Bhejein (Admin Approval Zaroori)
            </h2>
            <p className="text-xs text-neutral-600 mt-0.5">
              Submit karne par khabar Pending me jayegi. Admin P. Kumar approve karne ke baad LIVE hogi.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-800 mb-1">
              Khabar ki Heading *
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={240}
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              placeholder="Gaon / Shahar ki mukhya khabar likhein..."
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {CATEGORIES.filter((c) => c !== 'All' && c !== 'Sponsored').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                State *
              </label>
              <select
                value={formState}
                onChange={(e) => setFormState(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {STATES_LIST.filter((s) => s.id !== 'All India').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nativeName} ({s.englishName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                District *
              </label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  const firstG =
                    activeFormStateObj.districts[e.target.value]?.[0] || '';
                  setGaon(firstG);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {districtKeys.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Gaon / Block *
              </label>
              <input
                type="text"
                required
                value={gaon}
                onChange={(e) => setGaon(e.target.value)}
                placeholder="Gaon ka naam"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Language Select Karein *
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {activeFormStateObj.languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
                <option value="Hindi">Hindi</option>
                <option value="English">English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Video Link (YouTube / Facebook / X / Instagram)
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold text-neutral-800">
                Khabar Script (Type karein ya Word/PDF/Text upload karein) *
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold text-neutral-800 hover:border-red-600 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-red-600" />
                Upload Word / PDF / TXT
                <input
                  type="file"
                  accept=".txt,.md,.doc,.docx,.pdf"
                  onChange={handleScriptFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            {uploadedFileName && (
              <p className="text-xs text-neutral-600">
                Attached Script File: <strong>{uploadedFileName}</strong>
              </p>
            )}
            <textarea
              required
              minLength={10}
              maxLength={12000}
              rows={6}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Poori khabar vistar se yahan likhein..."
              className="w-full px-3.5 py-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Photo Upload ya Image URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://... ya Upload button dabayein"
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
                <label className="min-h-[44px] px-3.5 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <Upload className="w-4 h-4" /> Photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Public Poll Sawal (Optional)
              </label>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Jaise: Kya aap is faisle se sahmat hain?"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-neutral-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submittingNews}
            className="w-full sm:w-auto min-h-[52px] px-8 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-base transition-colors"
          >
            {submittingNews ? 'Bhej rahe hain...' : 'Khabar Admin Ko Bhejein'}
          </button>
        </form>
      )}

      {/* TAB 2: MERI KHABAR DEKHO */}
      {activeTab === 'my_news' && (
        <div className="space-y-4">
          {myNews.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-sm text-neutral-600">
              Aapne abhi tak koi khabar nahi bheji hai.
            </div>
          ) : (
            myNews.map((item) => (
              <div
                key={item.newsId}
                className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-neutral-600">
                    <span className="font-bold text-neutral-900">{item.category}</span>
                    <span>·</span>
                    <span>
                      {item.gaon}, {item.district}, {item.state}
                    </span>
                    <span>·</span>
                    <span>{item.language}</span>
                  </div>
                  <h3 className="text-base font-bold text-neutral-950">
                    {item.heading}
                  </h3>
                  {item.rejectionReason && (
                    <p className="text-xs text-red-600 font-semibold">
                      Reject Wajah: {item.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  {item.status === 'approved' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                      APPROVED (LIVE)
                    </span>
                  )}
                  {item.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-100 text-neutral-950 text-xs font-bold">
                      <Clock className="w-4 h-4 text-yellow-700" />
                      PENDING APPROVAL
                    </span>
                  )}
                  {item.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold">
                      <XCircle className="w-4 h-4" />
                      REJECTED
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: MERA ID CARD */}
      {activeTab === 'id_card' && reporterCard && (
        <div className="space-y-4">
          <div className="flex justify-end no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Download / Print Press ID Card (PDF)
            </button>
          </div>

          <div className="max-w-md mx-auto bg-white border-2 border-neutral-950 rounded-2xl overflow-hidden shadow-lg print-only-card">
            <div className="bg-red-600 text-white px-5 py-3 flex items-center justify-between">
              <div className="font-display text-xl font-bold tracking-tight">
                News299wala PRESS ID
              </div>
              <ShieldCheck className="w-5 h-5" />
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <BrandLogo size="sm" />
                <span className="text-xs font-bold px-2.5 py-1 bg-neutral-950 text-white rounded">
                  {reporterCard.isStateHead ? 'STATE HEAD' : 'REPORTER'}
                </span>
              </div>

              <div className="flex items-center gap-4 border-y border-neutral-200 py-4">
                {reporterCard.photoUrl ? (
                  <img
                    src={reporterCard.photoUrl}
                    alt={reporterCard.name}
                    className="w-20 h-24 object-cover rounded-lg border border-neutral-300"
                  />
                ) : (
                  <div className="w-20 h-24 rounded-lg bg-neutral-100 border border-neutral-300 flex items-center justify-center text-xl font-bold text-neutral-500">
                    {reporterCard.name.charAt(0)}
                  </div>
                )}

                <div className="space-y-1 text-xs">
                  <div className="text-base font-bold text-neutral-950">
                    {reporterCard.name}
                  </div>
                  <div>
                    <strong>ID:</strong> {reporterCard.reporterId}
                  </div>
                  <div>
                    <strong>Gaon:</strong> {reporterCard.gaon}
                  </div>
                  <div>
                    <strong>District:</strong> {reporterCard.district}
                  </div>
                  <div>
                    <strong>State:</strong> {reporterCard.state}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="text-[11px] text-neutral-700 space-y-0.5">
                  <div className="font-bold text-neutral-950">
                    Authorized by: {CHANNEL_CONTACT.owner}
                  </div>
                  <div>Head Office: {CHANNEL_CONTACT.city}</div>
                  <div>Helpline: {CHANNEL_CONTACT.mobile}</div>
                  <div>{CHANNEL_CONTACT.handle}</div>
                </div>
                <QRCodeSVG
                  value={`https://news.299wala.com/verify/${reporterCard.reporterId}`}
                  size={68}
                />
              </div>
            </div>

            <div className="bg-neutral-950 text-white text-[11px] text-center py-2 font-semibold">
              {CHANNEL_CONTACT.tagline}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
