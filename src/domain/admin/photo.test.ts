import { describe, expect, it } from "vitest";
import { allowedPhotoTypes, buildPhotoKey, fitWithin, isPhotoKeyFor } from "./photo";

const point = "9d6b955c-2dd4-4dbd-8b65-e41bb3ed368a";
const file = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("photo key", () => {
  it("만든 경로는 같은 지점·구분에서만 통과", () => {
    const key = buildPhotoKey("TEST", point, file);
    expect(isPhotoKeyFor(key, "TEST", point)).toBe(true);
    expect(isPhotoKeyFor(key, "PROD", point)).toBe(false);
    expect(isPhotoKeyFor(key, "TEST", file)).toBe(false);
  });
  it("경로 조작은 거부", () => {
    expect(isPhotoKeyFor(`TEST/${point}/../x.jpg`, "TEST", point)).toBe(false);
    expect(isPhotoKeyFor(`TEST/${point}/${file}.png`, "TEST", point)).toBe(false);
  });
});

describe("allowedPhotoTypes", () => {
  it("하차 전용 지점에는 승차 사진 불가", () => {
    expect(allowedPhotoTypes("ALIGHTING")).not.toContain("BOARDING");
    expect(allowedPhotoTypes("BOTH")).toHaveLength(3);
  });
});

describe("fitWithin", () => {
  it("긴 변 기준 축소, 작은 사진은 그대로", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
