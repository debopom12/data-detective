export default {
  devIndicators: false,
  serverExternalPackages: ["@libsql/client"],
  async headers() {
    return [{
      source: "/analyzer.html",
      headers: [{key:"Content-Security-Policy",value:"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; form-action 'none'; base-uri 'none'"}]
    }];
  }
};
