// HTTP server entry point
import { Hono } from "hono";
import { apiRoutes } from "./routes/api.js";

const app = new Hono();
app.route("/api", apiRoutes);

const port = process.env.PORT || 3000;
app.listen(port);
