import Head from "next/head";
import type { GetServerSideProps } from "next";
import AdminApp from "../admin/AdminApp";

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Content-Security-Policy", "frame-ancestors 'self' https://admin.squaredawaylabs.com");
  return { props: {} };
};

export default function AdminPortal() {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
        <meta name="robots" content="noindex,nofollow" />
        <title>Capitol Receipts Admin</title>
        <link rel="icon" href="https://www.capitolreceipts.com/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Schibsted+Grotesk:wght@500;600;700;800&display=swap" />
        <link rel="stylesheet" href="/admin/portal.css" />
      </Head>
      <AdminApp />
      <script dangerouslySetInnerHTML={{ __html: `(function(){var H="https://admin.squaredawaylabs.com",P="sal-hub-v1";try{if(window.parent===window)return}catch(e){return}function send(m){try{window.parent.postMessage(Object.assign({protocol:P},m),H)}catch(e){}}function cur(){return location.pathname+location.search+location.hash}function okPath(p){if(typeof p!=="string"||p[0]!=="/"||p.indexOf("//")===0||p.indexOf("://")!==-1)return false;try{return new URL(p,location.origin).origin===location.origin}catch(e){return false}}send({type:"ready",path:cur()});function emitRoute(){send({type:"route",path:cur(),title:document.title})}addEventListener("popstate",emitRoute);addEventListener("hashchange",emitRoute);addEventListener("sal-hub:session-expired",function(){send({type:"session_expired"})});addEventListener("message",function(e){if(e.origin!==H)return;var d=e.data;if(!d||typeof d!=="object"||d.protocol!==P)return;if(d.type==="navigate"&&okPath(d.path)){var u=new URL(d.path,location.origin);location.assign(u.pathname+u.search+u.hash)}else if(d.type==="refresh"){location.reload()}else if(d.type==="theme"&&(d.theme==="light"||d.theme==="dark")){document.documentElement.dataset.theme=d.theme}})})();` }} />
    </>
  );
}
