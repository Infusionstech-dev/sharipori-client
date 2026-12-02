"use client";

import { useState } from "react";
import clsx from "clsx";
import RemoteImage from "./RemoteImage";

// Up to this much wider than its frame, an image may lose a sliver of its sides.
const TOLERANCE = 1.05;

// A fill image that keeps its whole width in view. Tall photos fill the frame as before;
// a photo wider than its frame, such as a square combo set in a portrait card, is shown
// whole instead of losing its sides.
export default function FitImage({ className, onLoad, ...props }) {
  const [wide, setWide] = useState(false);

  const measure = (event) => {
    const image = event.currentTarget;
    const frame = image.parentElement?.getBoundingClientRect();
    if (image.naturalHeight && frame?.height) {
      setWide(image.naturalWidth / image.naturalHeight > (frame.width / frame.height) * TOLERANCE);
    }
    onLoad?.(event);
  };

  return (
    <RemoteImage
      {...props}
      fill
      onLoad={measure}
      className={clsx(className, wide ? "object-contain" : "object-cover")}
    />
  );
}
