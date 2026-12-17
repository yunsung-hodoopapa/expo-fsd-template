import ky, { isNetworkError, isTimeoutError, type Options } from "ky";
import type { z } from "zod";

// 원본 응답을 다룰 때는 호출자가 상태 코드와 제한 시간을 결정한다.
export const http = ky.create({ retry: 0, timeout: false, throwHttpErrors: false });

type RequestOptions = Pick<
  Options,
  "method" | "headers" | "json" | "searchParams" | "signal" | "timeout"
>;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`서버가 요청을 처리하지 못했습니다 (HTTP ${status}).`);
    this.name = "ApiError";
    this.status = status;
  }
}

function requestUrl(path: string) {
  const base = URL.parse(process.env.EXPO_PUBLIC_API_URL?.trim() ?? "");
  if (
    !base ||
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error(
      "apps/client/.env의 EXPO_PUBLIC_API_URL에 http:// 또는 https://로 시작하는 서버 주소를 입력하세요.",
    );
  }
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  const url = new URL(path.replace(/^\/+/, ""), base);
  if (
    url.origin !== base.origin ||
    !url.pathname.startsWith(base.pathname) ||
    url.username ||
    url.password
  ) {
    throw new Error("서버 주소 뒤에 붙는 경로만 입력하세요. 예: /tasks");
  }
  return url.href;
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new Error("서버 응답을 JSON으로 읽을 수 없습니다.", { cause });
  }
}

/** 서버 주소는 .env에서 읽고, 반환 타입은 응답 스키마에서 추론한다. */
export async function fetcher<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const url = requestUrl(path);
  try {
    const response = await http(url, { timeout: 10_000, ...options });
    if (!response.ok) throw new ApiError(response.status);
    const result = await schema.safeParseAsync(await readJson(response));
    if (!result.success) {
      throw new Error("서버 응답이 예상한 데이터 형식과 다릅니다. Zod 스키마를 확인하세요.", {
        cause: result.error,
      });
    }
    return result.data;
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (isTimeoutError(error)) throw new Error("서버 응답 시간이 초과됐습니다.", { cause: error });
    if (isNetworkError(error))
      throw new Error("네트워크 연결과 서버 주소를 확인하세요.", { cause: error });
    throw error;
  }
}
