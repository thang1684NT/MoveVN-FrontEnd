import { useState } from "react";

type UserAvatarProps = {
  fullName?: string | null;
  avatarUrl?: string | null;
  className?: string;
  /** Pass "" when the name is already shown next to the avatar (decorative image). */
  alt?: string;
};

function getInitial(name?: string | null) {
  const trimmed = (name || "").trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

export default function UserAvatar({ fullName, avatarUrl, className = "h-9 w-9 text-sm", alt }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = !!avatarUrl && !failed;

  if (showImage) {
    return (
      <img
        src={avatarUrl as string}
        alt={alt ?? fullName ?? ""}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full border border-ui-border object-cover ${className}`}
      />
    );
  }

  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ${className}`}>
      {getInitial(fullName)}
    </div>
  );
}
