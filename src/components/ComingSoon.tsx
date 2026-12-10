import Logo from "./Logo";

// The page visitors see before launch (lib/comingSoon.ts). It sits on top of the
// site and only shows while <html> has data-soon (globals.css, "Coming soon").
// The band's words are written twice so the scroll can loop without a gap.
const BAND = Array.from({ length: 8 }, (_, i) => (
  <span key={i}>
    <b>Coming soon</b>
    <i>•</i>hulhangu.com<i>•</i>
  </span>
));

export default function ComingSoon() {
  return (
    <div className="soon-page" dir="ltr">
      <div className="soon-grid" aria-hidden="true" />
      <div className="soon-orb" aria-hidden="true" />
      <Logo className="soon-logo" />
      <div className="soon-band" role="marquee" aria-label="Coming soon">
        <div className="soon-track" aria-hidden="true">
          <div>{BAND}</div>
          <div>{BAND}</div>
        </div>
      </div>
      <p className="soon-foot">hulhangu.com</p>
    </div>
  );
}
