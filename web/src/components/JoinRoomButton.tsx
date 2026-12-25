"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";

let cachedUrl: string | null = null;
let cachedAt = 0;
let inflight: Promise<string | null> | null = null;

async function fetchLiveRoomUrl(): Promise<string | null> {
  const now = Date.now();
  if (cachedAt > 0 && now - cachedAt < 15000) return cachedUrl;
  if (!inflight) {
    inflight = fetch("/api/room-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const url = json?.room?.room_url || json?.fallbackRoomUrl || null;
        cachedUrl = typeof url === "string" && url.startsWith("http") ? url : null;
        cachedAt = Date.now();
        return cachedUrl;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

interface Props {
  initialUrl?: string | null;
  label?: string;
  className?: string;
  iconSize?: number;
}

export function JoinRoomButton({
  initialUrl = null,
  label = "Vào phòng",
  className = "btn btn--primary",
  iconSize = 18,
}: Props) {
  const [url, setUrl] = useState<string | null>(
    initialUrl && initialUrl.startsWith("http") ? initialUrl : null
  );

  useEffect(() => {
    let active = true;
    fetchLiveRoomUrl().then((liveUrl) => {
      if (active && liveUrl) setUrl(liveUrl);
    });
    return () => {
      active = false;
    };
  }, []);

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        <Play size={iconSize} aria-hidden="true" />
        <span>{label}</span>
      </a>
    );
  }

  return (
    <Link href="/#join-room" className={className}>
      <Play size={iconSize} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
