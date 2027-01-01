/**
 * The look of the directory blocks (app card, listing editor, compare table) as CSS variables with the kit values as
 * fallbacks. Set any of them on a parent to restyle all three at once; colours that are not listed come from the theme
 * tokens (--card, --border, --foreground, --muted-foreground, --background), and the font is inherited. The radii fall
 * back to the kit style tokens (--radius-2xl as cards use, --kn-radius-control as a data-kn-style preset sets), so a
 * style preset restyles these blocks with no extra variable.
 *
 *   --kn-dir-radius          surfaces: a card, the table frame                  var(--radius-2xl), else 1rem
 *   --kn-dir-control-radius  rows and list items: a hover fill, a side list item var(--kn-radius-control), else 10px
 *   --kn-dir-icon-radius     the initials tile of an app without an icon        22%
 *   --kn-dir-accent          trust and links: the pick seal, items in the bar   var(--kn-accent), else indigo
 *   --kn-dir-positive        good news: a deal, a done section                  emerald
 *   --kn-dir-title           an app name                                        15px
 *   --kn-dir-heading         a section heading                                  19px
 *   --kn-dir-text            body text                                          13px
 *   --kn-dir-meta            meta text: category, price, counts                 12.5px
 *   --kn-dir-title-weight    names and headings                                 600
 */

export const DIR_RADIUS = "rounded-[var(--kn-dir-radius,var(--radius-2xl,1rem))]";
export const DIR_CONTROL_RADIUS = "rounded-[var(--kn-dir-control-radius,var(--kn-radius-control,10px))]";
/** The picture inside a boxed picture card: concentric with the card at an 8px inset, never under 2px. */
export const DIR_INSET_RADIUS = "rounded-[max(2px,calc(var(--kn-dir-radius,var(--radius-2xl,1rem))-8px))]";
export const DIR_ICON_RADIUS = "rounded-[var(--kn-dir-icon-radius,22%)]";

export const DIR_ACCENT_INK = "text-[color:var(--kn-dir-accent,var(--kn-accent,var(--color-indigo-600)))] dark:text-[color:var(--kn-dir-accent,var(--kn-accent,var(--color-indigo-400)))]";
/** A positive tag: a 12% tint of the colour with its ink, as the kit status badges do. */
export const DIR_POSITIVE_TAG =
  "bg-[color:color-mix(in_srgb,var(--kn-dir-positive,var(--color-emerald-500))_12%,transparent)] text-[color:var(--kn-dir-positive,var(--color-emerald-700))] dark:text-[color:var(--kn-dir-positive,var(--color-emerald-300))]";
export const DIR_POSITIVE_FILL = "bg-[color:var(--kn-dir-positive,var(--color-emerald-600))] text-[color:var(--background,white)]";

export const DIR_TITLE = "text-[length:var(--kn-dir-title,15px)] [font-weight:var(--kn-dir-title-weight,600)]";
export const DIR_HEADING = "text-[length:var(--kn-dir-heading,19px)] [font-weight:var(--kn-dir-title-weight,600)]";
export const DIR_TEXT = "text-[length:var(--kn-dir-text,13px)]";
export const DIR_META = "text-[length:var(--kn-dir-meta,12.5px)]";
