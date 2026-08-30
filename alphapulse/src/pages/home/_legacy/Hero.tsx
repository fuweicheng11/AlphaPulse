import { useState } from "react";

const heroVideo =
  "https://www.image2url.com/r2/default/videos/1782263949095-6d21a4b8-2c03-4fa3-9bba-e1c7a3613db1.mp4";

export default function Hero() {
  const [videoFailed, setVideoFailed] = useState(false);
  return (
    <section className="relative min-h-screen w-full overflow-hidden">
      {/* FULL-SCREEN BACKGROUND VIDEO */}
      {!videoFailed && (
        <div className="absolute inset-0 z-0">
          <video
            src={heroVideo}
            className="w-full h-full object-cover object-center select-none pointer-events-none"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            aria-label="Dynamic stock market data visualization and financial analytics dashboard"
          />
        </div>
      )}

      {/* CONTENT OVERLAY */}
      <div className="relative z-10 min-h-screen flex flex-col">
        <div className="flex-1 flex items-center">
          <div className="w-full px-6 md:px-10 lg:px-14 pt-32 md:pt-36 pb-24">
            <div className="max-w-2xl">
              <h1 className="animate-fade-up-delay-1 font-serif-display text-[56px] leading-[0.95] sm:text-[68px] md:text-[78px] lg:text-[88px] xl:text-[104px] text-white tracking-[-0.03em] text-balance drop-shadow-[0_2px_30px_rgba(0,0,0,0.35)]">
                Trade smarter
                <span className="italic text-white/60"> with</span>
                <br />
                AI-powered
                <br />
                <span className="text-shimmer">market intelligence.</span>
              </h1>

              <p className="animate-fade-up-delay-2 mt-7 max-w-md text-[15px] md:text-[16px] leading-[1.65] text-white/80">
                AlphaPulse combines real-time data, deep learning models, and
                institutional-grade analytics to give retail investors an unfair
                advantage — without the Wall Street price tag.
              </p>



              {/* Stats */}
              <div className="animate-fade-up-delay-4 mt-12 grid grid-cols-3 gap-4 max-w-md">
                <div>
                  <div className="font-serif-display text-[28px] leading-none text-white">8,400</div>
                  <div className="mt-1.5 text-[11px] font-mono-tech tracking-wider text-white/60 uppercase">Assets tracked</div>
                </div>
                <div className="border-l border-white/20 pl-4">
                  <div className="font-serif-display text-[28px] leading-none text-white">
                    94<span className="text-white/50">.3%</span>
                  </div>
                  <div className="mt-1.5 text-[11px] font-mono-tech tracking-wider text-white/60 uppercase">Signal accuracy</div>
                </div>
                <div className="border-l border-white/20 pl-4">
                  <div className="font-serif-display text-[28px] leading-none text-white">
                    2<span className="text-white/50">.1M</span>
                  </div>
                  <div className="mt-1.5 text-[11px] font-mono-tech tracking-wider text-white/60 uppercase">Active traders</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
