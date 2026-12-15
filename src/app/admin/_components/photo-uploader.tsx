"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { buildPhotoKey, fitWithin, PHOTO_MAX_INPUT_BYTES, type PhotoType } from "@/domain/admin/photo";
import { createPhoto } from "../_lib/actions";
import { inputClass } from "./action-form";

const TYPE_LABELS: Record<PhotoType, string> = { BOARDING: "승차 위치", ALIGHTING: "하차 위치", LANDMARK: "주변 랜드마크" };

/**
 * 사진 다시 인코딩: 방향 보정 → 긴 변 1600px로 축소 → JPEG.
 * 캔버스로 다시 그리므로 EXIF(촬영 위치·기기 정보)가 남지 않는다.
 */
async function reencode(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("encode failed");
  return { blob, ...size };
}

export function PhotoUploader({ pointId, dataset, types }: { pointId: string; dataset: "PROD" | "TEST"; types: PhotoType[] }) {
  const [state, register, registering] = useActionState(createPhoto, {});
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = uploading || registering;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const form = e.currentTarget;
    const file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0];
    if (!file) return setLocalError("사진 파일을 고르세요.");
    if (file.size > PHOTO_MAX_INPUT_BYTES) return setLocalError("20MB 이하 파일만 올릴 수 있습니다.");

    setUploading(true);
    try {
      let encoded;
      try {
        encoded = await reencode(file);
      } catch {
        return setLocalError("이 형식의 사진을 읽지 못했습니다. JPEG 또는 PNG로 저장해 다시 올려 주세요. (아이폰 HEIC는 '가장 호환성 높은 형식'으로 촬영)");
      }
      const key = buildPhotoKey(dataset, pointId, crypto.randomUUID());
      const { error } = await getBrowserClient().storage.from("photos").upload(key, encoded.blob, { contentType: "image/jpeg", upsert: false });
      if (error) return setLocalError(`업로드하지 못했습니다: ${error.message}`);

      const data = new FormData(form);
      data.delete("file");
      data.set("stop_point_id", pointId);
      data.set("storage_key", key);
      data.set("width", String(encoded.width));
      data.set("height", String(encoded.height));
      startTransition(() => register(data));
      form.reset();
      setPreview(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 md:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm md:col-span-2">
        <span className="font-medium text-slate-700">사진 파일</span>
        <input
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          required
          className="text-sm"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
      </label>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- 업로드 전 로컬 미리보기(blob URL)
        <img src={preview} alt="업로드 미리보기" className="max-h-48 w-auto rounded-md md:col-span-2" />
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">사진 유형</span>
        <select name="photo_type" className={inputClass} defaultValue={types[0]}>
          {types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">촬영일</span>
        <input name="taken_at" type="date" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">사진 설명 (예: 로비 정문 왼쪽 표지판)</span>
        <input name="description" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">찍은 방향 (예: 정문에서 도로 쪽을 보고)</span>
        <input name="direction_description" className={inputClass} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input name="is_primary" type="checkbox" defaultChecked className="h-5 w-5" /> 이 유형의 대표 사진으로 지정
      </label>
      <div className="flex items-center gap-3 md:col-span-2">
        <button type="submit" disabled={busy} className="min-h-11 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
          {uploading ? "올리는 중…" : registering ? "등록 중…" : "사진 올리기"}
        </button>
        {(localError ?? state.error) && <p role="alert" className="text-sm text-red-700">{localError ?? state.error}</p>}
        {!localError && state.ok && <p role="status" className="text-sm text-teal-700">{state.ok}</p>}
      </div>
      <p className="text-xs text-slate-500 md:col-span-2">
        올리기 전에 브라우저에서 긴 변 1600px JPEG로 다시 만들어 촬영 위치 등 사진 속 메타데이터(EXIF)를 지웁니다.
      </p>
    </form>
  );
}
