import { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../../services/api';
import type { FeedbackItem, TranscriptMessage } from '../types/dashboard';

const DEFAULT_TRANSCRIPT: TranscriptMessage[] = [
  {
    id: 't-1',
    sender: 'customer',
    text: 'Hi! Can I order something spicy and vegetarian?',
    timestamp: '7:12 PM',
  },
  {
    id: 't-2',
    sender: 'bot',
    text: 'Of course! I recommend our Paneer Tikka Platter ($14) with Garlic Naan. Would you like me to place that for dine-in or takeaway?',
    timestamp: '7:12 PM',
  },
  {
    id: 't-3',
    sender: 'customer',
    text: 'Takeaway please, and add a Mango Lassi.',
    timestamp: '7:13 PM',
  },
  {
    id: 't-4',
    sender: 'bot',
    text: 'Confirmed! Order #ORD-1046 has been sent to the kitchen. We will ping you when it is ready.',
    timestamp: '7:13 PM',
  },
];

const EXTRA_DEMO_FEEDBACK: FeedbackItem[] = [
  {
    id: 3,
    orderId: 'ORD-1042',
    customerPhone: '+977 9841223344',
    username: 'Rohan Thapa',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    feedbackText:
      'Garlic Naan arrived slightly lukewarm during the dinner rush, though the curry was flavorful.',
    rating: 3,
    category: 'Packaging & Temp',
    createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    transcript: DEFAULT_TRANSCRIPT,
  },
];

export function useFeedback(restaurantId: number | string) {
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .getFeedback(restaurantId)
      .then((items) => {
        if (!active) return;
        const enriched: FeedbackItem[] = (items as FeedbackItem[]).map((f, idx) => ({
          ...f,
          orderId: f.orderId || `ORD-${1048 - idx}`,
          customerPhone: f.customerPhone || '+977 9801122334',
          transcript: f.transcript || DEFAULT_TRANSCRIPT,
        }));
        const hasLowRating = enriched.some((f) => f.rating <= 3);
        setFeedbackList(
          hasLowRating ? enriched : [...enriched, ...EXTRA_DEMO_FEEDBACK],
        );
      })
      .catch(() => {
        if (active) setFeedbackList(EXTRA_DEMO_FEEDBACK);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [restaurantId]);

  const replyViaWhatsApp = useCallback(
    async (feedbackId: number | string, phone: string, message: string) => {
      await api.replyToFeedback(feedbackId, message);
      try {
        await api.sendWhatsAppMessage(phone, message);
      } catch {
        // Never block UI on socket offline
      }
      setFeedbackList((prev) =>
        prev.map((f) =>
          String(f.id) === String(feedbackId) ? { ...f, reply: message } : f,
        ),
      );
    },
    [],
  );

  const summary = useMemo(() => {
    const total = feedbackList.length;
    if (total === 0) {
      return {
        averageRating: 0,
        totalReviews: 0,
        positivePct: 0,
        neutralPct: 0,
        negativePct: 0,
      };
    }
    const avg =
      feedbackList.reduce((sum, f) => sum + Number(f.rating || 0), 0) / total;
    const positive = feedbackList.filter((f) => f.rating >= 4).length;
    const neutral = feedbackList.filter((f) => f.rating === 3).length;
    const negative = feedbackList.filter((f) => f.rating <= 2).length;

    return {
      averageRating: Number(avg.toFixed(1)),
      totalReviews: total,
      positivePct: Math.round((positive / total) * 100),
      neutralPct: Math.round((neutral / total) * 100),
      negativePct: Math.round((negative / total) * 100),
    };
  }, [feedbackList]);

  return {
    feedbackList,
    loading,
    summary,
    replyViaWhatsApp,
  };
}
