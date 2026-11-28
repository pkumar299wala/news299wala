import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Headphones,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Newspaper,
  Pause,
  PhoneCall,
  Play,
  Printer,
  Tv,
  Users,
} from 'lucide-react';
import type {
  Advertisement,
  ChannelConfig,
  NewsArticle,
  PublicReporter,
  ShowItem,
} from '../types';
import { CHANNEL_CONTACT, getStateConfig } from '../data/statesAndTranslations';
import { VideoEmbedPlayer } from './VideoEmbedPlayer';
import { BrandLogo } from './BrandLogo';

interface PagesViewsProps {
  page: 'live' | 'reporters' | 'prachar' | 'epaper' | 'podcast' | 'contact';
  selectedState: string;
  news: NewsArticle[];
  reporters: PublicReporter[];
  shows: ShowItem[];
  channelConfig: ChannelConfig;
  preRollAd?: Advertisement | null;
  onAdClick?: (ad: Advertisement) => void;
  onAdView?: (ad: Advertisement) => void;
}

export const PagesViews: React.FC<PagesViewsProps> = ({
  page,
  selectedState,
  news,
  reporters,
  shows,
  channelConfig,
  preRollAd,
  onAdClick,
  onAdView,
}) => {
  const [playingPodcastId, setPlayingPodcastId] = useState<string | null>(null);
  const stateObj = getStateConfig(selectedState);

  const stateReporters =
    selectedState === 'All India'
      ? reporters.filter((r) => r.status === 'active')
      : reporters.filter(
          (r) => r.status === 'active' && r.state === selectedState
        );

  const togglePodcastRead = (article: NewsArticle) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (playingPodcastId === article.newsId) {
      setPlayingPodcastId(null);
      return;
    }
    const utter = new SpeechSynthesisUtterance(
      `${article.heading}. ${article.script.slice(0, 420)}`
    );
    utter.lang = 'hi-IN';
    utter.onend = () => setPlayingPodcastId(null);
    setPlayingPodcastId(article.newsId);
    window.speechSynthesis.speak(utter);
  };

  if (page === 'live') {
    return (
      <section className="max-w-7xl mx-auto px-4 py-6 space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-red-600 uppercase">
            <Tv className="w-4 h-4" />
            News299wala Live TV · {CHANNEL_CONTACT.handle}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950">
            {channelConfig.liveTitle}
          </h1>
        </div>

        <VideoEmbedPlayer
          videoUrl={channelConfig.liveYoutubeUrl}
          platform="youtube"
          title={channelConfig.liveTitle}
          preRollAd={preRollAd}
          onAdClick={onAdClick}
          onAdView={onAdView}
          isLiveChannel={channelConfig.isLive}
        />

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-neutral-950">
            Channel Special Shows
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {shows.map((sh) => (
              <div
                key={sh.showId}
                className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-red-600">{sh.state}</span>
                  <span className="text-neutral-600">{sh.scheduleLabel}</span>
                </div>
                <h3 className="text-lg font-bold text-neutral-950">{sh.title}</h3>
                <p className="text-sm text-neutral-600">{sh.subtitle}</p>
                <a
                  href={sh.videoUrl || CHANNEL_CONTACT.social.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-950 hover:bg-red-600 text-white text-xs font-bold transition-colors"
                >
                  <Play className="w-3.5 h-3.5" /> Show Dekhein
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (page === 'reporters') {
    return (
      <section className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-red-600 uppercase flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              {stateObj.nativeName} · Hamare Reporters
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950 mt-1">
              Ground Reporting Team ({stateReporters.length})
            </h1>
          </div>
          <a
            href={`https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent('Namaste, mujhe News299wala ka Reporter banna hai.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold"
          >
            Reporter Bano · WhatsApp {CHANNEL_CONTACT.mobile}
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stateReporters.map((rep) => (
            <div
              key={rep.reporterId}
              className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center gap-3">
                {rep.photoUrl ? (
                  <img
                    src={rep.photoUrl}
                    alt={rep.name}
                    className="w-14 h-14 rounded-full object-cover border border-neutral-200"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-neutral-950 text-white font-bold text-lg flex items-center justify-center">
                    {rep.name.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold text-red-600">
                    {rep.reporterId}
                  </div>
                  <h3 className="font-bold text-neutral-950">{rep.name}</h3>
                  {rep.isStateHead && (
                    <span className="text-[11px] font-bold text-neutral-700">
                      State Head
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-neutral-600 pt-2 border-t border-neutral-100">
                {rep.gaon}, {rep.district}, {rep.state} · {rep.language}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (page === 'prachar') {
    const waAdBook = `https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent('Namaste P. Kumar Ji, mujhe News299wala par apna Prachar / Ad lagwana hai.')}`;
    return (
      <section className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        <div className="bg-neutral-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-yellow-300 uppercase">
              <Megaphone className="w-4 h-4" />
              News299wala Prachar / Advertisement Booking
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              Apni Dukaan, School, Clinic ya Business ka Prachar Poore Pradesh mein Karein
            </h1>
            <p className="text-sm text-neutral-300">
              State-wise targeting · Video Pre-Roll, Top Banner, News ke Beech me, aur Sponsored News.
            </p>
          </div>
          <a
            href={waAdBook}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[52px] px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2 shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
            WhatsApp par Prachar Book Karo
          </a>
        </div>

        {/* Rate Card */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            { days: '7 Din Plan', price: '₹500', desc: 'Apne District / State me 7 din lagatar display + Call/WhatsApp button' },
            { days: '15 Din Plan', price: '₹900', desc: 'Popular plan · Top Banner + News ke Beech me placement' },
            { days: '30 Din Plan', price: '₹1,500', desc: 'Best Value · Full month state-wide branding + Video Pre-Roll' },
          ].map((plan) => (
            <div
              key={plan.days}
              className="bg-white border-2 border-neutral-200 rounded-2xl p-6 space-y-3"
            >
              <div className="text-xs font-bold text-red-600 uppercase">{plan.days}</div>
              <div className="text-3xl font-extrabold text-neutral-950 tabular-nums">
                {plan.price}
              </div>
              <p className="text-sm text-neutral-600">{plan.desc}</p>
              <a
                href={`https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent(`Mujhe ${plan.days} (${plan.price}) ka Prachar book karna hai.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center min-h-[44px] leading-[44px] rounded-xl bg-neutral-950 hover:bg-red-600 text-white font-bold text-sm transition-colors"
              >
                Book Now
              </a>
            </div>
          ))}
        </div>

        {/* UPI QR + Direct Contact */}
        <div className="bg-yellow-50 border border-yellow-300 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="bg-white p-3 rounded-xl border border-neutral-200 shrink-0">
              <QRCodeSVG
                value={`upi://pay?pa=${CHANNEL_CONTACT.upiId}&pn=News299wala&cu=INR`}
                size={112}
              />
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="font-bold text-neutral-950 text-base">
                Direct UPI Payment & Booking
              </div>
              <div>
                <strong>UPI ID:</strong> {CHANNEL_CONTACT.upiId}
              </div>
              <div>
                <strong>Mobile / WhatsApp:</strong> {CHANNEL_CONTACT.mobile}
              </div>
              <div>
                <strong>Email:</strong> {CHANNEL_CONTACT.email}
              </div>
            </div>
          </div>

          <a
            href={`tel:${CHANNEL_CONTACT.mobile}`}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-red-600 text-white font-bold text-sm inline-flex items-center gap-2 shrink-0"
          >
            <PhoneCall className="w-4 h-4" /> Call {CHANNEL_CONTACT.mobile}
          </a>
        </div>
      </section>
    );
  }

  if (page === 'epaper') {
    return (
      <section className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-4 border-neutral-950 pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <div className="text-xs font-bold text-red-600 uppercase flex items-center gap-1">
                <Newspaper className="w-4 h-4" />
                Daily ePaper · {stateObj.nativeName}
              </div>
              <div className="text-xs text-neutral-600">
                {new Date().toLocaleDateString('hi-IN', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-neutral-950 text-white text-xs font-bold inline-flex items-center gap-1.5 no-print"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF ePaper
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-neutral-200">
          {news.map((item) => (
            <article key={item.newsId} className="pt-4 md:pt-0 md:pl-6 first:pl-0 space-y-2">
              <div className="text-xs font-bold text-red-600">
                {item.category} · {item.gaon}, {item.district}
              </div>
              <h2 className="text-xl font-bold text-neutral-950 leading-snug">
                {item.heading}
              </h2>
              <p className="text-sm text-neutral-700 leading-relaxed">
                {item.script}
              </p>
              <div className="text-xs text-neutral-500 font-semibold">
                — {item.reporterName} ({item.reporterId})
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (page === 'podcast') {
    return (
      <section className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-bold text-red-600 uppercase flex items-center gap-1.5">
            <Headphones className="w-4 h-4" />
            News299wala Audio Podcast · {stateObj.nativeName}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950">
            Suniye Gaon-Shahar ki Khabrein (Audio Bulletin)
          </h1>
          <p className="text-sm text-neutral-600">
            Play button dabakar bina padhe poori khabar audio mein sunein.
          </p>
        </div>

        <div className="space-y-3">
          {news.map((item) => {
            const isPlaying = playingPodcastId === item.newsId;
            return (
              <div
                key={item.newsId}
                className="bg-white border border-neutral-200 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-red-600 font-bold">
                    {item.district} · {item.gaon}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-neutral-950 truncate">
                    {item.heading}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => togglePodcastRead(item)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 ${
                    isPlaying
                      ? 'bg-red-600 text-white'
                      : 'bg-neutral-950 text-white hover:bg-red-600'
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" /> Stop
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" /> Sunein
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // Contact Us page
  return (
    <section className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <BrandLogo size="lg" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950">
            Sampark Karein (Contact Us)
          </h1>
          <p className="text-sm text-neutral-600 mt-1">{CHANNEL_CONTACT.tagline}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-bold text-red-600 uppercase">Owner & Editor</div>
            <div className="font-bold text-base text-neutral-950">
              {CHANNEL_CONTACT.owner}
            </div>
            <div className="text-neutral-600 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-red-600" /> {CHANNEL_CONTACT.city}
            </div>
          </div>

          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-bold text-red-600 uppercase">
              Mobile / WhatsApp / Email
            </div>
            <div className="font-bold text-base text-neutral-950 flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-red-600" /> {CHANNEL_CONTACT.mobile}
            </div>
            <div className="text-neutral-600 flex items-center gap-1.5 break-all">
              <Mail className="w-4 h-4 text-red-600 shrink-0" /> {CHANNEL_CONTACT.email}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={`https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent('Namaste News299wala')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp {CHANNEL_CONTACT.mobile}
          </a>
          <a
            href={CHANNEL_CONTACT.social.youtube}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold"
          >
            YouTube {CHANNEL_CONTACT.handle}
          </a>
          <a
            href={CHANNEL_CONTACT.social.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold"
          >
            Facebook
          </a>
          <a
            href={CHANNEL_CONTACT.social.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold"
          >
            Instagram
          </a>
          <a
            href={CHANNEL_CONTACT.social.x}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-bold"
          >
            X (Twitter)
          </a>
        </div>
      </div>
    </section>
  );
};
