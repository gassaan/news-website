import type { Metadata } from "next";
import { preconnect } from "react-dom";
import localFont from "next/font/local";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CardRipple from "@/components/CardRipple";
import ComingSoon from "@/components/ComingSoon";
import { COMING_SOON, COMING_SOON_SCRIPT } from "@/lib/comingSoon";
import "./globals.css";

// Loading skeleton for pictures: marks each picture once it has arrived (or failed), so
// its frame can shimmer until then and the picture fades in (globals.css). Runs before
// any picture is on the page, so none is missed. A picture that already arrived during
// this visit (going back to a page, say) is marked as soon as it is put on the page
// again ("data-again": no fade), so it shows at once instead of blinking through the
// shimmer and fade again.
const IMG_WAIT_SCRIPT = `(function(){var d=document,seen=new Set();d.documentElement.setAttribute("data-imgwait","");function m(e){var t=e.target;if(t&&t.tagName==="IMG"){if(e.type==="load"){seen.add(t.getAttribute("src"));t.setAttribute("data-ok","");}else t.setAttribute("data-bad","");}}d.addEventListener("load",m,true);d.addEventListener("error",m,true);function known(im){if(!im.hasAttribute("data-ok")&&(seen.has(im.getAttribute("src"))||(im.complete&&im.naturalWidth))){im.setAttribute("data-again","");im.setAttribute("data-ok","");}}new MutationObserver(function(rs){for(var i=0;i<rs.length;i++){var a=rs[i].addedNodes;for(var j=0;j<a.length;j++){var n=a[j];if(n.nodeType!==1)continue;if(n.tagName==="IMG")known(n);else if(n.firstElementChild){var l=n.getElementsByTagName("img");for(var k=0;k<l.length;k++)known(l[k]);}}}}).observe(d.documentElement,{childList:true,subtree:true});})();`;
// The saved light/dark choice, before the page shows. Safari's top bar colour normally
// follows the phone's setting (theme-color below), so a first theme-color for the saved
// choice ("site-bar", ahead of those) wins over them. React's own two are left as they are.
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var m=document.createElement("meta");m.name="theme-color";m.id="site-bar";m.content=t==="dark"?"#150735":"#3e2180";document.head.prepend(m);}}catch(e){}})();`;

const democratsAkBlack = localFont({
  src: "../../fonts/Democrats-AK-Black.woff2",
  weight: "900",
  variable: "--font-democrats-ak",
  display: "swap",
});

const democratsAkuruBold = localFont({
  src: "../../fonts/Democrats-Akuru-Bold.woff2",
  weight: "700",
  variable: "--font-akuru-bold",
  display: "swap",
});

const democratsAkuruRegular = localFont({
  src: "../../fonts/Democrats-Akuru-Regular.woff2",
  weight: "400",
  variable: "--font-akuru-regular",
  display: "swap",
  // Article text only, further down the page: fetched when needed, not ahead of the first screen.
  preload: false,
});

// Inter (Latin) is kept in the project rather than fetched from Google Fonts at
// build time, so a Google hiccup can't stop the site from updating.
const inter = localFont({
  src: "../../fonts/Inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  // English text is rare on the page: fetched when needed, not ahead of the first screen.
  preload: false,
});

export const metadata: Metadata = {
  title: "Hulhangu",
  description: "ދިވެހި ބަހުން ޚަބަރު ފެތުރުމަށް ހަދާފައިވާ ސައިޓެއް",
  // Before launch, ask search engines not to list any page.
  ...(COMING_SOON ? { robots: { index: false, follow: false } } : {}),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Photos come from the dashboard's image service: open that connection early.
  preconnect("https://cdn.sanity.io");
  return (
    <html
      lang="dv"
      dir="rtl"
      suppressHydrationWarning
      data-soon={COMING_SOON ? "" : undefined}
      className={`${democratsAkBlack.variable} ${democratsAkuruBold.variable} ${democratsAkuruRegular.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        {/* Browser bar colour, the same as the header (ThemeToggle's BAR), following the
            phone's setting. Written here rather than with Next's themeColor, which puts it
            back on every page change, ahead of the site's own choice ("site-bar"). */}
        {/* Browser protections that a page can declare itself (GitHub Pages can't send
            security headers): no plugins, the page's own base address only, forms only
            to this site, and every request over a secure connection. */}
        <meta
          httpEquiv="Content-Security-Policy"
          content="object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests"
        />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#150735" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#3e2180" />
      </head>
      <body className="bg-ground text-text font-body flex min-h-full flex-col font-bold">
        {COMING_SOON && <script dangerouslySetInnerHTML={{ __html: COMING_SOON_SCRIPT }} />}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: IMG_WAIT_SCRIPT }} />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <CardRipple />
        {COMING_SOON && <ComingSoon />}
        {/* Cloudflare Web Analytics: visit counts without cookies. The token only sends
            counts and is public by design. Not on the dashboard (studio) pages. */}
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token": "a5b07fb501f44044927cf0e49479873c"}'
        />
      </body>
    </html>
  );
}
