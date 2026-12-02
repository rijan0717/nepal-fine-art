-- Make `medium` translatable, matching every other content field.
--
-- Written as a RENAME rather than the DROP + ADD that `migrate diff`
-- generates. The generated form is destructive: it would discard the medium
-- recorded against every existing artwork. A rename carries those values into
-- the English column, which is the documented fallback, and leaves Nepali to
-- be filled in through the translation queue.

ALTER TABLE "Artwork" RENAME COLUMN "medium" TO "mediumEn";

ALTER TABLE "Artwork" ADD COLUMN "mediumNe" TEXT;
