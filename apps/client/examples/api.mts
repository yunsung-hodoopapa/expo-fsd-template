import { once } from "node:events";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import { fetcher } from "../src/shared/api/fetcher.ts";

const task = z.object({ title: z.string().trim().min(1) });
const tasks = [{ title: "장보기" }];

// 연습용 서버는 내 컴퓨터에서만 열리며 종료할 때 데이터도 사라진다.
const server = createServer(async (request, response) => {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  if (request.url === "/tasks" && request.method === "GET") {
    response.end(JSON.stringify(tasks));
    return;
  }
  if (request.url === "/tasks" && request.method === "POST") {
    try {
      const item = task.parse(JSON.parse(await text(request)));
      tasks.push(item);
      response.writeHead(201).end(JSON.stringify(item));
    } catch {
      response.writeHead(400).end();
    }
    return;
  }
  response.writeHead(404).end();
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("연습용 서버를 시작할 수 없습니다.");
  process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${address.port}`;

  const saved = await fetcher("/tasks", task, { method: "POST", json: { title: "산책하기" } });
  console.log("저장한 할 일 →", saved.title);

  const list = await fetcher("/tasks", z.array(task));
  console.log("전체 할 일 →", list.map((item) => item.title).join(", "));
} finally {
  server.close();
}
