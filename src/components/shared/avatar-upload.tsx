"use client";
import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getSupabase } from "@/lib/supabase/client";
import { AVATAR_ACCEPT, blobToDataUrl, prepareAvatar, uploadAvatar, validateAvatar } from "@/lib/supabase/storage";
import { useSession } from "@/stores/session-store";

/**
 * "Add / Change photo" button. Supabase accounts upload to the avatars bucket and save
 * profiles.avatar_url; demo accounts keep a resized copy in this browser.
 */
export function AvatarUploadButton({ label, className }: { label?: string; className?: string }) {
  const user = useSession((s) => s.user);
  const updateProfile = useSession((s) => s.updateProfile);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file || !user) return;
    const invalid = validateAvatar(file);
    if (invalid) return toast.error("Couldn't use that photo", { description: invalid });
    setBusy(true);
    try {
      const blob = await prepareAvatar(file);
      let url: string;
      if (user.authSource === "supabase") {
        const sb = getSupabase();
        if (!sb) return toast.error("Supabase isn't configured.");
        const res = await uploadAvatar(sb, user.id, blob);
        if ("error" in res) return toast.error("Upload failed", { description: res.error });
        url = res.url;
      } else {
        url = await blobToDataUrl(blob);
      }
      const err = await updateProfile({ avatar: url });
      if (!err) toast.success("Photo updated");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={AVATAR_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        disabled={busy || !user}
        onClick={() => input.current?.click()}
      >
        {busy && <Loader2 className="animate-spin" />}
        {busy ? "Uploading…" : (label ?? (user?.avatar ? "Change photo" : "Add a photo"))}
      </Button>
    </>
  );
}
