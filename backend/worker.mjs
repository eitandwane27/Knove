import { httpServerHandler } from "cloudflare:node";
import { waitUntil } from "cloudflare:workers";
import server from "./server.js";
import storage from "./config/database.js";

// A Worker cannot reuse MongoDB sockets across requests.
async function database(response) {
  const db = await storage.openDatabase();
  const close = () => waitUntil(db.client.close());
  if (response.destroyed) close();
  else response.once("close", close);
  return db;
}

const app = server.createApp({ database });
// Rate-limit by the edge-provided address only in the Worker, never on direct Node requests.
Object.defineProperty(app.request, "ip", {
  get() { return this.get("CF-Connecting-IP") || this.socket.remoteAddress || "unknown"; },
});
app.listen(3000);
export default httpServerHandler({ port: 3000 });
