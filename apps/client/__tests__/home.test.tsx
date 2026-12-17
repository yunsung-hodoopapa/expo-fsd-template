import { renderRouter, screen } from "expo-router/testing-library";
import Home from "@/app";
import RootLayout from "@/app/_layout";

test("기본 경로에서 템플릿 홈을 표시한다", async () => {
  await renderRouter({ _layout: RootLayout, index: Home });
  expect(await screen.findByText("Expo FSD Template")).toBeOnTheScreen();
});
