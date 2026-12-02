import { Hind_Siliguri, Inter, Playfair_Display } from "next/font/google";
import AuthBootstrap from "@/components/auth/AuthBootstrap";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import CartDrawer from "@/components/cart/CartDrawer";
import CartSync from "@/components/cart/CartSync";
import WishlistSync from "@/components/wishlist/WishlistSync";
import AppToaster from "@/components/layout/AppToaster";
import BottomNav from "@/components/layout/BottomNav";
import FloatingChat from "@/components/layout/FloatingChat";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import StoreProvider from "@/store/StoreProvider";
import { GTM_ID } from "@/lib/analytics";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: "Shari Shop",
  description: "Traditional clothing for babies and mothers",
  // Proves to Meta (Facebook) Business that this domain belongs to the shop.
  other: { "facebook-domain-verification": "083dsde4ffgukxpp3qhaocf7dsenge" },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${inter.variable} ${hindSiliguri.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-bg pb-14 font-sans text-text md:pb-0">
        {/* Tag Manager's fallback for browsers without JavaScript. */}
        {GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(GTM_ID)}`}
              title="Google Tag Manager"
              height="0"
              width="0"
              className="hidden"
            />
          </noscript>
        )}
        <StoreProvider>
          <AuthBootstrap />
          <CartSync />
          <WishlistSync />
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <FloatingChat />
          <BottomNav />
          <CartDrawer />
          <AppToaster />
        </StoreProvider>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
