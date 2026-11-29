"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

export const promotionParams = (id, name, slot) => ({
  promotion_id: String(id),
  promotion_name: name,
  creative_slot: slot,
  items: [{ item_id: String(id), item_name: name }],
});

// Wraps a server-rendered banner: view_promotion once, select_promotion when a link is followed.
export default function TrackPromotion({ id, name, slot, children }) {
  const sent = useRef(null);

  useEffect(() => {
    if (sent.current !== id) {
      sent.current = id;
      track("view_promotion", promotionParams(id, name, slot));
    }
  }, [id, name, slot]);

  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        if (event.target.closest?.("a")) {
          track("select_promotion", promotionParams(id, name, slot));
        }
      }}
    >
      {children}
    </div>
  );
}
