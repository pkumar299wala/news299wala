import React from 'react';
import {
  MessageSquare,
  Share2,
  ThumbsUp,
  Video,
} from 'lucide-react';
import type { Advertisement, NewsArticle } from '../types';
import type { LocalizedStrings } from '../data/statesAndTranslations';

interface NewsCardProps {
  article: NewsArticle;
  strings: LocalizedStrings;
  userVote?: 'yes' | 'no' | null;
  userLiked?: boolean;
  onReadMore: (article: NewsArticle) => void;
  onLike: (article: NewsArticle) => void;
  onVote: (article: NewsArticle, choice: 'yes' | 'no') => void;
  onShare: (article: NewsArticle) => void;
  preRollAd?: Advertisement | null;
}

export const NewsCard: React.FC<NewsCardProps> = ({
  article,
  strings,
  userVote,
  userLiked,
  onReadMore,
  onLike,
  onVote,
  onShare,
}) => {
  const totalVotes = article.pollYesCount + article.pollNoCount;
  const yesPct =
    totalVotes > 0 ? Math.round((article.pollYesCount / totalVotes) * 100) : 50;
  const noPct = totalVotes > 0 ? 100 - yesPct : 50;

  return (
    <article className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
      <div>
        <button
          type="button"
          onClick={() => onReadMore(article)}
          className="w-full text-left block relative aspect-[16/9] bg-neutral-100 overflow-hidden group"
        >
          {article.photoUrl ? (
            <img
              src={article.photoUrl}
              alt={article.heading}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-neutral-950 flex flex-col items-center justify-center p-6 text-center">
              <span className="text-red-500 font-display text-2xl font-bold tracking-tight">
                News299wala
              </span>
              <span className="text-neutral-300 text-xs mt-1">
                {article.gaon} · {article.district}
              </span>
            </div>
          )}

          {article.videoUrl && article.videoPlatform !== 'none' && (
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-black/80 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-red-500" />
              Video
            </span>
          )}
        </button>

        <div className="p-5 space-y-3">
          {/* Clean unboxed metadata with typographic separators */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-600">
            <span className="font-bold text-red-600">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-neutral-900">
              {article.reporterName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {article.gaon}, {article.district}, {article.state}
            </span>
          </div>

          <h3
            onClick={() => onReadMore(article)}
            className="text-lg sm:text-xl font-bold text-neutral-950 leading-snug cursor-pointer hover:text-red-600 transition-colors"
            style={{ textWrap: 'balance' }}
          >
            {article.heading}
          </h3>

          <p className="text-sm text-neutral-700 leading-relaxed line-clamp-2">
            {article.script}
          </p>
        </div>
      </div>

      <div className="px-5 pb-5 space-y-4">
        {/* Inline Poll: Sahmat hain? Haan / Nahi */}
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-neutral-900">
            {article.pollQuestion || strings.pollPrompt}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={Boolean(userVote)}
              onClick={() => onVote(article, 'yes')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center justify-between ${
                userVote === 'yes'
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-900 border-neutral-300 hover:border-red-600 disabled:opacity-75'
              }`}
            >
              <span>{strings.pollYes}</span>
              <span className="tabular-nums">{yesPct}%</span>
            </button>
            <button
              type="button"
              disabled={Boolean(userVote)}
              onClick={() => onVote(article, 'no')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center justify-between ${
                userVote === 'no'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white text-neutral-900 border-neutral-300 hover:border-red-600 disabled:opacity-75'
              }`}
            >
              <span>{strings.pollNo}</span>
              <span className="tabular-nums">{noPct}%</span>
            </button>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={() => onReadMore(article)}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
          >
            {strings.readFullNews}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onLike(article)}
              aria-label="Like news"
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                userLiked
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span className="tabular-nums">{article.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onReadMore(article)}
              aria-label="Comments"
              className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-200 text-neutral-700 hover:border-neutral-400 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onShare(article)}
              aria-label="Share news"
              className="min-h-[44px] px-3 py-2 rounded-lg border border-neutral-200 text-neutral-700 hover:border-neutral-400 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
