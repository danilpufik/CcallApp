import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

import { Colors } from '@/constants/theme';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering.
// The contents of this function only run in Node.js environments and
// do not have access to the DOM or browser APIs.
//
// SDK 58: the static render pipeline now injects its own attributes/nodes
// (bundle <script> tags among them) via this context instead of appending
// them after `children` automatically — omitting `bodyNodes` breaks
// hydration. `lang="uk"` is placed AFTER the `htmlAttributes` spread so it
// always wins (this app syncs `document.documentElement.lang` to the chosen
// app language client-side after hydration; this is just the initial value).
// `+html.tsx` itself only ever runs in Node during static export (see the
// top-of-file note) — `process.env.NODE_ENV` is safe to read right here,
// and this decides, once, whether the registration `<script>` is emitted
// into the HTML at all. In dev (`expo start --web`) it's left out so a
// stale cached service worker never shadows live Metro bundles.
function RegisterServiceWorkerScript() {
  if (process.env.NODE_ENV !== 'production') {
    return null;
  }
  return (
    <script
      // The script body itself runs in the browser, where `navigator` and
      // `window` exist — `'serviceWorker' in navigator` is the standard
      // feature check (older Safari versions lack the API entirely).
      dangerouslySetInnerHTML={{
        __html: `if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js'); }); }`,
      }}
    />
  );
}

export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="uk">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <meta name="theme-color" content={Colors.light.primary} />
        {/* iOS "Add to Home Screen": without these, Safari launches the PWA
            as a plain bookmark tab instead of a standalone app. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Mera" />
        {/* `black`: a dark status-bar strip with light text. `default` painted a
            white strip above the dark UI (and the light UI is legible with
            a dark strip too); `black-translucent` would put white text on the
            light theme's background. */}
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        {/* Registers the service worker client-side only, in production
            builds only — this file runs during static HTML rendering in
            Node (see the top-of-file note), which has no `navigator` and
            must never attempt this itself. */}
        <RegisterServiceWorkerScript />

        {/*
          Disable body scrolling on web. This makes ScrollView components work closer to how they do on native.
          However, body scrolling is often nice to have for mobile web. If you want to enable it, remove this line.
        */}
        <ScrollViewStyleReset />

        {/* Add any additional <head> elements that you want globally available on web... */}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
