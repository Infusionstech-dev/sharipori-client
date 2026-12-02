"use client";

import { Suspense, useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { GTM_ID, initAnalytics, track } from "@/lib/analytics";

// page_view on the first load and on every in-app navigation.
function PageViews() {
  const pathname = usePathname();
  const query = useSearchParams().toString();

  useEffect(() => {
    track("page_view");
  }, [pathname, query]);

  return null;
}

// Loads Google Tag Manager, which runs GA4 and the Meta Pixel. Without a container ID nothing
// is loaded, though events still go into dataLayer.
export default function GoogleAnalytics() {
  useEffect(() => {
    initAnalytics();
  }, []);

  return (
    <>
      {/* useSearchParams needs a Suspense boundary, or every page would render on the client. */}
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      {GTM_ID && (
        <Script
          src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`}
          strategy="afterInteractive"
        />
      )}
    </>
  );
}
