import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("googleapis/build/src/apis/drive", () => ({
  auth: {
    OAuth2: class {
      setCredentials() {}
      request = mocks.request;
    },
  },
  drive_v3: {
    Drive: class {
      files = { get: mocks.get };
      permissions = { create: mocks.create, update: mocks.update };
    },
  },
}));
import { start, finalize, spreadsheet } from "../../lib/google";
beforeEach(() => {
  vi.clearAllMocks();
  for (const [k, v] of Object.entries({
    APP_URL: "http://localhost:3000",
    AUTH_GOOGLE_ID: "fake",
    AUTH_GOOGLE_SECRET: "fake",
    GOOGLE_DRIVE_REFRESH_TOKEN: "fake",
    GOOGLE_DRIVE_FOLDER_ID: "destination",
  }))
    vi.stubEnv(k, v);
});
afterEach(() => vi.unstubAllEnvs());
it("mengikat impor anonim ke folder tetap dan hanya menerbitkan hasil dari bukti unggah yang cocok", async () => {
  mocks.request.mockResolvedValue({
    headers: new Headers({
      location: "https://www.googleapis.com/upload/test",
    }),
  });
  const result = await start(
    { fileName: "a.csv", size: 20, mimeType: "text/csv" },
    "http://localhost:3000",
  );
  const metadata = mocks.request.mock.calls[0][0].data;
  expect(metadata.parents).toEqual(["destination"]);
  expect(metadata.appProperties.uploadReceipt).not.toBe(result.receipt);
  const file = {
    name: "a",
    mimeType: spreadsheet,
    ...metadata,
    parents: ["destination"],
  };
  mocks.get.mockResolvedValue({ data: file });
  await expect(finalize("abc", "f".repeat(64))).rejects.toMatchObject({
    code: "INVALID_INPUT",
  });
  expect(mocks.create).not.toHaveBeenCalled();
  await finalize("abc", result.receipt);
  expect(mocks.create.mock.calls[0][0].requestBody).toEqual({
    type: "anyone",
    role: "writer",
    allowFileDiscovery: false,
  });
  mocks.get.mockResolvedValue({ data: { ...file, parents: ["other"] } });
  await expect(finalize("abc", result.receipt)).rejects.toMatchObject({
    code: "INVALID_INPUT",
  });
});
