import { expect, test } from "vitest";
import { localAnswer, suggestions } from "@/lib/assistant";

test("готовые подсказки работают без запроса к модели", () => {
  for (const [, label] of suggestions) {
    expect(localAnswer(label)?.answer).toBeTruthy();
  }
  expect(localAnswer("Хочу домик у воды")?.cabins).toEqual(["pine", "rock"]);
  expect(localAnswer("Подбери домик для двоих")?.cabins).toEqual(["pine"]);
});

test("вопросы о поездке остаются в Hemme", () => {
  expect(localAnswer("Моя бронь подтверждена?")?.guide?.href).toBe("#bookings");
  expect(localAnswer("Как добраться?")?.guide?.section).toBe("route");
  expect(localAnswer("Как связаться с хозяином?")?.guide?.section).toBe("chat");
  expect(localAnswer("Где мой профиль?")?.guide?.href).toBe("#profile");
  expect(localAnswer("История поездок")?.guide?.href).toBe("#history");
});

test("дополнительные условия нельзя потерять при выборе готовой подсказки", () => {
  expect(localAnswer("Хочу домик у воды с террасой")).toBeNull();
  expect(localAnswer("Подбери домик для двоих до 8 000 ₽")).toBeNull();
});

test("Ёла советует от себя и обращается к гостю на ты во всех подсказках", () => {
  const questions = [...suggestions.map(([, label]) => label), "Как добраться?", "Избранное", "Профиль", "История поездок"];
  for (const question of questions) {
    const answer = localAnswer(question)?.answer;
    expect(answer).toMatch(/(?:я бы|тебе|ты |открой|нажми|загляни)/i);
    expect(answer).not.toMatch(/(?:^|\s)(?:вы|ваш\S*|вам|откройте|выберите|нажмите)(?:\s|[,.!?]|$)/i);
  }
});
