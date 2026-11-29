"use client";

import { useEffect } from "react";
import Script from "next/script";
import { GA_MEASUREMENT_ID, initAnalytics } from "@/lib/analytics";

// Loads gtag.js when a measurement ID is set. Page views, including in-app navigation, are
// counted by GA4 itself (Enhanced measurement, on by default).
export default function GoogleAnalytics() {
  useEffect(() => {
    initAnalytics();
  }, []);

  if (!GA_MEASUREMENT_ID) {
    return null;
  }
  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
      strategy="afterInteractive"
    />
  );
}
