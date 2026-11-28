import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  MessageSquare,
  Send,
  Share2,
  ThumbsUp,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Advertisement, NewsArticle, NewsComment } from '../types';
import type { LocalizedStrings } from '../data/statesAndTranslations';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { VideoEmbedPlayer } from './VideoEmbedPlayer';

interface NewsReaderModalProps {
  article: NewsArticle | null;
  strings: LocalizedStrings;
  currentUser: User | null;
  preRollAd?: Advertisement | null;
  userVote?: 'yes' | 'no' | null;
  userLiked?: boolean;
  onClose: () => void;
  onLike: (article: NewsArticle) => void;
  onVote: (article: NewsArticle, choice: 'yes' | 'no') => void;
  onShare: (article: NewsArticle) => void;
  onRequireSignIn: () => Promise<void>;
  onAdClick?: (ad: Advertisement) => void;
  onAdView?: (ad: Advertisement) => void;
}

export const NewsReaderModal: React.FC<NewsReaderModalProps> = ({
  article,
  strings,
  currentUser,
  preRollAd,
  userVote,
  userLiked,
  onClose,
  onLike,
  onVote,
  onShare,
  onRequireSignIn,
  onAdClick,
  onAdView,
}) => {
  const [comments, setComments] = useState<NewsComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!article || article.isStarterSeed) {
      setComments([]);
      return;
    }

    const path = `news/${article.newsId}/comments`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NewsComment);
        setComments(list);
      },
      (err) => {
        console.warn('Comments listener error:', err);
      }
    );

    return () => unsub();
  }, [article]);

  if (!article) return null;

  const totalVotes = article.pollYesCount + article.pollNoCount;
  const yesPct =
    totalVotes > 0 ? Math.round((article.pollYesCount / totalVotes) * 100) : 50;
  const noPct = totalVotes > 0 ? 100 - yesPct : 50;

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;

    if (!currentUser) {
      await onRequireSignIn();
      return;
    }

    if (article.isStarterSeed) {
      setComments((prev) => [
        {
          commentId: `local-${Date.now()}`,
          newsId: article.newsId,
          authorUid: currentUser.uid,
          authorName: currentUser.displayName || 'Reader',
          text: trimmed,
        },
        ...prev,
      ]);
      setCommentText('');
      return;
    }

    setSubmitting(true);
    const commentId = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const path = `news/${article.newsId}/comments`;
    try {
      await setDoc(doc(db, path, commentId), {
        commentId,
        newsId: article.newsId,
        authorUid: currentUser.uid,
        authorName: currentUser.displayName || 'Pathak',
        text: trimmed.slice(0, 600),
        createdAt: serverTimestamp(),
      });
      setCommentText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full max-w-3xl h-full sm:h-auto sm:max-h-[92vh] sm:rounded-2xl overflow-y-auto flex flex-col">
        {/* Sticky modal header */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-neutral-200 px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="text-xs font-bold text-red-600 truncate">
            {article.state} · {article.district} · {article.gaon}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="min-h-[40px] min-w-[40px] rounded-lg bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
              <span className="font-bold text-red-600">{article.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-neutral-900">
                Reporter: {article.reporterName} ({article.reporterId})
              </span>
              <span aria-hidden="true">·</span>
              <span>Language: {article.language}</span>
            </div>

            <h2
              className="text-2xl sm:text-3xl font-bold text-neutral-950 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {article.heading}
            </h2>
          </div>

          {/* Media / Video Embed with Pre-Roll Ad */}
          {article.videoUrl && article.videoPlatform !== 'none' ? (
            <VideoEmbedPlayer
              videoUrl={article.videoUrl}
              platform={article.videoPlatform}
              fallbackImage={article.photoUrl}
              title={article.heading}
              preRollAd={preRollAd}
              onAdClick={onAdClick}
              onAdView={onAdView}
            />
          ) : article.photoUrl ? (
            <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100">
              <img
                src={article.photoUrl}
                alt={article.heading}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-cover"
              />
            </div>
          ) : null}

          {/* Full News Prose */}
          <div className="prose prose-neutral max-w-prose text-neutral-800 text-base sm:text-lg leading-relaxed whitespace-pre-line">
            {article.script}
          </div>

          {/* Poll */}
          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
            <p className="text-sm font-bold text-neutral-950">
              {article.pollQuestion || strings.pollPrompt}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={Boolean(userVote)}
                onClick={() => onVote(article, 'yes')}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold border flex items-center justify-between ${
                  userVote === 'yes'
                    ? 'bg-neutral-950 text-white border-neutral-950'
                    : 'bg-white text-neutral-900 border-neutral-300 hover:border-red-600'
                }`}
              >
                <span>{strings.pollYes}</span>
                <span className="tabular-nums">{yesPct}%</span>
              </button>
              <button
                type="button"
                disabled={Boolean(userVote)}
                onClick={() => onVote(article, 'no')}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold border flex items-center justify-between ${
                  userVote === 'no'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-neutral-900 border-neutral-300 hover:border-red-600'
                }`}
              >
                <span>{strings.pollNo}</span>
                <span className="tabular-nums">{noPct}%</span>
              </button>
            </div>
          </div>

          {/* Like + Share Bar */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => onLike(article)}
              className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm font-bold inline-flex items-center gap-2 ${
                userLiked
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-500'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              Like ({article.likesCount})
            </button>

            <button
              type="button"
              onClick={() => onShare(article)}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp / Share
            </button>
          </div>

          {/* Comments Section */}
          <div className="pt-4 border-t border-neutral-200 space-y-4">
            <h3 className="text-base font-bold text-neutral-950 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-red-600" />
              Public Rai / Comments ({comments.length})
            </h3>

            <form onSubmit={handlePostComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  currentUser
                    ? 'Apni rai likhein...'
                    : 'Comment likhne ke liye Sign In karein...'
                }
                maxLength={600}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-red-600"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                Bhejo
              </button>
            </form>

            <div className="space-y-3">
              {comments.map((cmt) => (
                <div
                  key={cmt.commentId}
                  className="bg-neutral-50 border border-neutral-200 rounded-lg p-3.5"
                >
                  <div className="text-xs font-bold text-neutral-900">
                    {cmt.authorName}
                  </div>
                  <p className="text-sm text-neutral-700 mt-1">{cmt.text}</p>
                </div>
              ))}
              {comments.length === 0 && (
                <p className="text-xs text-neutral-500">
                  Abhi koi comment nahi hai. Sabse pehle apni rai dein.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
