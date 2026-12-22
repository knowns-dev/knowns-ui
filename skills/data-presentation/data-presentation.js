/** Create one presenter per locale and reporting zone. Values use major currency units. */
export function createPresenter(locale, timeZone = "UTC", missing = "—") {
  if (!locale) throw new TypeError("Pass an explicit locale");
  const formats = new Map();
  const date = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium" });
  /** @param {number} value @param {Intl.NumberFormatOptions} options */
  function render(value, options) {
    if (!Number.isFinite(value)) return missing;
    const key = JSON.stringify(options);
    if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(locale, options));
    return formats.get(key).format(Object.is(value, -0) ? 0 : value);
  }
  return {
    number(value, digits = 2) {
      return render(value, { maximumFractionDigits: digits });
    },
    compact(value) {
      return render(value, { notation: "compact", maximumSignificantDigits: 3 });
    },
    money(value, currency) {
      return render(value, { style: "currency", currency });
    },
    percent(ratio, digits = 1) {
      return render(ratio, { style: "percent", maximumFractionDigits: digits });
    },
    unit(value, unit) {
      return render(value, { style: "unit", unit, maximumFractionDigits: 2 });
    },
    bytes(value) {
      if (!Number.isFinite(value) || value < 0) return missing;
      const units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"];
      let i = 0;
      while (value >= 1000 && i < units.length - 1) {
        value /= 1000;
        i++;
      }
      return render(value, { style: "unit", unit: units[i], maximumFractionDigits: 2 });
    },
    /** Epoch milliseconds or an ISO instant with an explicit offset. */
    date(value) {
      if (!Number.isFinite(value) && !(typeof value === "string" &&
          /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value))) return missing;
      const instant = new Date(value);
      return Number.isFinite(instant.getTime()) ? date.format(instant) : missing;
    },
  };
}
