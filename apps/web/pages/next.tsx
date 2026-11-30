import Head from 'next/head';
import dynamic from 'next/dynamic';

/* Preview of the React version of the app. Not linked from anywhere and kept out of search results. */
const NextApp = dynamic(() => import('../components/next-app/NextApp'), { ssr: false });
const VER = '202611301143';

export default function NextPreview() {
  return (
    <>
      <Head>
        <title>Capitol Receipts (React preview)</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#14274e" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Schibsted+Grotesk:wght@500;600;700;800&display=swap" />
        <link rel="stylesheet" href={`/app/css/style.css?v=${VER}`} />
        <link rel="stylesheet" href={`/app/css/friendly.css?v=${VER}`} />
        <link rel="stylesheet" href={`/app/css/desktop.css?v=${VER}`} />
        <link rel="stylesheet" href={`/app/css/hdr.css?v=${VER}`} />
        <link rel="stylesheet" href={`/app/css/injected.css?v=${VER}`} />
      </Head>
      <NextApp />
    </>
  );
}
