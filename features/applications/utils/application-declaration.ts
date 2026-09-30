/**
 * The accuracy and finality declaration a student accepts when applying.
 *
 * One definition, used by the application card (which renders `text`) and by
 * `applyToDrive` (which records `version` in the application's snapshot). If
 * the wording changes, bump `version`: a client still showing the old text is
 * then refused, and every snapshot says which declaration its student
 * accepted.
 */
export const APPLICATION_DECLARATION = {
  version: "2026-09-provisional-v2",
  text:
    "I confirm that my academic and profile details are accurate. I understand " +
    "that student-entered academic values may need department verification before final selection, and " +
    "this application cannot be edited or withdrawn once submitted.",
} as const;
