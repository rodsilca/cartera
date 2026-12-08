"use client";

import { useState } from "react";

export function TickerLogo({ ticker }: { ticker: string }) {
  const [unavailable, setUnavailable] = useState(false);

  return (
    <div className="ticker-monogram" aria-hidden="true">
      {unavailable ? (
        ticker.slice(0, 1)
      ) : (
        <img
          src={`https://icons.brapi.dev/icons/${encodeURIComponent(ticker)}.svg`}
          alt=""
          width={48}
          height={48}
          className="ticker-logo"
          referrerPolicy="no-referrer"
          onError={() => setUnavailable(true)}
        />
      )}
    </div>
  );
}
