import { Hono } from "hono";
import { getUsers, createUser } from "../services/user.js";

const router = new Hono();

router.get("/users", async (c) => {
  const users = await getUsers();
  return c.json(users);
});

router.post("/users", async (c) => {
  const body = await c.req.json();
  const user = await createUser(body);
  return c.json(user, 201);
});

router.get("/users/:id", async (c) => {
  return c.json({ id: c.req.param("id") });
});

export { router as apiRoutes };
