"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Nothing typed is lost to a message about one field.
 *
 * REACT EMPTIES AN UNCONTROLLED FORM once its action finishes, and it
 * does not ask whether the action succeeded: an order the server refused
 * for a bad postcode clears the name, the email, the phone number and
 * the address along with it. The visitor is then looking at a sentence
 * about one field and nine empty boxes, and the commonest response to
 * that is to leave.
 *
 * Preventing the default submit stops React handling the form, which is
 * enough for a refusal the BROWSER made — nothing is dispatched, so
 * nothing resets. It is not enough for one the SERVER made: the action
 * has run, and React clears the form behind the answer.
 *
 * So the values are remembered on their way out and put back when a
 * refusal comes in. Only into fields that are empty, so a correction
 * already typed is never overwritten, and only from the submission the
 * answer belongs to.
 *
 *   const form = useRef<HTMLFormElement>(null);
 *   const remember = useKeepTypedValues(form, Boolean(state.error ?? state.fieldErrors));
 *   // in onSubmit, before dispatching: remember(data)
 */
export function useKeepTypedValues(
  form: RefObject<HTMLFormElement | null>,
  refused: boolean,
) {
  const last = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    const values = last.current;
    if (!refused || !values || !form.current) return;

    for (const [name, value] of values) {
      const field = form.current.elements.namedItem(name);

      // `namedItem` hands back a RadioNodeList for a group, and a group
      // is a choice rather than something typed — React does not clear a
      // checked radio the way it clears a box with words in it.
      if (
        !(
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        )
      ) {
        continue;
      }

      if (field instanceof HTMLInputElement) {
        if (field.type === "checkbox" || field.type === "radio") continue;
        // A file input cannot be refilled from script at all, and must
        // not be: that is the browser refusing to let a page choose
        // somebody's files for them.
        if (field.type === "file") continue;
      }

      if (field.value === "") field.value = value;
    }
  }, [refused, form]);

  /** Call with the FormData being sent, before it goes. */
  return function remember(data: FormData) {
    const values = new Map<string, string>();
    for (const [name, value] of data.entries()) {
      if (typeof value === "string") values.set(name, value);
    }
    last.current = values;
  };
}
