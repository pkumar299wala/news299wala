import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, Volume2, X } from 'lucide-react';
import type { Advertisement, VideoPlatform } from '../types';
import { CHANNEL_CONTACT } from '../data/statesAndTranslations';

interface VideoEmbedPlayerProps {
  videoUrl?: string;
  platform?: VideoPlatform;
  fallbackImage?: string;
  title: string;
  preRollAd?: Advertisement | null;
  onAdClick?: (ad: Advertisement) => void;
  onAdView?: (ad: Advertisement) => void;
  isLiveChannel?: boolean;
}

export function detectPlatform(url?: string): VideoPlatform {
  if (!url) return 'none';
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('facebook.com') || lower.includes('fb.watch')) return 'facebook';
  if (lower.includes('instagram.com')) return 'instagram';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'x';
  return 'none';
}

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    if (url.includes('youtube.com/@')) {
      return null;
    }
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    const v = u.searchParams.get('v');
    if (v) return `https://www.youtube.com/embed/${v}?rel=0`;
    if (u.pathname.includes('/shorts/')) {
      const id = u.pathname.split('/shorts/')[1]?.split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (u.pathname.includes('/live/')) {
      const id = u.pathname.split('/live/')[1]?.split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (u.pathname.includes('/embed/')) {
      return url;
    }
    return null;
  } catch {
    return null;
  }
}

export const VideoEmbedPlayer: React.FC<VideoEmbedPlayerProps> = ({
  videoUrl,
  platform,
  fallbackImage,
  title,
  preRollAd,
  onAdClick,
  onAdView,
  isLiveChannel = false,
}) => {
  const [hasStarted, setHasStarted] = useState(false);
  const [adActive, setAdActive] = useState(false);
  const [adSecondsLeft, setAdSecondsLeft] = useState(10);

  const effectivePlatform = platform && platform !== 'none' ? platform : detectPlatform(videoUrl);
  const ytEmbed =
    effectivePlatform === 'youtube' && videoUrl ? getYouTubeEmbedUrl(videoUrl) : null;

  useEffect(() => {
    if (!adActive) return;
    const timer = window.setInterval(() => {
      setAdSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setAdActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [adActive]);

  const handlePlayClick = () => {
    setHasStarted(true);
    if (preRollAd) {
      setAdSecondsLeft(10);
      setAdActive(true);
      onAdView?.(preRollAd);
    }
  };

  const canSkip = adSecondsLeft <= 5;

  const getAdActionUrl = (ad: Advertisement) => {
    if (ad.ctaType === 'call') return `tel:${ad.ctaPhone || CHANNEL_CONTACT.mobile}`;
    if (ad.ctaType === 'whatsapp') {
      const phone = (ad.ctaPhone || CHANNEL_CONTACT.mobile).replace(/\D/g, '');
      const fullPhone = phone.length === 10 ? `91${phone}` : phone;
      return `https://wa.me/${fullPhone}?text=${encodeURIComponent(`Namaste, maine News299wala par "${ad.title}" ad dekha.`)}`;
    }
    return ad.ctaLink || CHANNEL_CONTACT.social.youtube;
  };

  if (adActive && preRollAd) {
    return (
      <div className="relative aspect-video w-full bg-neutral-950 rounded-xl overflow-hidden border border-neutral-800">
        {preRollAd.mediaUrl && preRollAd.mediaType === 'video' ? (
          <video
            src={preRollAd.mediaUrl}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
        ) : preRollAd.mediaUrl ? (
          <img
            src={preRollAd.mediaUrl}
            alt={preRollAd.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-85"
          />
        ) : (
          <div className="w-full h-full bg-neutral-900 flex items-center justify-center p-6 text-center">
            <div>
              <p className="text-yellow-300 text-xs font-bold uppercase tracking-wider mb-2">
                Prachar / Sponsored Pre-Roll
              </p>
              <h4 className="text-white text-xl font-bold">{preRollAd.title}</h4>
              <p className="text-neutral-300 text-sm mt-1">{preRollAd.businessName}</p>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/60 flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded bg-yellow-200 text-neutral-950 text-xs font-bold">
              Sponsored Ad · {adSecondsLeft}s
            </span>
            {canSkip ? (
              <button
                type="button"
                onClick={() => setAdActive(false)}
                className="px-3 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-bold hover:bg-neutral-100 flex items-center gap-1"
              >
                Skip Ad <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-lg bg-black/70 text-neutral-200 text-xs font-medium">
                Skip in {adSecondsLeft - 5}s
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="max-w-md">
              <p className="text-xs text-yellow-200 font-semibold">{preRollAd.businessName}</p>
              <p className="text-white font-bold text-sm sm:text-base line-clamp-2">
                {preRollAd.title}
              </p>
            </div>
            <a
              href={getAdActionUrl(preRollAd)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onAdClick?.(preRollAd)}
              className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 whitespace-nowrap"
            >
              {preRollAd.ctaType === 'call'
                ? `Call ${preRollAd.ctaPhone || CHANNEL_CONTACT.mobile}`
                : preRollAd.ctaType === 'whatsapp'
                  ? 'WhatsApp Karo'
                  : 'Website Kholo'}
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!hasStarted) {
    return (
      <div className="relative aspect-video w-full bg-neutral-950 rounded-xl overflow-hidden group border border-neutral-200">
        <img
          src={fallbackImage || '/src/assets/images/news_live_studio_1795887937607.jpg'}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-90 group-hover:scale-[1.01] transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20 flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            {isLiveChannel ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 text-white text-xs font-bold tracking-wide">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                LIVE · @news299wala
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded bg-black/75 text-white text-xs font-semibold uppercase">
                {effectivePlatform !== 'none' ? effectivePlatform : 'News299wala Video'}
              </span>
            )}
            <span className="text-white/80 text-xs flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              {preRollAd ? '10s Pre-Roll Ad' : 'HD Stream'}
            </span>
          </div>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={handlePlayClick}
              aria-label={`Play ${title}`}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
            >
              <Play className="w-7 h-7 fill-current ml-1" />
            </button>
          </div>

          <div className="text-white text-sm font-semibold line-clamp-1">
            {title}
          </div>
        </div>
      </div>
    );
  }

  if (ytEmbed) {
    return (
      <div className="relative aspect-video w-full bg-black rounded-xl overflow-hidden border border-neutral-200">
        <iframe
          src={ytEmbed}
          title={title}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  if (effectivePlatform === 'facebook' && videoUrl) {
    const encoded = encodeURIComponent(videoUrl);
    return (
      <div className="relative aspect-video w-full bg-black rounded-xl overflow-hidden border border-neutral-200">
        <iframe
          src={`https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false`}
          title={title}
          className="w-full h-full"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full bg-neutral-950 rounded-xl overflow-hidden border border-neutral-200 flex flex-col items-center justify-center p-6 text-center text-white">
      <img
        src={fallbackImage || '/src/assets/images/news_live_studio_1795887937607.jpg'}
        alt={title}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-30"
      />
      <div className="relative z-10 max-w-md space-y-3">
        <span className="inline-block px-2.5 py-1 rounded bg-red-600 text-white text-xs font-bold">
          {isLiveChannel ? 'News299wala YouTube LIVE' : `${effectivePlatform.toUpperCase()} Video`}
        </span>
        <h4 className="text-base sm:text-lg font-bold">{title}</h4>
        <p className="text-xs text-neutral-300">
          Live Broadcast & Reels sidha @news299wala channel par dekhein
        </p>
        <a
          href={videoUrl || CHANNEL_CONTACT.social.youtube}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors"
        >
          YouTube / Video Kholo <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
};
