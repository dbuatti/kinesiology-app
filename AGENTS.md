# AGENTS.md

## Connector with the FNH study library

The FNH knowledge library lives outside this repo, at
`~/Library/CloudStorage/Dropbox/Wellness, Meditation and Kinesiology/FNH` (in Dropbox).
The map and rules are in its `_TOOLS/KINESIOLOGY_APP_CONNECTOR.md`; from the FNH side
the repo is symlinked at `_TOOLS/kinesiology-app`.

- **Canonical knowledge** (clinical reference notes, course content, clinical
  references) lives in the FNH folder, not here. Read it there; never commit a copy of
  the library into this repo.
- **Canonical app code and client records** live here. Client details stay in Supabase
  and the CRM, never in the FNH folder or agent files.
- Where the app carries a derived version of an FNH note (for example
  `src/data/cranial-nerve-data.ts`), the FNH note is updated first and filed; only
  then update the derivative here.
- Code, schema, edge function and UI changes belong to this project's sessions, not
  FNH sessions.

## Coach agent

The `coach` agent moved to the global config on 27 Nov 2026 so it is available from any folder:

```
~/.config/opencode/agents/coach.md
```

Its brain and memory stay here: `docs/coaching/coach-brain.md` and `docs/coaching/memory/`. The agent reads them by absolute path.

## UI work — read DESIGN.md first

Before modifying any UI (pages, components, styles), read **`DESIGN.md`** at the
repo root. Never invent new colors, font sizes, border radii, shadows, or
spacing outside its tokens. The accent is **deep indigo** — green (`emerald-*`,
`green-*`, teal) is banned in app UI.

General project guidance lives in `CLAUDE.md` (architecture, commands,
conventions) — read it alongside DESIGN.md.

## Verification loop

After UI changes: run `pnpm typecheck`, open the changed page in the browser
(dev server `pnpm dev`, port 8080), confirm it renders at desktop and narrow
widths with no console errors, and check the result against DESIGN.md's
pre-commit checklist before calling it done.
## ⭐ Booking assistant (canonical chat)

Canonical session: `ses_dcaf019e4ffeD0jdGFwjYatIjt` "⭐ Booking assistant (Resonance)", in this project. Two older sessions with the same title exist from a fork and a recovery; ignore them, this one is the live desk.

### What it is for
Daniele's booking desk: cancellations, reschedules, one-off availability windows, and messages that ask a client about a time. Also the week view: what is booked, what is unconfirmed, what clashes, what is too heavy.

### Sources of truth, in this order
1. **Apple Calendar via when-free** (`~/Projects/when-free/bin/when-free day|week|check`). Never write without preview plus Daniele's explicit yes, then `--confirm`.
2. **Cal.com** for what the public schedule actually offers. Note the real limitation found 15 Dec: the Voice and Piano schedule runs only Monday and Tuesday (Mon 10-11am, Tue 10am-12pm and 2-7pm). FNH runs Wednesdays. A "Wednesday evening" voice lesson needs a one-off date override, and Daniele may prefer a plain message instead.
3. **Supabase bookings** in this repo: `appointments` (FNH) and `voice_bookings` (voice/piano). Statuses matter, a cancelled row is not a booking.
4. **act store** for what Daniele still owes someone.

### The booked-vs-block rule (learned 14 Dec)
Cal.com pads every booking with a travel buffer, so a calendar block is wider than the appointment. A block of 9:30 to 11:30 with `+30m travel each side` is a **10:00 to 11:00** booking. when-free now prints both: `[booked 10am-11am; +30m travel each side]`. Always quote the booked time to Daniele, never the padded edge. Same for FNH: Wed 16 Dec Susan Lord block 10:30-12:30 is booked 11:00-12:00.

**Corollary, corrected 15 Dec:** a slot that is empty in the diary can still be unbookable for a non-diary reason. Check the event type's **Limits and buffers** before concluding anything. Moving Susan Lord from 11am to 10am on Wed 16 Dec failed three times because the FNH $70 event had **minimum booking notice of 1 day** and the slot was inside 24 hours. Both the reschedule and a fresh create returned "The event type can't be booked at the start time provided". Setting notice to 0 temporarily, booking, then restoring it to 1 worked. The 15 minute after-buffer and the calendar were never the problem. Also note `bookingUidToReschedule` does not bypass the notice rule.

### Unprompted checks, every time the week is discussed
- **Double bookings**, including buffer overlaps.
- **Unconfirmed bookings**, anything Daniele has not accepted.
- **Heavy days**, 8h or more booked: say so plainly and suggest what could move.
- **Protected time**: lunch 12-2pm, Sundays. Never propose into them without asking.
- **Cancelled but still on the calendar**, and on the calendar but cancelled in Cal.com.

### Care with names
There are several Daniels and Danielles, and they are not the same person:
- **Daniele** (spelled Daniele, never Danielle) is one person: voice client, CRM name **Daniele Bernardo**, danielbernardo89@gmail.com. He is also the one asking about a functional neuro session, so the voice record and the FNH enquiry are the SAME person. Corrected by Daniele Buatti 15 Dec.
- **Susan Lord** vs **Susan Anderson** are different clients. Susan Lord is FNH, Susan Anderson is voice.

### Rules
- Draft only. Nothing sends, cancels or reschedules without Daniele's explicit yes for that exact action.
- Verify against live sources before telling Daniele a time. If a record disagrees with the calendar, say so and stop rather than picking one.
- Never invent a client, a fee or a slot.
- Log anything still owed into the act store rather than remembering it.
