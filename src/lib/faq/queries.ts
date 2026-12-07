import "server-only";
import { cacheTag, cacheLife } from "next/cache";
import { connectDb, Faq } from "@/lib/db";
import { FALLBACK_FAQS } from "./fallback";
import type { Locale } from "@/i18n/routing";

/**
 * Reading the FAQ.
 *
 * THE FALLBACK IS NOT DECORATION. These answers were a constant in the
 * page until now, and a deploy that moves them into the database on an
 * environment where nobody has run the seed would otherwise ship an
 * empty FAQ page — on the content most likely to be quoted by a search
 * engine. When the collection is empty, the built-in list is served, so
 * the page is never blank and the admin screen says where the content
 * is coming from.
 */

export const FAQ_TAG = "faq";

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Published questions, localised, in editorial order. */
export async function listFaqs(locale: Locale): Promise<FaqItem[]> {
  "use cache";
  cacheTag(FAQ_TAG);
  cacheLife("hours");

  await connectDb();
  const docs = await Faq.find({ published: true })
    .select("questionEn questionNe answerEn answerNe position")
    .sort({ position: 1, createdAt: 1 })
    .lean();

  if (docs.length === 0) return fallbackFor(locale);

  return docs.map((doc: any) => ({
    id: String(doc._id),
    // Falls back to English per FIELD, not per record: a question
    // translated but with an untranslated answer should still show the
    // Nepali question.
    question: (locale === "ne" && doc.questionNe) || doc.questionEn,
    answer: (locale === "ne" && doc.answerNe) || doc.answerEn,
  }));
}

/** True when nothing has been written to the database yet — the admin
 *  screen says so rather than looking like an empty page. */
export async function faqIsSeeded(): Promise<boolean> {
  await connectDb();
  return (await Faq.countDocuments({})) > 0;
}

export type AdminFaq = {
  id: string;
  questionEn: string;
  questionNe: string;
  answerEn: string;
  answerNe: string;
  position: number;
  published: boolean;
};

/**
 * Every question, including unpublished ones, for the admin list.
 *
 * Uncached: an editor who saves and sees the old list is an editor who
 * saves again.
 */
export async function listFaqsForAdmin(): Promise<AdminFaq[]> {
  await connectDb();
  const docs = await Faq.find({})
    .sort({ position: 1, createdAt: 1 })
    .lean();

  return docs.map((doc: any) => ({
    id: String(doc._id),
    questionEn: doc.questionEn ?? "",
    questionNe: doc.questionNe ?? "",
    answerEn: doc.answerEn ?? "",
    answerNe: doc.answerNe ?? "",
    position: doc.position ?? 0,
    published: doc.published !== false,
  }));
}

function fallbackFor(locale: Locale): FaqItem[] {
  return FALLBACK_FAQS[locale].map((item, i) => ({
    id: `builtin-${i}`,
    question: item.q,
    answer: item.a,
  }));
}
