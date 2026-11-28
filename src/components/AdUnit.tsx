import React from 'react';
import { ExternalLink, Megaphone, MessageCircle, PhoneCall } from 'lucide-react';
import type { Advertisement } from '../types';
import { CHANNEL_CONTACT } from '../data/statesAndTranslations';

interface AdUnitProps {
  ad: Advertisement;
  variant: 'top_banner' | 'in_feed' | 'sidebar' | 'sponsored_news';
  onAdClick?: (ad: Advertisement) => void;
  bookAdText?: string;
}

export const AdUnit: React.FC<AdUnitProps> = ({
  ad,
  variant,
  onAdClick,
  bookAdText = 'Prachar Lagwaye? Yahan Click Karein - 9050354081',
}) => {
  const getCtaUrl = () => {
    if (ad.ctaType === 'call') {
      return `tel:${ad.ctaPhone || CHANNEL_CONTACT.mobile}`;
    }
    if (ad.ctaType === 'whatsapp') {
      const num = (ad.ctaPhone || CHANNEL_CONTACT.mobile).replace(/\D/g, '');
      const fullNum = num.length === 10 ? `91${num}` : num;
      return `https://wa.me/${fullNum}?text=${encodeURIComponent(`Namaste, News299wala par aapka prachar "${ad.title}" dekha.`)}`;
    }
    return ad.ctaLink || `https://wa.me/${CHANNEL_CONTACT.whatsappIntl}`;
  };

  const getCtaLabel = () => {
    if (ad.ctaType === 'call') return `Call Karo - ${ad.ctaPhone || CHANNEL_CONTACT.mobile}`;
    if (ad.ctaType === 'whatsapp') return 'WhatsApp Karo';
    return 'Website Kholo';
  };

  const bookWhatsAppUrl = `https://wa.me/${CHANNEL_CONTACT.whatsappIntl}?text=${encodeURIComponent('Mujhe Prachar lagwana hai')}`;

  if (variant === 'top_banner') {
    return (
      <div className="bg-neutral-950 text-white rounded-xl overflow-hidden border border-neutral-800">
        <div className="p-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            {ad.mediaUrl ? (
              <img
                src={ad.mediaUrl}
                alt={ad.businessName}
                referrerPolicy="no-referrer"
                className="w-16 h-12 rounded-lg object-cover shrink-0 border border-neutral-700"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
                <Megaphone className="w-6 h-6 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-yellow-200 text-neutral-950 font-bold">
                  Sponsored / Prachar
                </span>
                <span className="text-neutral-300 truncate">{ad.businessName}</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-white mt-1 line-clamp-2">
                {ad.title}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={getCtaUrl()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onAdClick?.(ad)}
              className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {ad.ctaType === 'call' && <PhoneCall className="w-4 h-4" />}
              {ad.ctaType === 'whatsapp' && <MessageCircle className="w-4 h-4" />}
              {ad.ctaType === 'website' && <ExternalLink className="w-4 h-4" />}
              {getCtaLabel()}
            </a>
          </div>
        </div>
        <div className="bg-yellow-100 text-neutral-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between border-t border-yellow-200">
          <a
            href={bookWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline flex items-center gap-1.5"
          >
            <Megaphone className="w-3.5 h-3.5 text-red-600" />
            {bookAdText}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div className="bg-yellow-100 px-4 py-1.5 flex items-center justify-between border-b border-yellow-200">
        <span className="text-xs font-bold text-neutral-900">
          Sponsored / Prachar · {ad.businessName}
        </span>
        <span className="text-[11px] font-medium text-neutral-700">{ad.state}</span>
      </div>

      <div className={variant === 'sidebar' ? 'p-4 space-y-3' : 'p-4 sm:p-5 flex flex-col sm:flex-row gap-4'}>
        {ad.mediaUrl && (
          <div className={variant === 'sidebar' ? 'aspect-[4/3] w-full rounded-lg overflow-hidden bg-neutral-100' : 'sm:w-52 aspect-[4/3] rounded-lg overflow-hidden bg-neutral-100 shrink-0'}>
            {ad.mediaType === 'video' ? (
              <video
                src={ad.mediaUrl}
                controls
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={ad.mediaUrl}
                alt={ad.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>
        )}

        <div className="flex flex-col justify-between flex-1 gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-neutral-950 leading-snug">
              {ad.title}
            </h3>
            <p className="text-xs text-neutral-600 mt-1">
              Verified Local Business · {ad.businessName}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
            <a
              href={getCtaUrl()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onAdClick?.(ad)}
              className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              {ad.ctaType === 'call' && <PhoneCall className="w-4 h-4" />}
              {ad.ctaType === 'whatsapp' && <MessageCircle className="w-4 h-4" />}
              {ad.ctaType === 'website' && <ExternalLink className="w-4 h-4" />}
              {getCtaLabel()}
            </a>

            <a
              href={bookWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-neutral-700 hover:text-red-600 underline-offset-2 hover:underline"
            >
              {bookAdText}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
