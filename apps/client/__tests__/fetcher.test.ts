import { z } from "zod";
import { fetcher, http } from "@/shared/api/fetcher";

const originalUrl = process.env.EXPO_PUBLIC_API_URL;
const task = z.object({ title: z.string() });

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.test/v1/";
});

afterEach(() => {
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalUrl;
  jest.restoreAllMocks();
});

test("기본 주소의 경로와 검색 조건을 유지하고 검증한 필드만 반환한다", async () => {
  const send = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify({ title: "산책", extra: 42 })));
  const result = await fetcher("/tasks", task, { searchParams: { page: 2 } });
  expect(result).toEqual({ title: "산책" });
  expect(send.mock.calls[0]?.[0]).toMatchObject({
    method: "GET",
    url: "https://api.example.test/v1/tasks?page=2",
  });
});

test("저장 실패 시 HTTP 상태를 전달하고 자동 재전송하지 않는다", async () => {
  const send = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(null, { status: 503 }));
  await expect(
    fetcher("tasks", task, { method: "POST", json: { title: "산책" } }),
  ).rejects.toMatchObject({ status: 503 });
  expect(send).toHaveBeenCalledTimes(1);
});

test("원본 응답이 필요한 화면은 실패 상태도 직접 처리한다", async () => {
  const send = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(null, { status: 503 }));
  const response = await http.get("https://api.example.test/tasks");
  expect(response.status).toBe(503);
  expect(send).toHaveBeenCalledTimes(1);
});

test.each(["not json", '{"title": 1}'])(
  "잘못된 응답을 앱 데이터로 넘기지 않는다 (%s)",
  async (body) => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body));
    await expect(fetcher("tasks", task)).rejects.toThrow(/응답/);
  },
);

test.each(["", "주소", "file:///private", "https://user:pass@example.test"])(
  "잘못된 서버 주소에서 요청하지 않는다 (%s)",
  async (url) => {
    process.env.EXPO_PUBLIC_API_URL = url;
    const send = jest.spyOn(globalThis, "fetch");
    await expect(fetcher("tasks", task)).rejects.toThrow(/EXPO_PUBLIC_API_URL/);
    expect(send).not.toHaveBeenCalled();
  },
);

test.each(["https://elsewhere.test/tasks", "../admin", "/%2e%2e/admin"])(
  "기본 주소를 벗어난 요청을 막는다 (%s)",
  async (path) => {
    const send = jest.spyOn(globalThis, "fetch");
    await expect(fetcher(path, task)).rejects.toThrow(/경로/);
    expect(send).not.toHaveBeenCalled();
  },
);

test("내용이 없는 삭제 응답을 처리한다", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
  await expect(fetcher("tasks/1", z.undefined(), { method: "DELETE" })).resolves.toBeUndefined();
});

test("응답 제한 시간을 넘기면 한국어로 안내한다", async () => {
  jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
  await expect(fetcher("tasks", task, { timeout: 10 })).rejects.toThrow(/시간이 초과/);
});

test("사용자가 취소한 요청은 서버 오류로 바꾸지 않는다", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(fetcher("tasks", task, { signal: controller.signal })).rejects.toMatchObject({
    name: "AbortError",
  });
});
