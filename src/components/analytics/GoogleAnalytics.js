"use client";

import { useEffect } from "react";
import Script from "next/script";
import { GA_MEASUREMENT_ID, GTM_ID, initAnalytics } from "@/lib/analytics";

// Loads Tag Manager when a container ID is set, otherwise gtag.js when a measurement ID is set.
// Page views, including in-app navigation, are counted by GA4 itself (Enhanced measurement).
export default function GoogleAnalytics() {
  useEffect(() => {
    initAnalytics();
  }, []);

  if (!GTM_ID && !GA_MEASUREMENT_ID) {
    return null;
  }
  const src = GTM_ID
    ? `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`
    : `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;

  return <Script src={src} strategy="afterInteractive" />;
}
