import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TimePicker, { TimeColumns, formatHHMM, parseHHMM } from "../time-picker";
import DateTimePicker from "../date-time-picker";
import DateField from "../date-field";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The design-system time and date-and-time pickers that replace the browser's
 * native ones on the Drive Day Logistics card. Values are the same strings the
 * native inputs gave ("HH:MM", "YYYY-MM-DDTHH:MM"), so nothing downstream
 * changes; these pin the display and the 12-hour columns.
 */

const noop = () => {};

describe("HH:MM helpers", () => {
  it("parses only real 24-hour times", () => {
    expect(parseHHMM("08:30")).toEqual({ hour: 8, minute: 30 });
    expect(parseHHMM("23:59")).toEqual({ hour: 23, minute: 59 });
    expect(parseHHMM("24:00")).toBeNull();
    expect(parseHHMM("8:30")).toBeNull();
    expect(parseHHMM("")).toBeNull();
  });

  it("formats on the 12-hour clock", () => {
    expect(formatHHMM("00:00")).toBe("12:00 AM");
    expect(formatHHMM("08:05")).toBe("8:05 AM");
    expect(formatHHMM("12:30")).toBe("12:30 PM");
    expect(formatHHMM("15:00")).toBe("3:00 PM");
    expect(formatHHMM("nope")).toBeNull();
  });
});

describe("TimePicker trigger", () => {
  it("shows the picked time, or the placeholder", () => {
    expect(renderToStaticMarkup(<TimePicker id="t" value="08:30" onChange={noop} />)).toContain("8:30 AM");
    const empty = renderToStaticMarkup(<TimePicker id="t" value="" onChange={noop} placeholder="Pick a time" />);
    expect(empty).toContain("Pick a time");
    expect(empty).toContain("placeholder");
  });

  it("is a button that opens a dialog, not a native time input", () => {
    const html = renderToStaticMarkup(<TimePicker id="t" value="08:30" onChange={noop} />);
    expect(html).toMatch(/<button[^>]*id="t"[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"/);
    expect(html).not.toContain('type="time"');
  });
});

describe("TimeColumns", () => {
  it("marks the hour, minute and meridiem of the value", () => {
    const html = renderToStaticMarkup(<TimeColumns value="15:05" onChange={noop} presets={[]} />);
    const selected = [...html.matchAll(/class="tp-cell selected"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(selected).toEqual(["3", "05", "PM"]);
  });

  it("keeps an off-step saved minute in the list", () => {
    const html = renderToStaticMarkup(<TimeColumns value="09:07" onChange={noop} presets={[]} />);
    expect(html).toContain(">07<");
    expect(html).toContain(">10<");
  });

  it("nothing is marked until a time is picked", () => {
    const html = renderToStaticMarkup(<TimeColumns value="" onChange={noop} presets={["08:30"]} />);
    expect(html).not.toContain("tp-cell selected");
    expect(html).toContain("8:30 AM");
  });
});

describe("DateTimePicker trigger", () => {
  it("shows weekday, date and 12-hour time", () => {
    const html = renderToStaticMarkup(<DateTimePicker id="d" value="2026-10-06T15:00" onChange={noop} />);
    expect(html).toContain("Tue, 6 Oct 2026 · 3:00 PM");
    expect(html).not.toContain('type="datetime-local"');
  });

  it("shows the placeholder for no value or a malformed one", () => {
    expect(renderToStaticMarkup(<DateTimePicker value="" onChange={noop} placeholder="Pick one" />)).toContain("Pick one");
    expect(renderToStaticMarkup(<DateTimePicker value="2026-10-06" onChange={noop} placeholder="Pick one" />)).toContain(
      "Pick one"
    );
  });
});

describe("DateField", () => {
  it("shows a YYYY-MM-DD day on the calendar trigger", () => {
    const html = renderToStaticMarkup(<DateField id="d" value="2026-10-06" onChange={noop} />);
    expect(html).toContain("6 Oct 2026");
    expect(html).not.toContain('type="date"');
  });

  it("submits with a plain form through a hidden input", () => {
    const html = renderToStaticMarkup(<DateField name="from" defaultValue="2026-10-06" aria-label="Applied from" size="sm" />);
    expect(html).toContain('<input type="hidden" name="from" value="2026-10-06"/>');
    expect(html).toContain("dp-trigger-sm");
    expect(html).toContain('aria-label="Applied from: 6 Oct 2026"');
  });

  it("the time pickers can submit with a form too", () => {
    expect(renderToStaticMarkup(<TimePicker name="t" defaultValue="08:30" />)).toContain(
      '<input type="hidden" name="t" value="08:30"/>'
    );
    expect(renderToStaticMarkup(<DateTimePicker name="at" defaultValue="2026-10-06T15:00" />)).toContain(
      '<input type="hidden" name="at" value="2026-10-06T15:00"/>'
    );
  });
});

describe("one picker design everywhere", () => {
  it("no screen uses the browser's native date, time or date-time input", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === "__tests__" || entry.name === "node_modules") continue;
          walk(path);
        } else if (path.endsWith(".tsx")) {
          const source = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
          if (/type=["'{]+(date|time|datetime-local)["'}]/.test(source)) offenders.push(path);
        }
      }
    };
    for (const root of ["app", "features", "components"]) walk(root);
    // Use DateField, TimePicker or DateTimePicker (components/ui) instead.
    expect(offenders).toEqual([]);
  });
});
