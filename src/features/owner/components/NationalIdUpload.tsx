import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Upload, Camera, X } from "lucide-react";
import Button from "@/components/common/Button";

interface NationalIdUploadProps {
  onUpload: (frontImage: File, backImage: File) => Promise<unknown>;
  isLoading: boolean;
}

export default function NationalIdUpload({ onUpload, isLoading }: NationalIdUploadProps) {
  const { t } = useTranslation("owner");
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);

  function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    setPreview: (v: string | null) => void,
    setFile: (f: File) => void,
  ) {
    const file = e.target.files?.[0];
    if (file) {
      setPreview(URL.createObjectURL(file));
      setFile(file);
    }
  }

  function handleRemove(setPreview: (v: string | null) => void, setFile: (f: null) => void) {
    setPreview(null);
    setFile(null);
  }

  async function handleSubmit() {
    if (!frontFile || !backFile) return;
    await onUpload(frontFile, backFile);
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("nationalId.upload.title")}</h1>
      <p className="mb-6 text-text-secondary">{t("nationalId.upload.description")}</p>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold text-text-primary">{t("nationalId.upload.front")}</p>
          {frontPreview ? (
            <div className="relative overflow-hidden rounded-lg border border-zinc-200">
              <img src={frontPreview} alt={t("nationalId.upload.frontAlt")} className="h-48 w-full object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                onClick={() => handleRemove(setFrontPreview, setFrontFile)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="flex h-48 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 transition hover:border-brand-400 hover:bg-brand-50"
              onClick={() => frontRef.current?.click()}
            >
              <Upload className="mb-2 h-8 w-8 text-text-muted" />
              <p className="text-sm text-text-muted">{t("nationalId.upload.tapToUpload")}</p>
            </button>
          )}
          <input
            ref={frontRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileSelect(e, setFrontPreview, setFrontFile)}
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-text-primary">{t("nationalId.upload.back")}</p>
          {backPreview ? (
            <div className="relative overflow-hidden rounded-lg border border-zinc-200">
              <img src={backPreview} alt={t("nationalId.upload.backAlt")} className="h-48 w-full object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                onClick={() => handleRemove(setBackPreview, setBackFile)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="flex h-48 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 transition hover:border-brand-400 hover:bg-brand-50"
              onClick={() => backRef.current?.click()}
            >
              <Camera className="mb-2 h-8 w-8 text-text-muted" />
              <p className="text-sm text-text-muted">{t("nationalId.upload.tapToUpload")}</p>
            </button>
          )}
          <input
            ref={backRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileSelect(e, setBackPreview, setBackFile)}
          />
        </div>
      </div>

      <Button className="w-full" size="lg" disabled={!frontFile || !backFile} isLoading={isLoading} onClick={handleSubmit}>
        {t("nationalId.upload.submit")}
      </Button>
    </div>
  );
}
