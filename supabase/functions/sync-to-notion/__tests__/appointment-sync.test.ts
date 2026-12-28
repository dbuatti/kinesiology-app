import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../client-sync.ts", () => ({
  syncClientToNotion: vi.fn(async (client: any) => ({
    id: client.notion_page_id || "client-page-1",
    url: client.notion_link || "https://notion.so/client-page-1",
  })),
}));

import { syncSingleAppointment } from "../appointment-sync.ts";

const CLIENTS_DB_ID = "074e2c006bd541d88c502feb397ef31d";
const MAIN_DB_ID = "171f7156cdc645e8b689af13d217bc7c";
const PLANNER_DB_ID = "11caad21cd0980d8a3eeeffb27fc43c0";
const ORIGIN = "https://app.example";
const HEADERS = { Authorization: "Bearer test", "Content-Type": "application/json" };

const MAIN_SCHEMA = {
  Name: { type: "title", title: {} },
  Date: { type: "date", date: {} },
  Goal: { type: "rich_text", rich_text: {} },
  Issue: { type: "multi_select", multi_select: { options: [] } },
  Status: {
    type: "status",
    status: { options: [{ name: "AP" }, { name: "CH" }, { name: "OPCH" }, { name: "Cancelled" }] },
  },
  Notes: { type: "rich_text", rich_text: {} },
  Client: { type: "relation", relation: { database_id: CLIENTS_DB_ID } },
};

const PLANNER_SCHEMA = {
  Title: { type: "title", title: {} },
  Date: { type: "date", date: {} },
  Project: { type: "select", select: { options: [{ name: "FNH" }, { name: "Coaching" }] } },
  Dollars: { type: "number", number: {} },
  Status: { type: "select", select: { options: [{ name: "AP" }, { name: "CH" }, { name: "OPCH" }] } },
  "Client (Kin)": { type: "relation", relation: { database_id: CLIENTS_DB_ID } },
};

type Row = Record<string, any>;

class FakeQuery {
  private action: "select" | "update" = "select";
  private filters: Array<(row: Row) => boolean> = [];
  private updateValues: Row | null = null;
  private mode: "many" | "single" | "maybeSingle" = "many";
  private wantsSelect = false;

  constructor(private db: FakeSupabase, private table: string) {}

  update(values: Row) {
    this.action = "update";
    this.updateValues = values;
    return this;
  }

  select() {
    this.wantsSelect = true;
    return this;
  }

  eq(col: string, value: any) {
    this.filters.push((row) => row[col] === value);
    return this;
  }

  is(col: string, value: any) {
    this.filters.push((row) => (row[col] ?? null) === value);
    return this;
  }

  or(expression: string) {
    const parts = expression.split(",").map((p) => p.trim()).filter(Boolean);
    this.filters.push((row) => parts.some((part) => {
      const match = part.match(/^([^.]+)\.(is|lt|lte|gt|gte|eq|neq)\.(.*)$/);
      if (!match) return false;
      const [, col, op, raw] = match;
      const value = row[col];
      if (op === "is" && raw === "null") return value === null || value === undefined;
      if (value === null || value === undefined) return false;
      if (op === "lt") return String(value) < raw;
      if (op === "lte") return String(value) <= raw;
      if (op === "gt") return String(value) > raw;
      if (op === "gte") return String(value) >= raw;
      if (op === "eq") return String(value) === raw;
      if (op === "neq") return String(value) !== raw;
      return false;
    }));
    return this;
  }

  single() {
    this.mode = "single";
    return this;
  }

  maybeSingle() {
    this.mode = "maybeSingle";
    return this;
  }

  private execute(): { data: any; error: any } {
    const rows = this.db.tables[this.table] || [];
    const matched = rows.filter((row) => this.filters.every((filter) => filter(row)));

    if (this.action === "update") {
      for (const row of matched) Object.assign(row, this.updateValues);
      if (this.wantsSelect) return { data: matched.map((row) => ({ ...row })), error: null };
      return { data: null, error: null };
    }

    if (this.mode === "single") {
      if (matched.length !== 1) return { data: null, error: { message: "not found" } };
      return { data: matched[0], error: null };
    }
    if (this.mode === "maybeSingle") return { data: matched[0] || null, error: null };
    return { data: matched.map((row) => ({ ...row })), error: null };
  }

  then(resolve: (value: any) => void, reject?: (reason: any) => void) {
    try {
      resolve(this.execute());
    } catch (err) {
      reject?.(err);
    }
  }
}

class FakeSupabase {
  tables: Record<string, Row[]> = {};

  constructor(appointments: Row[]) {
    this.tables.appointments = appointments;
  }

  from(table: string) {
    return new FakeQuery(this, table);
  }

  appointment(id: string) {
    return this.tables.appointments.find((row) => row.id === id)!;
  }
}

interface FakeNotionPage {
  id: string;
  databaseId: string;
  url: string;
  properties: Record<string, any>;
  children: any[];
  archived: boolean;
}

let notionPages: FakeNotionPage[] = [];
let nextPageNum = 0;
let createLog: Array<{ dbId: string; body: any }> = [];
let patchLog: Array<{ id: string; body: any }> = [];

const toReadableProperty = (value: any) => {
  if (!value || typeof value !== "object") return value;
  if ("title" in value) {
    return {
      type: "title",
      title: (value.title || []).map((t: any) => ({ plain_text: t.text?.content || t.plain_text || "" })),
    };
  }
  if ("rich_text" in value) {
    return {
      type: "rich_text",
      rich_text: (value.rich_text || []).map((t: any) => ({ plain_text: t.text?.content || t.plain_text || "" })),
    };
  }
  if ("select" in value) return { type: "select", select: value.select };
  if ("status" in value) return { type: "status", status: value.status };
  if ("date" in value) return { type: "date", date: value.date };
  if ("number" in value) return { type: "number", number: value.number };
  if ("checkbox" in value) return { type: "checkbox", checkbox: value.checkbox };
  if ("multi_select" in value) return { type: "multi_select", multi_select: value.multi_select };
  if ("relation" in value) return { type: "relation", relation: value.relation };
  return value;
};

const pageForApi = (page: FakeNotionPage) => ({
  id: page.id,
  url: page.url,
  archived: page.archived,
  properties: Object.fromEntries(
    Object.entries(page.properties).map(([key, value]) => [key, toReadableProperty(value)]),
  ),
});

const jsonResponse = (body: any, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const addNotionPage = (databaseId: string, properties: Record<string, any>, children: any[] = []) => {
  const id = `page-${++nextPageNum}`;
  const page: FakeNotionPage = {
    id,
    databaseId,
    url: `https://notion.so/${id}`,
    properties,
    children,
    archived: false,
  };
  notionPages.push(page);
  return page;
};

const crmLinkBlock = (appId: string, origin = ORIGIN) => [{
  object: "block",
  type: "paragraph",
  paragraph: {
    rich_text: [{
      text: {
        content: `${origin}/appointments/${appId}`,
        link: { url: `${origin}/appointments/${appId}` },
      },
    }],
  },
}];

const installNotionFetch = () => {
  globalThis.fetch = vi.fn(async (input: any, options: any = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const method = (options.method || "GET").toUpperCase();
    const body = options.body ? JSON.parse(options.body) : null;

    if (method === "GET" && url.startsWith("https://api.notion.com/v1/databases/")) {
      const dbId = url.split("/databases/")[1];
      if (dbId === MAIN_DB_ID) return jsonResponse({ properties: MAIN_SCHEMA });
      if (dbId === PLANNER_DB_ID) return jsonResponse({ properties: PLANNER_SCHEMA });
      return jsonResponse({ properties: {} });
    }

    if (method === "POST" && url.includes("/query")) {
      const dbId = url.match(/databases\/([^/]+)\/query/)![1];
      const results = notionPages
        .filter((page) => page.databaseId === dbId && !page.archived)
        .map(pageForApi);
      return jsonResponse({ results, has_more: false });
    }

    if (method === "GET" && url.includes("/blocks/") && url.includes("/children")) {
      const pageId = url.match(/blocks\/([^/]+)\/children/)![1];
      const page = notionPages.find((p) => p.id === pageId);
      return jsonResponse({ results: page?.children || [], has_more: false });
    }

    if (method === "GET" && /\/pages\/[^/?]+$/.test(url)) {
      const pageId = url.split("/pages/")[1];
      const page = notionPages.find((p) => p.id === pageId);
      if (!page) return jsonResponse({ message: "not found" }, 404);
      return jsonResponse(pageForApi(page));
    }

    if (method === "PATCH" && /\/pages\/[^/?]+$/.test(url)) {
      const pageId = url.split("/pages/")[1];
      const page = notionPages.find((p) => p.id === pageId);
      if (!page) return jsonResponse({ message: "not found" }, 404);
      patchLog.push({ id: pageId, body });
      if (body?.archived === true) page.archived = true;
      if (body?.properties) Object.assign(page.properties, body.properties);
      return jsonResponse({ id: page.id, url: page.url });
    }

    if (method === "POST" && url === "https://api.notion.com/v1/pages") {
      const dbId = body.parent.database_id;
      const page = addNotionPage(dbId, body.properties || {}, body.children || []);
      createLog.push({ dbId, body });
      return jsonResponse({ id: page.id, url: page.url });
    }

    throw new Error(`Unhandled Notion request: ${method} ${url}`);
  }) as any;
};

const makeAppointment = (overrides: Row = {}) => ({
  id: "appt-1",
  date: "2027-01-20T00:00:00.000Z",
  name: "Reuben Douglas - Kinesiology (2027-01-20)",
  status: "Scheduled",
  discipline: "kinesiology",
  tag: "Kinesiology",
  payment_received: false,
  is_paid: true,
  price_amount: 70,
  notion_page_id: null,
  notion_link: null,
  notion_planner_id: null,
  notion_sync_lock_token: null,
  notion_sync_locked_at: null,
  clients: {
    id: "client-1",
    name: "Reuben Douglas",
    notion_page_id: "client-page-1",
    notion_link: "https://notion.so/client-page-1",
    standard_rate: 70,
  },
  ...overrides,
});

beforeEach(() => {
  notionPages = [];
  nextPageNum = 0;
  createLog = [];
  patchLog = [];
  installNotionFetch();
});

describe("syncSingleAppointment idempotency", () => {
  it("creates only one main page and one planner page when called concurrently", async () => {
    const appointment = makeAppointment();
    const db = new FakeSupabase([appointment]);

    await Promise.all([
      syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN),
      syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN),
      syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN),
    ]);

    expect(createLog.filter((c) => c.dbId === MAIN_DB_ID)).toHaveLength(1);
    expect(createLog.filter((c) => c.dbId === PLANNER_DB_ID)).toHaveLength(1);
    expect(db.appointment(appointment.id).notion_page_id).toEqual(expect.any(String));
    expect(db.appointment(appointment.id).notion_planner_id).toEqual(expect.any(String));
    expect(db.appointment(appointment.id).notion_sync_lock_token).toBeNull();
  });

  it("does not create a Planner row for a cancelled appointment", async () => {
    const appointment = makeAppointment({ status: "Cancelled" });
    const db = new FakeSupabase([appointment]);

    await syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN);

    expect(createLog.filter((c) => c.dbId === MAIN_DB_ID)).toHaveLength(1);
    expect(createLog.filter((c) => c.dbId === PLANNER_DB_ID)).toHaveLength(0);
    expect(db.appointment(appointment.id).notion_planner_id).toBeNull();
  });

  it("archives an existing Planner page for a cancelled appointment", async () => {
    const existingPlanner = addNotionPage(PLANNER_DB_ID, {
      Title: { title: [{ text: { content: "Reuben Douglas - Kinesiology (2027-01-20)" } }] },
    });
    const appointment = makeAppointment({
      status: "Cancelled",
      notion_planner_id: existingPlanner.id,
    });
    const db = new FakeSupabase([appointment]);

    await syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN);

    expect(existingPlanner.archived).toBe(true);
    expect(createLog.filter((c) => c.dbId === PLANNER_DB_ID)).toHaveLength(0);
    expect(db.appointment(appointment.id).notion_planner_id).toBeNull();
  });

  it("does not adopt a same-day page that belongs to another appointment", async () => {
    addNotionPage(
      MAIN_DB_ID,
      {
        Name: { title: [{ text: { content: "Reuben Douglas - Kinesiology (2027-01-20)" } }] },
        Date: { date: { start: "2027-01-20T00:00:00.000Z" } },
      },
      crmLinkBlock("appt-other"),
    );
    const appointment = makeAppointment();
    const db = new FakeSupabase([appointment]);

    await syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN);

    const mainCreates = createLog.filter((c) => c.dbId === MAIN_DB_ID);
    expect(mainCreates).toHaveLength(1);
    expect(mainCreates[0].body.children.some((block: any) =>
      JSON.stringify(block).includes(`/appointments/${appointment.id}`),
    )).toBe(true);
    expect(db.appointment(appointment.id).notion_page_id).not.toBe("page-1");
  });

  it("adopts an orphaned page linked to this appointment instead of creating another", async () => {
    const orphanMain = addNotionPage(MAIN_DB_ID, {
      Name: { title: [{ text: { content: "Reuben Douglas - Kinesiology (2027-01-20)" } }] },
      Date: { date: { start: "2027-01-20T00:00:00.000Z" } },
      Status: { status: { name: "AP" } },
    }, crmLinkBlock("appt-1"));
    const orphanPlanner = addNotionPage(PLANNER_DB_ID, {
      Title: { title: [{ text: { content: "Reuben Douglas - Kinesiology (2027-01-20)" } }] },
      Date: { date: { start: "2027-01-20T00:00:00.000Z" } },
    }, crmLinkBlock("appt-1"));
    const appointment = makeAppointment();
    const db = new FakeSupabase([appointment]);

    await syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN);

    expect(createLog).toHaveLength(0);
    expect(db.appointment(appointment.id).notion_page_id).toBe(orphanMain.id);
    expect(db.appointment(appointment.id).notion_planner_id).toBe(orphanPlanner.id);
  });

  it("archives an orphaned Planner page for a cancelled appointment", async () => {
    const orphanPlanner = addNotionPage(PLANNER_DB_ID, {
      Title: { title: [{ text: { content: "Reuben Douglas - Kinesiology (2027-01-20)" } }] },
    }, crmLinkBlock("appt-1"));
    const appointment = makeAppointment({ status: "Cancelled" });
    const db = new FakeSupabase([appointment]);

    await syncSingleAppointment(appointment.id, db, HEADERS, ORIGIN);

    expect(orphanPlanner.archived).toBe(true);
    expect(createLog.filter((c) => c.dbId === PLANNER_DB_ID)).toHaveLength(0);
  });
});
