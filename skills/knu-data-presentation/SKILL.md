---
name: knu-data-presentation
description: Present numbers, currencies, dates, and measurements with consistent precision, locale-aware formatting, and readable visual hierarchy. Use when building dashboards, billing views, analytics, or transaction tables.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Data Presentation

Start by reading the API schema and the existing locale provider. Identify the unit, precision, sign convention, currency, and time zone for each column. Ask about ambiguous fields before changing their meaning.

## Trace one record through the UI

For a payment of 1234.50 USD, keep the amount and ISO currency together. A German viewer should see German separators and the same USD amount. A Japanese viewer still sees USD cents. Only a JPY transaction defaults to whole yen. Changing the locale never changes the exchange rate.

1. Keep the stored amount intact for sorting, filtering, exporting, and calculations. The helper takes finite numbers in major units. Use the project's exact decimal or money library for ledger arithmetic and large values beyond safe precision.
2. Pass the request locale and reporting time zone through hydration. Create one presenter per combination. Avoid relying on the host machine's settings.
3. Use a short value for a summary only when space requires it. Put the full value in a visible caption or a disclosure reachable by keyboard and touch. Use exact currency precision in the transaction list.
4. Show zero as a number. Explain a missing marker in the table caption. Keep loading, permission errors, and unavailable data distinct. Preserve the sign of refunds in text even without color.

## Wire up the helpers

Copy the sibling JS and CSS files into the application. Adapt the imports to the project.

```js
import { createPresenter } from "./data-presentation.js";
import "./data-presentation.css";

const show = createPresenter("vi-VN", "Asia/Ho_Chi_Minh");
show.money(1234.5, "USD");
show.percent(0.126); // 12.6 percent, localized
show.date("2026-12-21T18:00:00Z"); // Dec 22 in the reporting zone
show.unit(85.25, "kilometer");
show.bytes(1500000); // decimal MB
show.compact(1260000);
show.number(0);
```

Use a ratio for percent. A rate moving from 10% to 12% rises by 2 percentage points. Label that difference separately from the 20% relative change. Set enough fraction digits for small nonzero rates. For binary storage, use an explicit IEC formatter and label KiB or MiB.

Pass epoch milliseconds or ISO timestamps with an offset to date(). Handle calendar-only values like birthdays as dates without a time zone. Use Intl.RelativeTimeFormat with a shared reference instant for relative labels and expose an absolute timestamp alongside them.

## Lay out the table

Wrap a semantic table in .knu-values-scroll and apply .knu-values to the table. Add data-number to matching headers and cells for end alignment and tabular figures. Keep the currency code visible when symbols are ambiguous. Group totals by currency. Put the most important amount close to the row label. Keep long values horizontally scrollable on small screens.

## Verify

Run `node check-data-presentation.mjs ./src --strict`. The checker flags common source patterns for manual review. It cannot prove the unit or time zone is correct.

- Switch between en-US, vi-VN, de-DE, and ja-JP. Confirm a locale switch preserves IDs, currency codes, amounts, and ordering.
- Exercise zero, a refund, a missing value, and a timestamp near midnight. Compare server HTML and hydrated output.
- Check narrow layouts, zoom, and keyboard access to any expanded values. Confirm numbers still sort by their raw values.
