function TrustSafetyBanner() {
  return (
    <div className="sticky top-[72px] z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-center rounded-full border border-white/70 bg-white/70 px-4 py-2 text-center text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur-md sm:text-xs">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>🔒 100% Anonymous</span>
          <span className="text-slate-400">•</span>
          <span>🛡️ Identity Protected</span>
          <span className="text-slate-400">•</span>
          <span>🔐 End-to-End Encrypted</span>
        </span>
      </div>
    </div>
  );
}

export default TrustSafetyBanner;
