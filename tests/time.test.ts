import { describe as group, expect, test } from "vitest";
import { describe, nextRuns, readCron, remarksAbout, writeField } from "@/lib/tools/cron/logic";
import { isoWeek, readMoment } from "@/lib/tools/timestamp/logic";
import { momentOf, offsetWords } from "@/lib/time/zones";
import { fromNow, spanWords } from "@/lib/time/words";

const at = (text: string, zone = "UTC") => readMoment(text, zone).value?.ms;
const iso = (text: string, zone?: string) => {
  const ms = at(text, zone);
  return ms === undefined ? undefined : new Date(ms).toISOString();
};

group("timestamps", () => {
  test("the unit comes from the length", () => {
    expect(at("1798099200")).toBe(1798099200000);
    expect(at("1798099200123")).toBe(1798099200123);
    expect(at("1798099200123456")).toBeCloseTo(1798099200123.456, 2);
    expect(at("1,798,099,200")).toBeUndefined();
    expect(at("1_798_099_200")).toBe(1798099200000);
    expect(at("-86400")).toBe(-86400000);
  });
  test("dates in many ways of writing", () => {
    expect(iso("2026-12-24")).toBe("2026-12-24T00:00:00.000Z");
    expect(iso("2026-12-24T14:05:09.250Z")).toBe("2026-12-24T14:05:09.250Z");
    expect(iso("2026-12-24 14:05+05:30")).toBe("2026-12-24T08:35:00.000Z");
    expect(iso("24 Dec 2026, 6:30 pm", "Asia/Kolkata")).toBe("2026-12-24T13:00:00.000Z");
    expect(iso("Thu, 24 Dec 2026 14:05:09 GMT")).toBe("2026-12-24T14:05:09.000Z");
    expect(iso("December 24, 2026")).toBe("2026-12-24T00:00:00.000Z");
    expect(iso("02/03/2026")).toBe("2026-03-02T00:00:00.000Z");
    expect(iso("02/13/2026")).toBe("2026-02-13T00:00:00.000Z");
  });
  test("what does not exist is explained", () => {
    expect(readMoment("2026-02-30", "UTC").trouble?.message).toMatch(/28 days/);
    expect(readMoment("2026-03-08 02:30", "America/New_York").trouble?.message).toMatch(/never happened/);
    expect(readMoment("chai", "UTC").trouble?.hint).toMatch(/1798099200/);
  });
  test("zones, weeks and words", () => {
    expect(offsetWords(0, "Asia/Kolkata")).toBe("+05:30");
    expect(momentOf({ year: 2026, month: 7, day: 1, hour: 12, minute: 0, second: 0 }, "America/New_York")).toBe(Date.UTC(2026, 6, 1, 16));
    expect(isoWeek(2027, 1, 1)).toEqual({ year: 2026, week: 53 });
    expect(spanWords(2 * 86400_000 + 4 * 3600_000)).toBe("2 days and 4 hours");
    expect(fromNow(0, 90_000)).toBe("1 minute ago");
  });
});

const words = (text: string) => describe(readCron(text).value!);
const runs = (text: string, from: string, zone = "UTC") => nextRuns(readCron(text).value!, Date.parse(from), zone, 3).map((ms) => new Date(ms).toISOString().slice(0, 16));

group("cron", () => {
  test("in plain words", () => {
    expect(words("30 9 * * 1-5")).toBe("At 09:30 on Monday to Friday.");
    expect(words("*/15 * * * *")).toBe("Every 15 minutes.");
    expect(words("0 * * * *")).toBe("Every hour, on the hour.");
    expect(words("@monthly")).toBe("At 00:00 on day 1 of the month.");
    expect(words("*/10 9-17 * JAN,JUL *")).toBe("Every 10 minutes from 09 to 17 o’clock in January and July.");
    expect(words("0 9 1-7 * MON")).toMatch(/and also on Monday/);
  });
  test("the next runs", () => {
    expect(runs("30 9 * * 1-5", "2026-12-25T10:00Z")).toEqual(["2026-12-28T09:30", "2026-12-29T09:30", "2026-12-30T09:30"]);
    expect(runs("0 0 29 2 *", "2026-01-01T00:00Z")).toEqual(["2028-02-29T00:00", "2032-02-29T00:00"]);
    expect(runs("0 9 1-7 * 1", "2026-12-07T10:00Z")[0]).toBe("2026-12-14T09:00");
    // 02:30 does not exist on the day when the clocks go forward.
    expect(runs("30 2 * * *", "2026-03-07T12:00Z", "America/New_York")).toEqual(["2026-03-09T06:30", "2026-03-10T06:30", "2026-03-11T06:30"]);
    expect(runs("0 0 31 2 *", "2026-01-01T00:00Z")).toEqual([]);
  });
  test("mistakes are explained", () => {
    expect(readCron("60 * * * *").trouble?.message).toMatch(/Minute: 60/);
    expect(readCron("0 0 * *").trouble?.message).toMatch(/4 fields/);
    expect(readCron("0 0 12 * * ?").trouble?.hint).toMatch(/0 12 \* \* \*/);
    expect(readCron("0 22-6 * * *").trouble?.hint).toMatch(/22-23,0-6/);
    expect(remarksAbout(readCron("*/7 * * * *").value!)[0].text).toMatch(/last gap/);
    expect(remarksAbout(readCron("0 0 30 2 *").value!)[0].text).toMatch(/never runs/);
  });
  test("pegs become a short expression", () => {
    expect(writeField([0, 15, 30, 45], 0)).toBe("*/15");
    expect(writeField([1, 2, 3, 5], 4)).toBe("1-3,5");
    expect(writeField([], 2)).toBe("*");
  });
});
