declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    RMT_MINT_ASSIST_SITES_TOKEN?: string;
    RMT_MINT_ASSIST_BRIDGE_SECRET?: string;
  }
}
