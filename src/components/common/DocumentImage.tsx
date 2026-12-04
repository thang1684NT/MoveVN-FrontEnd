import type { ImgHTMLAttributes } from "react";
import useDocumentImage from "@/hooks/useDocumentImage";

type DocumentImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
};

/** Renders a verification document that may need an authenticated request. */
export default function DocumentImage({ src, alt = "", ...rest }: DocumentImageProps) {
  const resolved = useDocumentImage(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} {...rest} />;
}
