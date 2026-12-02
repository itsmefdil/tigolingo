import { test } from "node:test";
import assert from "node:assert/strict";
import { furigana, rubyParts, toHiragana } from "./furigana.ts";

test("each kanji run gets its own part of the reading", () => {
  assert.deepEqual(rubyParts("食べる", "タベル"), [{ text: "食", rt: "た" }, { text: "べる" }]);
  assert.deepEqual(rubyParts("お茶", "オチャ"), [{ text: "お" }, { text: "茶", rt: "ちゃ" }]);
  assert.deepEqual(rubyParts("学生", "ガクセイ"), [{ text: "学生", rt: "がくせい" }]);
  assert.deepEqual(rubyParts("見せる", "ミセル"), [{ text: "見", rt: "み" }, { text: "せる" }]);
  assert.deepEqual(rubyParts("取り扱い", "トリアツカイ"), [{ text: "取", rt: "と" }, { text: "り" }, { text: "扱", rt: "あつか" }, { text: "い" }]);
});

test("kana, katakana words and unknown readings get no furigana", () => {
  assert.deepEqual(rubyParts("です", "デス"), [{ text: "です" }]);
  assert.deepEqual(rubyParts("コーヒー", "コーヒー"), [{ text: "コーヒー" }]);
  assert.deepEqual(rubyParts("漢", ""), [{ text: "漢" }]);
  assert.equal(toHiragana("ガクセイ"), "がくせい");
});

test("a sentence keeps its kana and punctuation as plain runs between the kanji", () => {
  const parts = furigana([
    { surface: "私", reading: "ワタシ", word: true }, { surface: "は", reading: "ハ", word: true },
    { surface: "学生", reading: "ガクセイ", word: true }, { surface: "です", reading: "デス", word: true }, { surface: "。", reading: "。", word: false },
  ]);
  assert.deepEqual(parts, [{ text: "私", rt: "わたし" }, { text: "は" }, { text: "学生", rt: "がくせい" }, { text: "です。" }]);
});
