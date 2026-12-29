import { z } from "zod";

const id = z.string().min(1).max(1024);
const pageToken = z.string().min(1).max(8192).optional();
const sheet = z.string().regex(/^[\w-]{1,256}$/);
const summary = z.string().trim().min(1).max(1024);
const draft = {
  to: z.tuple([z.email().max(254)]),
  subject: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[^\r\n]+$/),
  body: z.string().min(1).max(50000),
};
const operations = {
  list_calendars: z.strictObject({ pageToken }),
  list_events: z.strictObject({
    calendarId: id,
    pageSize: z.literal(10),
    orderBy: z.literal("startTime"),
    startTime: z.iso.datetime(),
  }),
  create_event: z
    .strictObject({
      calendarId: id,
      summary,
      startTime: z.iso.datetime(),
      endTime: z.iso.datetime(),
    })
    .refine((e) => Date.parse(e.endTime) > Date.parse(e.startTime)),
  update_event: z.strictObject({ calendarId: id, eventId: id, summary }),
  get_values: z.strictObject({
    spreadsheetId: sheet,
    range: z.literal("A1:F10"),
  }),
  update_values: z.strictObject({
    spreadsheetId: sheet,
    range: z.string().regex(/^[A-F](?:[1-9]|10)$/),
    values: z.tuple([z.tuple([z.string().min(1).max(50000)])]),
  }),
  search_threads: z.strictObject({
    query: z.string().trim().min(1).max(4096),
    pageSize: z.int().min(1).max(10),
    view: z.literal("THREAD_VIEW_SUMMARY"),
    pageToken,
  }),
  create_draft: z.strictObject(draft),
  update_draft: z.strictObject({ ...draft, draftId: id }),
};
export const googleRequest = z
  .strictObject({
    name: z.enum(Object.keys(operations) as (keyof typeof operations)[]),
    arguments: z.unknown(),
  })
  .refine((input) => operations[input.name].safeParse(input.arguments).success);
