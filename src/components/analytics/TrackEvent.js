"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

// Sends one event when it appears. A new onceKey sends it again.
export default function TrackEvent({ event, params, onceKey = event }) {
  const sent = useRef(null);

  useEffect(() => {
    if (sent.current !== onceKey) {
      sent.current = onceKey;
      track(event, params);
    }
  }, [event, params, onceKey]);

  return null;
}
