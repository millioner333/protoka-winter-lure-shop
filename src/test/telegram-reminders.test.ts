import { describe, expect, it, vi } from "vitest";
import { reminderDueTimes } from "@/lib/telegram-consent";
import { deliverReminderBatch, processTelegramReminders, type ReminderJob } from "@/lib/telegram-reminders.server";

const jobs: ReminderJob[] = [1, 2, 3].map((ordinal) => ({ id: `00000000-0000-4000-8000-00000000000${ordinal}`, chat_id: 123, ordinal, request_id: "00000000-0000-4000-8000-000000000010" }));

describe("Three personal Telegram reminders", () => {
  it("plans exactly three messages 5, 10 and 15 minutes after the application", () => {
    const createdAt = Date.parse("2026-12-24T13:00:00Z");
    expect(reminderDueTimes(createdAt).map((time) => new Date(time).toISOString())).toEqual([
      "2026-12-24T13:05:00.000Z", "2026-12-24T13:10:00.000Z", "2026-12-24T13:15:00.000Z",
    ]);
  });
  it("does not send a reminder cancelled after it was claimed", async () => {
    const send = vi.fn(); const finish = vi.fn();
    expect(await deliverReminderBatch({ claim: async () => jobs, isActive: async () => false, send, finish })).toEqual({ processed: 3, sent: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
  });
  it("sends each claimed message at most once and does not retry ambiguous failures", async () => {
    const send = vi.fn().mockRejectedValue(new Error("Delivery unknown")); const finish = vi.fn();
    await deliverReminderBatch({ claim: async () => jobs, isActive: async () => true, send, finish });
    expect(send).toHaveBeenCalledTimes(3);
    expect(finish.mock.calls.map((call) => call[1])).toEqual([false, false, false]);
  });
  it("cannot send notifications before the legal documents are approved", async () => {
    expect(await processTelegramReminders()).toEqual({ enabled: false, processed: 0, sent: 0 });
  });
});