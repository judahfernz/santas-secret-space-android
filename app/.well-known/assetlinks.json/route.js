// Lets the Android app (space.santassecret.app) open the site full-screen, without a browser bar: Android checks this
// file to confirm the app and the site belong together. The fingerprint is the app's public signing certificate.
export const dynamic = "force-static";
export function GET() {
  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: "space.santassecret.app",
      sha256_cert_fingerprints: ["5E:F7:C3:EB:58:7D:D1:7C:82:A2:25:27:13:50:9B:5F:AD:5C:F9:30:C7:58:52:41:58:6A:11:FF:77:23:CA:94"] }
  }]);
}
