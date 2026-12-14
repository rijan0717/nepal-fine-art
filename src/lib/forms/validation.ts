"use client";

import { useState } from "react";
import { isValidNepaliPhone } from "@/lib/shipping/nepal";
import { looksLikePhoneNumber } from "./phone";

/**
 * In-page validation, in one place.
 *
 * WHY NOT THE BROWSER'S OWN. `required` and `type="email"` give you
 * "Please enter an email address." in a black bubble that is unstyled,
 * untranslated, gone on the next click, shown one field at a time, and
 * invisible to a screen reader that is not focused on that input. It
 * also names neither the field nor what to do about it. Every form on
 * this site therefore carries `noValidate` and checks itself.
 *
 * WHY NOT ONLY THE SERVER. The server still has the last word — these
 * rules deliberately mirror the zod schemas rather than replace them,
 * because nothing in a browser is a guarantee. What this adds is that a
 * visitor who mistypes an address is told so before they wait for a
 * round trip and before the form comes back at them.
 *
 * The messages are passed in by the caller, already translated. A rule
 * that carried its own English string would be the one piece of the
 * page that does not speak Nepali.
 */

/** Returns a message when the value is wrong, or null when it is fine. */
export type Rule = (value: string) => string | null;

export function required(message: string): Rule {
  return (value) => (value.trim() ? null : message);
}

/**
 * Deliberately loose.
 *
 * The exhaustive address pattern rejects things that are perfectly
 * deliverable, and no pattern can tell you whether an address exists.
 * What is worth catching here is the missing @ and the missing dot; the
 * confirmation email is the real proof either way.
 */
export function email(message: string): Rule {
  return (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : message;
}

export function minLength(length: number, message: string): Rule {
  return (value) => (value.trim().length >= length ? null : message);
}

export function maxLength(length: number, message: string): Rule {
  return (value) => (value.trim().length <= length ? null : message);
}

/** A Nepali mobile or landline. Shares the shop's one definition. */
export function nepaliPhone(message: string): Rule {
  return (value) => (isValidNepaliPhone(value.trim()) ? null : message);
}

/**
 * A number somebody can be rung on, wherever they are.
 *
 * The test itself lives in `./phone`, which the enquiry action on the
 * server imports too — see the note there on why this is not the
 * Nepali rule, and why it is not in this file.
 */
export function phoneNumber(message: string): Rule {
  return (value) => (looksLikePhoneNumber(value.trim()) ? null : message);
}

/** Only checks a value that is there: for a field that is optional but,
 *  once filled in, has to be right. */
export function optional(rule: Rule): Rule {
  return (value) => (value.trim() ? rule(value) : null);
}

export function pattern(expression: RegExp, message: string): Rule {
  return (value) => (expression.test(value.trim()) ? null : message);
}

/**
 * A sum of money somebody is offering to pay.
 *
 * `type="number"` with `min="1"` is not a check: a minus sign can be
 * typed into it, pasted into it, or left there by a browser that does
 * not enforce `min` until its own validation runs — which `noValidate`
 * has turned off. The server already refuses anything at or below zero,
 * but it refuses it SILENTLY, by treating the field as not filled in:
 * the enquiry arrives with no offer attached and the sender is never
 * told their figure was dropped.
 */
export function positiveAmount(message: string): Rule {
  return (value) => {
    const amount = Number(value.trim());
    return Number.isFinite(amount) && amount > 0 ? null : message;
  };
}

/**
 * The first thing wrong with a value, or null.
 *
 * First, not all: a field with three complaints under it is a field
 * nobody reads. The rules are listed in the order they should be said.
 */
export function firstProblem(rules: Rule[], value: string): string | null {
  for (const rule of rules) {
    const problem = rule(value);
    if (problem) return problem;
  }
  return null;
}

export type FieldErrors = Record<string, string[]>;

/**
 * The state every form keeps about what is wrong with it.
 *
 * `rules` is keyed by the input's `name`, and the ORDER of its keys is
 * the order of the form, so "focus the first thing that is wrong" means
 * the first one down the page.
 *
 * `ids` maps a name to the id of its input, for that focus. A name with
 * no entry is simply not focused, which is right for a group of radios
 * or anything else without a single element to land on.
 */
export function useFieldErrors(
  rules: Record<string, Rule[]>,
  ids: Record<string, string> = {},
) {
  const [errors, setErrors] = useState<FieldErrors>({});

  function clear(name: string) {
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function check(name: string, value: string) {
    const problem = rules[name] ? firstProblem(rules[name], value) : null;
    setErrors((current) => {
      const next = { ...current };
      if (problem) next[name] = [problem];
      else delete next[name];
      return next;
    });
    return problem;
  }

  /**
   * A field left empty on the way past is not yet a mistake — someone
   * tabbing through a form to see what it asks for should not be
   * scolded for arriving. Something wrong typed INTO it is, and so is a
   * field a failed submit has already flagged: that one is re-checked
   * as it is left, so its message goes the moment it stops being true.
   */
  function handleBlur(name: string, value: string) {
    if (!value.trim() && !errors[name]) return;
    check(name, value);
  }

  /** Every rule against a submitted form. Returns what is wrong. */
  function checkAll(data: FormData): FieldErrors {
    const problems: FieldErrors = {};
    for (const name of Object.keys(rules)) {
      const problem = firstProblem(
        rules[name],
        String(data.get(name) ?? ""),
      );
      if (problem) problems[name] = [problem];
    }
    return problems;
  }

  /**
   * Checks, shows and focuses in one call, and answers the only question
   * the caller has: may this be sent?
   */
  function passes(data: FormData): boolean {
    const problems = checkAll(data);
    setErrors(problems);

    const firstBad = Object.keys(rules).find((name) => problems[name]);
    if (firstBad && ids[firstBad] && typeof document !== "undefined") {
      document.getElementById(ids[firstBad])?.focus();
    }

    return !firstBad;
  }

  return { errors, setErrors, check, checkAll, clear, handleBlur, passes };
}
